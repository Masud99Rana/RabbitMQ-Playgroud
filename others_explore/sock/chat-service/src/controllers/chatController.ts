import { Response } from "express";
import { prisma } from "../prisma/client";
import { AuthRequest } from "../types";

/**
 * Health check
 */
export const health = (_req: any, res: Response) => {
  res.json({ status: "ok" });
};

/**
 * Create chat room
 */
export const createRoom = async (req: AuthRequest, res: Response) => {
  try {
    const { name, type, userIds } = req.body;
    if (!name || !type || !userIds) return res.status(400).json({ message: "Missing fields" });

    const chat = await prisma.chat.create({
      data: {
        name,
        type,
        users: { create: userIds.map((id: string) => ({ userId: id })) },
      },
      include: { users: true },
    });

    res.json(chat);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get user's chats
 */
export const getUserChats = async (req: AuthRequest, res: Response) => {
  try {
    const chats = await prisma.chat.findMany({
      where: { users: { some: { userId: req.user!.id } } },
      include: { users: true },
    });
    res.json(chats);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get chat messages
 */
export const getMessages = async (req: AuthRequest, res: Response) => {
  try {
    const { chatId } = req.params;
    const messages = await prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: "asc" },
    });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Send message
 */
export const sendMessage = async (req: AuthRequest, res: Response) => {
  try {
    const { chatId, content } = req.body;
    const message = await prisma.message.create({
      data: {
        content,
        userId: req.user!.id,
        chatId,
      },
    });
    res.json(message);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
