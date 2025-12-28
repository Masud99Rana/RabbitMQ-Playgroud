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
 * Get profile of logged-in user
 */
export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Update profile (name, avatar)
 */
export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const { name, avatar } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name, avatar },
    });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get user by ID
 */
export const getUserById = async (req: AuthRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Search users by name or email
 */
export const searchUsers = async (req: AuthRequest, res: Response) => {
  try {
    const { query } = req.params;
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
        ],
      },
    });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
