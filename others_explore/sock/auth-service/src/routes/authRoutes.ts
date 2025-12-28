import { Router } from "express";
import { register, login, verifyToken, health } from "../controllers/authController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.get("/health", health);
router.post("/register", register);
router.post("/login", login);
router.get("/verify", authMiddleware, verifyToken);

export default router;
