import mongoose from "mongoose";
import "dotenv/config";
import { OutboxEvent } from "../models/OutboxEvent.js";
import { publishOrderEvent } from "../producers/order.producer.js";
import { log } from "../utils/logger.js";

/**
 * Outbox Worker:
 * 1. Finds unsent events
 * 2. Publishes them to RabbitMQ
 * 3. Marks sent=true on success
 * 4. Retries on failure (max retries = 3)
 */
async function runOutboxWorker() {
  await mongoose.connect(process.env.MONGO_URL);

  log("Outbox worker started...");

  setInterval(async () => {
    const events = await OutboxEvent.find({ sent: false, retries: { $lt: 3 } }).limit(50);

    for (const event of events) {
      try {
        await publishOrderEvent(event);
        event.sent = true;
        await event.save();
      } catch (err) {
        event.retries += 1;
        await event.save();
        log("Failed to send event, will retry", { eventId: event.eventId, retries: event.retries });
      }
    }
  }, 5000); // every 5 seconds

  startDLQMonitor();
  startDLQReprocessor();
}

runOutboxWorker();
