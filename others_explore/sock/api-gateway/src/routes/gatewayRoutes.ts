import { Router, Request, Response } from "express";
import axios from "axios";

const router = Router();

/**
 * Generic proxy function to forward requests to microservices
 */
const proxyRequest = async (url: string, req: Request, res: Response) => {
  try {
    const response = await axios({
      method: req.method as any,
      url,
      data: req.body,
      headers: req.headers,
      params: req.query,
    });
    res.status(response.status).json(response.data);
  } catch (err: any) {
    res.status(err.response?.status || 500).json(err.response?.data || { message: "Server error" });
  }
};

// Proxy Auth Service
router.all("/auth/*", (req, res) => {
  const url = `${process.env.AUTH_SERVICE}${req.path.replace("/auth", "")}`;
  proxyRequest(url, req, res);
});

// Proxy User Service
router.all("/users/*", (req, res) => {
  const url = `${process.env.USER_SERVICE}${req.path.replace("/users", "")}`;
  proxyRequest(url, req, res);
});

// Proxy Chat Service
router.all("/chats/*", (req, res) => {
  const url = `${process.env.CHAT_SERVICE}${req.path.replace("/chats", "")}`;
  proxyRequest(url, req, res);
});

export default router;
