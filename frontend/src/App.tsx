import { useEffect, useRef, useState } from "react";
import { Routes, Route, useNavigate, useParams } from "react-router-dom";

type Message = {
  _id: string;
  room: string;
  name: string;
  message: string;
  createdAt: string;
};

let socket: WebSocket | null = null;

/* =========================
   JOIN PAGE
========================= */

function JoinPage() {
  const [name, setName] = useState("");
  const [room, setRoom] = useState("");
  const navigate = useNavigate();

  const handleJoin = () => {
    if (!name.trim() || !room.trim()) return;

    navigate(`/chat/${room}`, {
      state: { name }
    });
  };

  return (
    <div className="h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-6 rounded-xl shadow-md w-80 space-y-4">
        <h1 className="text-xl font-semibold text-center">Join Chat</h1>

        <input
          placeholder="Your Name"
          className="w-full border p-2 rounded"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          placeholder="Room"
          className="w-full border p-2 rounded"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
        />

        <button
          onClick={handleJoin}
          className="w-full bg-blue-500 text-white p-2 rounded hover:bg-blue-600"
        >
          Join
        </button>
      </div>
    </div>
  );
}

/* =========================
   CHAT PAGE
========================= */

function ChatPage() {
  const { room } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  const name = (history.state?.usr?.name) || "";

  // Connect WebSocket
  useEffect(() => {
    if (!room || !name) {
      navigate("/");
      return;
    }

    socket = new WebSocket("ws://localhost:8080");

    socket.onopen = () => {
      socket?.send(
        JSON.stringify({
          type: "join",
          name,
          room,
        })
      );
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "history") {
        setMessages(data.messages);
      }

      if (data.type === "message") {
        setMessages((prev) => [...prev, data.message]);
      }

      if (data.type === "olderMessages") {
        setMessages((prev) => [...data.messages, ...prev]);
      }
    };

    return () => {
      socket?.close();
    };
  }, [room, name, navigate]);

  // Send message
  const sendMessage = () => {
    if (!input.trim()) return;

    socket?.send(
      JSON.stringify({
        type: "message",
        message: input,
      })
    );

    setInput("");
  };

  // Infinite scroll
  const handleScroll = () => {
    if (!chatRef.current) return;

    if (chatRef.current.scrollTop === 0 && messages.length > 0) {
      socket?.send(
        JSON.stringify({
          type: "loadMore",
          before: messages[0].createdAt,
        })
      );
    }
  };

  // Auto scroll to bottom
  useEffect(() => {
    if (!chatRef.current) return;
    chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages.length]);

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <div className="bg-white shadow p-4 flex justify-between">
        <span className="font-semibold">Room: {room}</span>
        <button
          onClick={() => navigate("/")}
          className="text-sm text-blue-500 hover:underline"
        >
          Leave Room
        </button>
      </div>

      <div
        ref={chatRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-2"
      >
        {messages.map((msg) => (
          <div
            key={msg._id}
            className={`p-2 rounded max-w-xs ${msg.name === name
                ? "bg-blue-500 text-white ml-auto"
                : "bg-white"
              }`}
          >
            <div className="text-xs font-semibold">{msg.name}</div>
            <div>{msg.message}</div>
          </div>
        ))}
      </div>

      <div className="p-4 bg-white flex gap-2">
        <input
          className="flex-1 border p-2 rounded"
          placeholder="Type message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button
          onClick={sendMessage}
          className="bg-blue-500 text-white px-4 rounded hover:bg-blue-600"
        >
          Send
        </button>
      </div>
    </div>
  );
}

/* =========================
   ROUTES
========================= */

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<JoinPage />} />
      <Route path="/chat/:room" element={<ChatPage />} />
    </Routes>
  );
}
