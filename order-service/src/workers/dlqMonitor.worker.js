import { connectRabbit } from "../rabbit/rabbit.js";
import "dotenv/config";
import { log } from "../utils/logger.js";
import axios from "axios"; // for Slack webhook
import mongoose from "mongoose";
import { OutboxEvent } from "../models/OutboxEvent.js";

const DLQ_QUEUE = process.env.ORDER_DLQ;
const ALERT_WEBHOOK = process.env.SLACK_WEBHOOK || ""; // Slack webhook URL

async function sendSlackAlert(msg) {
  if (!ALERT_WEBHOOK) return;
  try {
    await axios.post(ALERT_WEBHOOK, { text: msg });
  } catch (err) {
    log("Slack alert failed:", err.message);
  }
}

export async function startDLQMonitor() {
  const ch = await connectRabbit();

  setInterval(async () => {
    try {
      const q = await ch.checkQueue(DLQ_QUEUE);
      const count = q.messageCount;
      if (count > 0) {
        const msg = `[DLQ ALERT] ${count} messages in DLQ`;
        log(msg);
        await sendSlackAlert(msg);
      }
    } catch (err) {
      log("DLQ monitor error:", err.message);
    }
  }, 15000); // every 15 seconds
}
