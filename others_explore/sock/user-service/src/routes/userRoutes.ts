import { Router } from "express";
import {
  getProfile,
  updateProfile,
  getUserById,
  searchUsers,
  health,
} from "../controllers/userController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.get("/health", health);
router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, updateProfile);
router.get("/search/:query", authMiddleware, searchUsers);
router.get("/:userId", authMiddleware, getUserById);

export default router;
