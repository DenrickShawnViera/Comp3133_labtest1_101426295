require("dotenv").config();

const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");

const authRoutes = require("./routes/auth");
const GroupMessage = require("./models/GroupMessage");

const app = express();

/* ================= MIDDLEWARE ================= */
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);

app.use(express.static("public"));
app.use("/view", express.static("view"));

app.get("/", (req, res) => {
  res.redirect("/view/login.html");
});

/* ================= SERVER + SOCKET ================= */
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

/* ================= MONGODB ================= */
// Accept either env name to avoid mistakes
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!mongoUri) {
  console.log("❌ MongoDB URI missing. Add MONGO_URI (or MONGODB_URI) to your .env file.");
} else {
  mongoose
    .connect(mongoUri)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch((err) => console.log("❌ MongoDB Error:", err.message));
}

/* ================= SOCKET LOGIC ================= */
const onlineUsersByRoom = new Map();

io.on("connection", (socket) => {
  console.log("🔵 User connected:", socket.id);

  socket.on("joinRoom", async ({ username, room }) => {
    if (!username || !room) return;

    socket.data.username = username;
    socket.data.room = room;
    socket.join(room);

    if (!onlineUsersByRoom.has(room)) onlineUsersByRoom.set(room, new Set());
    onlineUsersByRoom.get(room).add(username);

    io.to(room).emit("roomUsers", Array.from(onlineUsersByRoom.get(room)));

    try {
      const history = await GroupMessage.find({ room }).sort({ _id: 1 }).limit(50);
      socket.emit("chatHistory", history);
    } catch (e) {
      // If DB isn't connected yet, don't crash socket
      socket.emit("chatHistory", []);
    }

    io.to(room).emit("systemMessage", { message: `${username} joined the room` });
  });

  socket.on("leaveRoom", ({ username, room }) => {
    if (!username || !room) return;
    socket.leave(room);

    if (onlineUsersByRoom.has(room)) {
      onlineUsersByRoom.get(room).delete(username);
      io.to(room).emit("roomUsers", Array.from(onlineUsersByRoom.get(room)));
    }

    io.to(room).emit("systemMessage", { message: `${username} left the room` });
  });

  socket.on("typing", ({ room, username, isTyping }) => {
    if (!room || !username) return;
    socket.to(room).emit("typing", { username, isTyping: !!isTyping });
  });

  socket.on("groupMessage", async ({ room, from_user, message }) => {
    if (!room || !from_user || !message) return;

    try {
      const saved = await GroupMessage.create({ room, from_user, message });
      io.to(room).emit("groupMessage", saved);
    } catch (e) {
      // If DB not connected, still show message (not saved)
      io.to(room).emit("groupMessage", {
        room,
        from_user,
        message,
        date_sent: new Date().toLocaleString()
      });
    }
  });

  socket.on("disconnect", () => {
    const { username, room } = socket.data || {};

    if (username && room && onlineUsersByRoom.has(room)) {
      onlineUsersByRoom.get(room).delete(username);
      io.to(room).emit("roomUsers", Array.from(onlineUsersByRoom.get(room)));
      io.to(room).emit("systemMessage", { message: `${username} disconnected` });
    }

    console.log("🔴 User disconnected:", socket.id);
  });
});

/* ================= START SERVER ================= */
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
