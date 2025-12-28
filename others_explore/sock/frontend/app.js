const BASE_URL = "http://localhost:3000"; // API Gateway
let JWT_TOKEN = "";
let CHAT_ID = "";
let socket;

const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const registerBtn = document.getElementById("register-btn");
const loginBtn = document.getElementById("login-btn");

const chatUI = document.getElementById("chat-ui");
const chatRoomsList = document.getElementById("chat-rooms");
const messagesList = document.getElementById("messages");
const usersList = document.getElementById("users-list");
const typingIndicator = document.getElementById("typing-indicator");

const newRoomInput = document.getElementById("new-room");
const chatTypeSelect = document.getElementById("chat-type");
const createRoomBtn = document.getElementById("create-room-btn");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");

let typingTimeout;
let typingUsers = new Set();
let isLoadingHistory = false;

// ----------------- Helper -----------------
async function apiRequest(method, endpoint, data = null) {
  const headers = { "Content-Type": "application/json" };
  if (JWT_TOKEN) headers["Authorization"] = `Bearer ${JWT_TOKEN}`;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  });
  return res.json();
}

// ----------------- Auth -----------------
registerBtn.onclick = async () => {
  await apiRequest("POST", "/auth/register", {
    email: emailInput.value,
    password: passwordInput.value,
    name: "User",
  });
  alert("Registered!");
};

loginBtn.onclick = async () => {
  const res = await apiRequest("POST", "/auth/login", {
    email: emailInput.value,
    password: passwordInput.value,
  });
  JWT_TOKEN = res.token;
  authForm.classList.add("hidden");
  chatUI.classList.remove("hidden");
  initSocket();
  loadChatRooms();
};

// ----------------- Socket.IO -----------------
function initSocket() {
  socket = io("http://localhost:3002", { auth: { token: JWT_TOKEN } });

  socket.on("connect", () => console.log("Connected:", socket.id));

  // Messages
  socket.on("newMessage", msg => {
    if (msg.chatId === CHAT_ID) addMessage(msg);
  });

  // Typing
  socket.on("userTyping", ({ userName, typing }) => {
    if (typing) typingUsers.add(userName);
    else typingUsers.delete(userName);
    typingIndicator.textContent = typingUsers.size ? [...typingUsers].join(", ") + " is typing..." : "";
  });

  // Users online/offline
  socket.on("userJoined", user => addUser(user, true));
  socket.on("userLeft", userId => setUserOffline(userId));
}

// ----------------- Chat Rooms -----------------
async function loadChatRooms() {
  const rooms = await apiRequest("GET", "/chats/rooms");
  chatRoomsList.innerHTML = "";
  rooms.forEach(room => {
    const li = document.createElement("li");
    li.textContent = `[${room.type}] ${room.name}`;
    li.className = "cursor-pointer p-1 hover:bg-gray-200";
    li.onclick = () => selectRoom(room.id);
    chatRoomsList.appendChild(li);
  });
}

createRoomBtn.onclick = async () => {
  const type = chatTypeSelect.value;
  await apiRequest("POST", "/chats/rooms", { name: newRoomInput.value, type, userIds: [] });
  newRoomInput.value = "";
  loadChatRooms();
};

// ----------------- Select Room -----------------
async function selectRoom(id) {
  CHAT_ID = id;
  messagesList.innerHTML = "";
  usersList.innerHTML = "";
  socket.emit("joinRoom", CHAT_ID);

  // Load messages (last 20)
  const msgs = await apiRequest("GET", `/chats/rooms/${CHAT_ID}/messages`);
  msgs.forEach(addMessage);

  // Load users
  const room = await apiRequest("GET", `/chats/rooms/${CHAT_ID}`);
  room.users.forEach(u => addUser(u, u.online));
}

// ----------------- Messages -----------------
function addMessage(msg) {
  const li = document.createElement("li");
  li.dataset.timestamp = msg.createdAt;
  li.className = "p-1 border-b flex items-center space-x-2";

  const avatar = document.createElement("div");
  avatar.className = "w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-xs text-white";
  avatar.textContent = msg.userName ? msg.userName[0].toUpperCase() : "U";

  const content = document.createElement("div");
  const time = new Date(msg.createdAt).toLocaleTimeString();
  content.innerHTML = `<span class="font-semibold">${msg.userName || msg.userId}</span>: ${msg.content} <span class="text-xs text-gray-500">(${time})</span>`;

  li.appendChild(avatar);
  li.appendChild(content);
  messagesList.appendChild(li);
  messagesList.scrollTop = messagesList.scrollHeight;
}

// Pagination for older messages
messagesList.addEventListener("scroll", async () => {
  if (messagesList.scrollTop === 0 && !isLoadingHistory && CHAT_ID) {
    isLoadingHistory = true;
    const oldestMsg = messagesList.firstChild?.dataset?.timestamp;
    const msgs = await apiRequest(`/chats/rooms/${CHAT_ID}/messages?before=${oldestMsg}`);
    msgs.reverse().forEach(msg => addMessageAtTop(msg));
    isLoadingHistory = false;
  }
});

function addMessageAtTop(msg) {
  const li = document.createElement("li");
  li.dataset.timestamp = msg.createdAt;
  li.className = "p-1 border-b flex items-center space-x-2";

  const avatar = document.createElement("div");
  avatar.className = "w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-xs text-white";
  avatar.textContent = msg.userName ? msg.userName[0].toUpperCase() : "U";

  const content = document.createElement("div");
  const time = new Date(msg.createdAt).toLocaleTimeString();
  content.innerHTML = `<span class="font-semibold">${msg.userName || msg.userId}</span>: ${msg.content} <span class="text-xs text-gray-500">(${time})</span>`;

  li.appendChild(avatar);
  li.appendChild(content);
  messagesList.prepend(li);
}

// ----------------- Typing -----------------
messageInput.addEventListener("input", () => {
  socket.emit("typing", { chatId: CHAT_ID, typing: true });
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => socket.emit("typing", { chatId: CHAT_ID, typing: false }), 1000);
});

sendBtn.onclick = async () => {
  if (!CHAT_ID) return alert("Select a chat room first!");
  const content = messageInput.value;
  await apiRequest("POST", `/chats/rooms/${CHAT_ID}/messages`, { content });
  messageInput.value = "";
}

// ----------------- Users -----------------
function addUser(user, online = true) {
  let li = document.getElementById(`user-${user.userId}`);
  if (!li) {
    li = document.createElement("li");
    li.id = `user-${user.userId}`;
    li.className = "p-1 border-b flex justify-between items-center";
    li.innerHTML = `<span>${user.name || user.userId}</span><span class="status">${online ? '🟢' : '🔴'}</span>`;
    usersList.appendChild(li);
  } else {
    li.querySelector(".status").textContent = online ? "🟢" : "🔴";
  }
}

function setUserOffline(userId) {
  const li = document.getElementById(`user-${userId}`);
  if (li) li.querySelector(".status").textContent = "🔴";
}
