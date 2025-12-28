import { Server } from "socket.io";
import { createAdapter } from "socket.io-redis";
import Redis from "ioredis";

export function initSocket(server: any) {
  const io = new Server(server, {
    cors: { origin: "*" },
  });

  const pubClient = new Redis({ host: process.env.REDIS_HOST, port: parseInt(process.env.REDIS_PORT!) });
  const subClient = pubClient.duplicate();

  io.adapter(createAdapter(pubClient, subClient));

  const onlineUsers = new Map<string, string>(); // userId -> socketId

  io.on("connection", (socket) => {
    const { userId } = socket.handshake.query;
    if (userId) onlineUsers.set(userId as string, socket.id);

    socket.on("send_message", (data) => {
      const { chatId, content, senderId } = data;
      io.to(chatId).emit("receive_message", data);
    });

    socket.on("join_room", (chatId) => socket.join(chatId));
    socket.on("leave_room", (chatId) => socket.leave(chatId));

    socket.on("disconnect", () => {
      if (userId) onlineUsers.delete(userId as string);
    });
  });

  return io;
}
