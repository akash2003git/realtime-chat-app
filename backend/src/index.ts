import { WebSocketServer, WebSocket } from "ws";

const wss = new WebSocketServer({ port: 8080 });

let allSockets: WebSocket[] = [];

wss.on("connection", (socket) => {
  socket.send("Connected to Web Socket Server!");
  allSockets.push(socket);

  socket.on("message", (msg) => {
    for (let i = 0; i < allSockets.length; i++) {
      const s: WebSocket | undefined = allSockets[i];
      if (s) {
        s.send(msg.toString());
      }
    }
  })

  socket.on("disconnect", (socket) => {
    allSockets = allSockets.filter(s => s !== socket);
  })
})
