import amqp from "amqplib";
import { log } from "../utils/logger.js";

let conn = null;
let channel = null;

const RABBIT_URL = process.env.RABBIT_URL || "amqp://localhost:5672";

/**
 * Reconnect logic: ensures worker survives RabbitMQ restarts
 */

export async function connectRabbit() {
  if (channel) return channel;
  try {
    conn = await amqp.connect(RABBIT_URL, { heartbeat: 10 });

    conn.on("close", () => {
      log("[RABBIT] RabbitMQ connection closed, reconnecting...");
      channel = null;
      setTimeout(connectRabbit, 2000);
    });

    conn.on("error", (err) => log("[RABBIT] RabbitMQ error:", err.message));

    channel = await conn.createChannel();
    log("[RABBIT] 🐇 Connected to RabbitMQ");
    return channel;
  } catch (err) {
    log("[RABBIT] RabbitMQ connection failed, retrying in 5s...", err.message);
    setTimeout(connectRabbit, 3000);
  }
}
