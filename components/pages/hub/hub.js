// =====================================
// CURIOSE HUB — SIGN-IN INTERACTIONS
// =====================================

const signinForm = document.getElementById("signin-form");
const formMessage = document.getElementById("form-message");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("toggle-password");
const forgotButton = document.getElementById("forgot-button");

signinForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const user = Auth.login(emailInput.value.trim().toLowerCase(), passwordInput.value);

    if (!user) {
        formMessage.textContent = "Invalid email or password.";
        return;
    }

    window.location.replace("../dashboard.html");
});

// Show or hide password
togglePassword.addEventListener("click", function () {
    const isHidden = passwordInput.type === "password";

    passwordInput.type = isHidden ? "text" : "password";
    togglePassword.textContent = isHidden ? "HIDE" : "SHOW";

    togglePassword.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password"
    );
});

// Forgot password interaction
forgotButton.addEventListener("click", function () {
    formMessage.textContent =
        "Password resets are managed by CURIOSE. Please contact the team that provided your login.";
});
