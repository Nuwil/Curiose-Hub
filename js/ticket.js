// function for Back-end API

const data = [
  {
    id: 1,
    title: "Login issue",
    description: "User unable to login with correct credentials.",
    customerName: "John Doe",
    product: "Website",
    status: "Open",
    priority: "High",
    assignee: "Jane Smith",
    date: "2024-06-01T10:30:00Z",
    age: "2 days",
    avatarInitials: "JD",
    avatarColor: "blue",
    assigneeInitials: "JS",
    priorityColor: "red",
    ageDate: "2024-05-30T10:30:00Z",
    dateFormatted: "June 1, 2024",
  },
];

function getAllData(data) {
  let html = "";
  for (let i = 0; i < data.length; i++) {
    const ticketData = data[i];
    html += postTicketData(ticketData);
  }
  return html;
}

function postTicketData(ticketData) {
  return `
        <article class="ticket-row" data-status="${ticketData.status}" data-priority="${ticketData.priority}" data-product="${ticketData.product}" data-assignee="${ticketData.assignee}" data-date="${ticketData.date}">
            <div class="ticket-title">
                <span class="ticket-avatar ticket-avatar--${ticketData.avatarColor}">${ticketData.avatarInitials}</span>
                <div>
                    <h2>${ticketData.title} <span>#${ticketData.id}</span></h2>
                    <p>${ticketData.description}</p>
                    <div class="ticket-tags">
                        <span>${ticketData.customerName}</span><span>${ticketData.product}</span>
                    </div>
                </div>
            </div>
            <button class="ticket-status" type="button"><span class="status-dots">••</span><span>${ticketData.status}</span><i>⌄</i></button>
            <button class="ticket-priority" type="button"><span class="priority-dot priority-dot--${ticketData.priorityColor}"></span><span>${ticketData.priority}</span><i>⌄</i></button>
            <button class="ticket-assignee" type="button"><span class="mini-avatar">${ticketData.assigneeInitials}</span><span>${ticketData.assignee}</span><i>⌄</i></button>
            <time class="ticket-age" datetime="${ticketData.ageDate}">◷ ${ticketData.age} ago</time>
            <time class="ticket-date" datetime="${ticketData.date}">◷ ${ticketData.dateFormatted}</time>
        </article>
    `;
}

const postData = document.getElementById("ticket-list");
postData.innerHTML = getAllData(data);



// // COUNTER
// function countOpen() {
//   let openCount = 0;
//   for (let i = 0; i < data.length; i++) {
//     if (data[i].status === "Open") {
//       openCount++;
//     }
//   }
//   return openCount;
// }
// function countWait() {
//   let waitCount = 0;
//   for (let i = 0; i < data.length; i++) {
//     if (data[i].status === "Wait") {
//       waitCount++;
//     }
//   }
//   return waitCount;
// }
// function countActive() {
//   let activeCount = 0;
//   for (let i = 0; i < data.length; i++) {
//     if (data[i].status === "Active") {
//       activeCount++;
//     }
//   }
//   return activeCount;
// }
// function countResolved() {
//   let resolvedCount = 0;
//   for (let i = 0; i < data.length; i++) {
//     if (data[i].status === "Resolved") {
//       resolvedCount++;
//     }
//   }
//   return resolvedCount;
// }

// if ()