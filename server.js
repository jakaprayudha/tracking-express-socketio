import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
const httpServer = createServer(app);

app.use(cors({ origin: "*" }));     // <== untuk REST/HTTP biasa
app.use(express.json());

const io = new Server(httpServer, {
  cors: {
    origin: ["http://localhost:3000"],   // <== IZINKAN frontend
    methods: ["GET", "POST"]
  }
});

io.on("connection", (socket) => {
  console.log("client connected:", socket.id);

  socket.on("driver:location", (data) => {
    console.log("driver update:", data);
    io.emit("driver:update", data);
  });
});

httpServer.listen(5500, () => console.log("Server running on 5500"));