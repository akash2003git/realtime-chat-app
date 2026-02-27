import dotenv from "dotenv";
dotenv.config();

import { WebSocketServer, WebSocket } from "ws";
import { connectDB } from "./db";
import { Message } from "./Message";

type Client = WebSocket & {
  name?: string;
  room?: string;
};

const startServer = async () => {
  await connectDB();

  const wss = new WebSocketServer({ port: 8080 });

  const rooms = new Map<string, Set<Client>>();

  wss.on("connection", (socket: Client) => {
    console.log("New connection");

    socket.on("message", async (raw) => {
      let data;

      try {
        data = JSON.parse(raw.toString());
      } catch {
        socket.send(JSON.stringify({ error: "Invalid JSON" }));
        return;
      }

      // =========================
      // JOIN ROOM
      // =========================
      if (data.type === "join") {
        const { room, name } = data;

        if (!room || !name) {
          socket.send(JSON.stringify({ error: "Missing room or name" }));
          return;
        }

        socket.room = room;
        socket.name = name;

        if (!rooms.has(room)) {
          rooms.set(room, new Set());
        }

        rooms.get(room)!.add(socket);

        // Fetch last 50 messages (latest)
        const history = await Message.find({ room })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean();

        // Send oldest → newest
        socket.send(
          JSON.stringify({
            type: "history",
            messages: history.reverse()
          })
        );

        return;
      }

      // =========================
      // SEND MESSAGE
      // =========================
      if (data.type === "message") {
        const room = socket.room;
        const name = socket.name;

        if (!room || !name) return;

        if (!data.message?.trim()) return;

        // 1️⃣ Save to DB
        const newMessage = await Message.create({
          room,
          name,
          message: data.message
        });

        // 2️⃣ Broadcast to room
        const roomClients = rooms.get(room);
        if (!roomClients) return;

        const payload = JSON.stringify({
          type: "message",
          message: newMessage
        });

        for (const client of roomClients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        }

        return;
      }

      // =========================
      // LOAD OLDER MESSAGES
      // =========================
      if (data.type === "loadMore") {
        const room = socket.room;
        if (!room) return;

        if (!data.before) return;

        const olderMessages = await Message.find({
          room,
          createdAt: { $lt: new Date(data.before) }
        })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean();

        socket.send(
          JSON.stringify({
            type: "olderMessages",
            messages: olderMessages.reverse()
          })
        );

        return;
      }
    });

    // =========================
    // CLEANUP ON DISCONNECT
    // =========================
    socket.on("close", () => {
      const room = socket.room;
      if (!room) return;

      const roomClients = rooms.get(room);
      if (!roomClients) return;

      roomClients.delete(socket);

      if (roomClients.size === 0) {
        rooms.delete(room);
      }

      console.log("Client disconnected");
    });
  });

  console.log("WebSocket server running on ws://localhost:8080");
};

startServer();
