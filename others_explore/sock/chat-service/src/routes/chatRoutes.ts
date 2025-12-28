import { Router } from "express";
import {
  health,
  createRoom,
  getUserChats,
  getMessages,
  sendMessage,
} from "../controllers/chatController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.get("/health", health);
router.post("/rooms", authMiddleware, createRoom);
router.get("/rooms", authMiddleware, getUserChats);
router.get("/rooms/:chatId/messages", authMiddleware, getMessages);
router.post("/rooms/:chatId/messages", authMiddleware, sendMessage);

export default router;
