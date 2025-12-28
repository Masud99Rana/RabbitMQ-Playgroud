import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import chatRoutes from "./routes/chatRoutes";
import { initSocket } from "./socket/index";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// Routes
app.use("/chats", chatRoutes);

const server = http.createServer(app);
const io = initSocket(server);

const PORT = process.env.PORT || 3002;
server.listen(PORT, () => console.log(`Chat service running on port ${PORT}`));
