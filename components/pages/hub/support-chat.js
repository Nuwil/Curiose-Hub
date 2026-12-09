const SUPPORT_API = "https://curiose-chat.creatv.workers.dev";
const CONVERSATION_STORAGE_KEY = "curiose_support_conversation";

document.addEventListener("DOMContentLoaded", () => {
    const launcher = document.getElementById("support-chat-launcher");
    const chatWindow = document.getElementById("support-chat-window");
    const closeButton = document.getElementById("support-chat-close");
    const supportLink = document.getElementById("support-open-link");
    const chatForm = document.getElementById("support-chat-form");
    const chatInput = document.getElementById("support-chat-input");
    const messages = document.getElementById("support-chat-messages");

    if (!launcher || !chatWindow || !closeButton || !chatForm || !chatInput || !messages) return;

    // Start a fresh support conversation on every full page load/refresh.
    // Previous conversations remain in the Admin Inbox as history.
    localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    let conversationId = null;
    const renderedMessageIds = new Set();
    let pollingTimer = null;
    let sending = false;
    let flowStep = "category";
    const visitor = { category: "", name: "", email: "", phone: "", concern: "" };

    function scrollToBottom() {
        messages.scrollTop = messages.scrollHeight;
    }

    function addBubble(text, sender = "agent") {
        const bubble = document.createElement("div");
        bubble.className = sender === "client"
            ? "support-message support-message-client"
            : "support-message support-message-agent";
        bubble.textContent = text;
        messages.appendChild(bubble);
        scrollToBottom();
        return bubble;
    }

    function addChoices(items) {
        const group = document.createElement("div");
        group.className = "support-chat-choices";
        items.forEach(item => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "support-chat-choice";
            button.textContent = item.label;
            button.addEventListener("click", () => {
                group.remove();
                addBubble(item.label, "client");
                item.onSelect();
            });
            group.appendChild(button);
        });
        messages.appendChild(group);
        scrollToBottom();
    }

    function setInput(placeholder, type = "text", autocomplete = "off") {
        chatInput.type = type;
        chatInput.placeholder = placeholder;
        chatInput.autocomplete = autocomplete;
        chatInput.value = "";
        chatInput.required = true;
        chatInput.disabled = false;
        chatInput.focus();
    }

    function askCategory() {
        flowStep = "category";
        addBubble("Hello! Welcome to CURIOSE. How can we help you today?");
        addChoices([
            { label: "Technical Support", onSelect: () => { visitor.category = "Technical Support"; askName(); } },
            { label: "Project Inquiry", onSelect: () => { visitor.category = "Project Inquiry"; askName(); } },
            { label: "General Assistance", onSelect: () => { visitor.category = "General Assistance"; askName(); } }
        ]);
        chatInput.disabled = true;
        chatInput.placeholder = "Choose an option above...";
    }

    function askName() {
        flowStep = "name";
        addBubble("What is your full name?");
        setInput("Enter your full name");
    }

    function askEmail() {
        flowStep = "email";
        addBubble("What email address can our team use to reach you?");
        setInput("Enter your email address", "email", "email");
    }

    function askPhone() {
        flowStep = "phone";
        addBubble("What is the best contact number to reach you? (You can enter N/A if you prefer email.)");
        setInput("Enter your contact number");
    }

    function askConcern() {
        flowStep = "concern";
        addBubble("Please tell us a little more about what you need help with.");
        setInput("Describe your concern...");
    }

    function showExistingConversation() {
        flowStep = "conversation";
        chatInput.disabled = false;
        chatInput.type = "text";
        chatInput.placeholder = "Write a message...";
        loadMessages();
        startPolling();
    }

    function openChat() {
        chatWindow.hidden = false;
        chatWindow.setAttribute("aria-hidden", "false");
        launcher.setAttribute("aria-expanded", "true");
        if (conversationId) {
            showExistingConversation();
        } else if (!messages.dataset.flowStarted) {
            messages.replaceChildren();
            messages.dataset.flowStarted = "true";
            askCategory();
        }
    }

    function closeChat() {
        chatWindow.hidden = true;
        chatWindow.setAttribute("aria-hidden", "true");
        launcher.setAttribute("aria-expanded", "false");
        stopPolling();
    }

    function startPolling() {
        stopPolling();
        pollingTimer = setInterval(() => {
            if (!chatWindow.hidden && conversationId) loadMessages();
        }, 5000);
    }

    function stopPolling() {
        if (pollingTimer) {
            clearInterval(pollingTimer);
            pollingTimer = null;
        }
    }

    function addStoredMessage(message) {
        if (!message.id || renderedMessageIds.has(String(message.id))) return;
        addBubble(message.message, message.sender_type === "admin" ? "agent" : "client");
        renderedMessageIds.add(String(message.id));
    }

    async function loadMessages() {
        if (!conversationId) return;
        try {
            const response = await fetch(
                `${SUPPORT_API}/api/support/messages?conversationId=${encodeURIComponent(conversationId)}`
            );
            const result = await response.json();
            if (response.status === 404) {
                localStorage.removeItem(CONVERSATION_STORAGE_KEY);
                conversationId = null;
                renderedMessageIds.clear();
                messages.replaceChildren();
                messages.dataset.flowStarted = "";
                askCategory();
                return;
            }
            if (!response.ok || !result.success) throw new Error(result.error || "Unable to load messages.");
            result.messages.forEach(addStoredMessage);
        } catch (error) {
            console.error("Support chat loading error:", error);
        }
    }

    async function submitIntake() {
        sending = true;
        chatInput.disabled = true;
        const sendButton = chatForm.querySelector("button");
        if (sendButton) sendButton.disabled = true;

        try {
            const response = await fetch(`${SUPPORT_API}/api/support/messages`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    conversationId: null,
                    clientName: visitor.name,
                    subject: visitor.category,
                    message: visitor.concern,
                    intake: {
                        name: visitor.name,
                        email: visitor.email,
                        phone: visitor.phone,
                        service: visitor.category,
                        concern: visitor.concern
                    }
                })
            });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.error || "Unable to submit your request.");

            conversationId = result.conversationId;
            localStorage.setItem(CONVERSATION_STORAGE_KEY, conversationId);
            if (result.message?.id) {
                renderedMessageIds.add(String(result.message.id));
            }
            flowStep = "conversation";
            messages.dataset.flowStarted = "true";

            let supportAvailable = false;

            // Check live admin presence (never use a cached availability response).
            // Retry once shortly afterward in case the admin heartbeat is arriving
            // at the same time as the visitor submits the intake form.
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const availabilityResponse = await fetch(
                        `${SUPPORT_API}/api/support/availability`,
                        { cache: "no-store" }
                    );
                    const availabilityResult = await availabilityResponse.json();

                    supportAvailable = Boolean(
                        availabilityResponse.ok &&
                        availabilityResult.success &&
                        availabilityResult.available
                    );

                    if (supportAvailable) break;
                } catch (availabilityError) {
                    console.warn("Unable to check support availability:", availabilityError);
                }

                if (attempt === 0) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            if (supportAvailable) {
                addBubble("Thank you! Our team is online and will reach out within approximately 1 minute.");
            } else {
                addBubble("Thank you! Your request has been submitted. Our team is currently unavailable, but we'll reach out to you through your email address.");
            }

            chatInput.disabled = false;
            chatInput.type = "text";
            chatInput.placeholder = "You can send an additional message...";
            startPolling();
            await loadMessages();
        } catch (error) {
            console.error("Support chat submission error:", error);
            addBubble("We couldn't submit your request just now. Please try again.");
            chatInput.disabled = false;
            chatInput.placeholder = "Try submitting your concern again...";
            flowStep = "concern";
        } finally {
            sending = false;
            if (sendButton) sendButton.disabled = false;
            if (flowStep === "conversation") chatInput.focus();
        }
    }

    launcher.addEventListener("click", openChat);
    closeButton.addEventListener("click", closeChat);
    if (supportLink) supportLink.addEventListener("click", openChat);

    chatForm.addEventListener("submit", async event => {
        event.preventDefault();
        const value = chatInput.value.trim();
        if (!value || sending) return;

        if (flowStep === "name") {
            visitor.name = value.slice(0, 80);
            addBubble(visitor.name, "client");
            askEmail();
            return;
        }
        if (flowStep === "email") {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                addBubble("Please enter a valid email address.");
                return;
            }
            visitor.email = value.slice(0, 160);
            addBubble(visitor.email, "client");
            askPhone();
            return;
        }
        if (flowStep === "phone") {
            visitor.phone = value.slice(0, 40);
            addBubble(visitor.phone, "client");
            askConcern();
            return;
        }
        if (flowStep === "concern") {
            visitor.concern = value.slice(0, 4000);
            addBubble(visitor.concern, "client");
            chatInput.value = "";
            addBubble("Thanks. I'm submitting your request to our support team now.");
            await submitIntake();
            return;
        }
        if (flowStep === "conversation" && conversationId) {
            sending = true;
            const sendButton = chatForm.querySelector("button");
            if (sendButton) sendButton.disabled = true;
            try {
                const response = await fetch(`${SUPPORT_API}/api/support/messages`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ conversationId, message: value, clientName: visitor.name || "Curiose Visitor" })
                });
                const result = await response.json();
                if (!response.ok || !result.success) throw new Error(result.error || "Unable to send your message.");
                chatInput.value = "";
                await loadMessages();
            } catch (error) {
                console.error("Support chat sending error:", error);
                addBubble(error.message || "Your message could not be sent. Please try again.");
            } finally {
                sending = false;
                if (sendButton) sendButton.disabled = false;
                chatInput.focus();
            }
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !chatWindow.hidden) closeChat();
    });

    // Do not restore an old visitor conversation after refresh.
    // The next time the widget opens, it starts again at the welcome/category step.
    flowStep = "category";
    messages.dataset.flowStarted = "";
});