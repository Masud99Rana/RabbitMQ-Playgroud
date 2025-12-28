// order.consumer.js

import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";
import { Stock } from "../models/Stock.js";


/**
 * In-memory map for idempotency
 * (can also persist processed IDs in DB)
 */
const processedMessageIds = new Set();

// export async function consumeOrderEventsForStock() {}



export async function consumeStockEvents() {
  const ch = await connectRabbit();

  // 🟢 Limit messages in-flight per worker
  // Add prefetch so one worker doesn't take too many messages:
  // That’s enough to load-balance.
  // await ch.prefetch(10);  // limit in-flight messages
  
  // Stock-specific queue
  const queue = process.env.STOCK_MAIN_QUEUE || "stock.main";

  // Start consuming
  await ch.consume(queue, async (msg) => {
    if (!msg) return;

    try {
      const routingKey = msg.fields.routingKey;
      const event = JSON.parse(msg.content.toString());
      const messageId = msg.properties.messageId;

      // Idempotency check
      if (processedMessageIds.has(messageId)) {
        log("⚠ Duplicate Order Event skipped:", messageId);
        return ch.ack(msg);
      }

      // 🧠 Tip — Avoid .startsWith() for versioning
      // if (routingKey.startsWith("order.")) { ... }
      // if (event.eventType.startsWith("order.created")) {}

      // Handle Order Created
      if (routingKey === "order.created.v1") {
        for (const item of event.data.items) {
          await Stock.updateOne(
            { productId: item.productId },
            { $inc: { quantity: -item.qty } },
            { upsert: true }
          );
        }
        log(`📦 Stock decremented for order ${event.eventId}`);
        // log(`📦 Processing Order event: 📨 [${routingKey}]`, event.eventId);
      }
      
      // Handle Order Cancelled
      if (routingKey === "order.cancelled.v1") {
        for (const item of event.data.items) {
          await Stock.updateOne(
            { productId: item.productId },
            { $inc: { quantity: item.qty } },
            { upsert: true }
          );
          log(`♻ Stock restored +${item.qty} for product ${item.productId}`);
        }
      }
      
      log(`📦 Processed Order event: 📨 [${routingKey}]`, event.eventId);

      // Mark as processed
      processedMessageIds.add(messageId);
      ch.ack(msg);

    } catch (err) {
      log(`❌ Failed to handle order event, retrying 🔁: ${err.message}`);
      // Send to Stock's own retry queue → main → DLQ
      ch.nack(msg, false, false); // to retry+DLQ flow
    }
  });

  log(`🚀 [consumeOrderEvents] Stock consumer active with prefetch(10) on queue: ${queue}`);
  // log(`🚀 Stock Service consuming Order events on queue: ${queue}`);
}


