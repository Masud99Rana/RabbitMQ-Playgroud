import mongoose from "mongoose";
import { OutboxEvent } from "../models/OutboxEvent.js";
import { publishOrderEvent } from "../producers/order.producer.js";
import { log } from "../utils/logger.js";

// All events stored in OutboxEvent
// To replay events:
// You can expose a POST /replay API endpoint if you want manual trigger.
export async function replayEvents() {
  const events = await OutboxEvent.find({}).sort({ createdAt: 1 });

  for (const event of events) {
    try {
      await publishOrderEvent(event);
      log("Replayed event:", event.eventId);
    } catch (err) {
      log("Failed replay:", event.eventId, err.message);
    }
  }
}
