const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

// Health check endpoint
app.get("/", (req, res) => {
  res.send("Portfolio Socket Server is running!");
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // In production, replace with your frontend URL
    methods: ["GET", "POST"]
  }
});

const colors = [
  "#60a5fa",
  "#f87171",
  "#4ade80",
  "#facc15",
  "#c084fc",
  "#fb923c",
  "#f43f5e",
  "#818cf8",
  "#22d3ee",
  "#a3e635",
];

const users = new Map();
const messages = [];
const MAX_MESSAGES = 50;

io.on("connection", (socket) => {
  const username = socket.handshake.query.username || "Anonymous User";
  const randomColor = colors[Math.floor(Math.random() * colors.length)];

  // Initialize user object
  const user = {
    socketId: socket.id,
    name: username,
    color: randomColor,
    pos: { x: 0, y: 0 },
    location: "",
    flag: ""
  };

  users.set(socket.id, user);

  // Send current messages history to the newly connected user
  socket.emit("msgs-receive-init", messages);

  // Broadcast updated users list to everyone
  io.emit("users-updated", Array.from(users.values()));

  // Listen for cursor position changes
  socket.on("cursor-change", (data) => {
    const currentUser = users.get(socket.id);
    if (currentUser) {
      currentUser.pos = data.pos;
      // Broadcast cursor movement to other clients
      socket.broadcast.emit("cursor-changed", {
        socketId: socket.id,
        pos: data.pos,
      });
    }
  });

  // Listen for username changes
  socket.on("username-change", (data) => {
    const currentUser = users.get(socket.id);
    if (currentUser && data.username) {
      currentUser.name = data.username;
      io.emit("users-updated", Array.from(users.values()));
    }
  });

  // Listen for sending a chat message
  socket.on("msg-send", (data) => {
    const currentUser = users.get(socket.id);
    if (currentUser && data.content) {
      const msg = {
        socketId: socket.id,
        content: data.content,
        time: new Date(),
        username: currentUser.name
      };
      
      messages.push(msg);
      if (messages.length > MAX_MESSAGES) {
        messages.shift();
      }

      io.emit("msg-receive", msg);
    }
  });

  // Handle client disconnection
  socket.on("disconnect", () => {
    users.delete(socket.id);
    io.emit("users-updated", Array.from(users.values()));
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Socket server is listening on port ${PORT}`);
});
