// Require a logged-in session
const user = JSON.parse(localStorage.getItem("user") || "null");
if (!user) window.location.href = "/view/login.html";

let currentRoom = null;
let typingTimeout = null;

// Socket.io client (make sure you include socket.io script in chat.html)
const socket = io();

const roomNameEl = document.getElementById("roomName");
const membersEl = document.getElementById("members");
const messagesEl = document.getElementById("messages");
const typingEl = document.getElementById("typing");

const joinForm = document.getElementById("joinForm");
const messageForm = document.getElementById("sendForm");
const messageInput = document.getElementById("message");
const leaveBtn = document.getElementById("leaveBtn");
const logoutBtn = document.getElementById("logoutBtn");

function addSystemMessage(text) {
  const div = document.createElement("div");
  div.className = "system";
  div.innerText = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addChatMessage(msg) {
  const div = document.createElement("div");
  div.className = "chat-msg";
  div.innerHTML = `<b>${msg.from_user}</b>: ${msg.message} <span class="time">${msg.date_sent || ""}</span>`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderMembers(list) {
  membersEl.innerHTML = "";
  list.forEach((u) => {
    const li = document.createElement("li");
    li.innerText = u;
    membersEl.appendChild(li);
  });
}

// Join room
joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const room = document.getElementById("room").value;

  currentRoom = room;
  roomNameEl.innerText = room;

  messagesEl.innerHTML = "";
  socket.emit("joinRoom", { username: user.username, room });
});

// Leave room
leaveBtn.addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("leaveRoom", { username: user.username, room: currentRoom });

  currentRoom = null;
  roomNameEl.innerText = "-";
  membersEl.innerHTML = "";
  messagesEl.innerHTML = "";
  typingEl.innerText = "";
});

// Logout
logoutBtn.addEventListener("click", () => {
  localStorage.removeItem("user");
  window.location.href = "/view/login.html";
});

// Send message
messageForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!currentRoom) return alert("Join a room first.");

  const text = messageInput.value.trim();
  if (!text) return;

  socket.emit("groupMessage", {
    room: currentRoom,
    from_user: user.username,
    message: text
  });

  messageInput.value = "";
  socket.emit("typing", { room: currentRoom, username: user.username, isTyping: false });
});

// Typing indicator
messageInput.addEventListener("input", () => {
  if (!currentRoom) return;

  socket.emit("typing", { room: currentRoom, username: user.username, isTyping: true });

  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit("typing", { room: currentRoom, username: user.username, isTyping: false });
  }, 800);
});

// Socket listeners
socket.on("chatHistory", (history) => {
  messagesEl.innerHTML = "";
  history.forEach(addChatMessage);
});

socket.on("groupMessage", (msg) => addChatMessage(msg));

socket.on("systemMessage", (d) => addSystemMessage(d.message));

socket.on("roomUsers", (users) => renderMembers(users));

socket.on("typing", ({ username, isTyping }) => {
  if (!isTyping) {
    typingEl.innerText = "";
    return;
  }
  typingEl.innerText = `${username} is typing...`;
});
