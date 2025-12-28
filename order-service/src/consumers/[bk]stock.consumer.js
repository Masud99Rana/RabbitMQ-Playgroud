// stock.consumer.js

import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

/**
 * In-memory map for idempotency
 * (can also persist processed IDs in DB)
 */
const processedMessageIds = new Set();

export async function consumeStockEvents() {
  const ch = await connectRabbit();

  // Stock-specific queue
  const queue = process.env.STOCK_MAIN_QUEUE || "stock.main";

  // Start consuming
  await ch.consume(queue, async (msg) => {

    
    if (!msg) return;

    try {
      const messageId = msg.properties.messageId;

      // Idempotency check
      if (processedMessageIds.has(messageId)) {
        log("⚠ Duplicate skipped:", messageId);
        return ch.ack(msg);
      }

      const routingKey = msg.fields.routingKey;
      const event = JSON.parse(msg.content.toString());

     

      // if (routingKey.startsWith("order.")) { ... }
      // if (event.eventType.startsWith("order.created")) {
      //   for (const item of event.data.items) {
      //     await Stock.updateOne(
      //       { productId: item.productId },
      //       { $inc: { quantity: -item.qty } },
      //       { upsert: true }
      //     );
      //     log(`🟢 Stock updated: -${item.qty} for ${item.productId}`);
      //   }
      // }

      // Handle Order Created
      if (routingKey === "order.created.v1") {
        // for (const item of event.data.items) {
          // await Stock.updateOne(
          //   { productId: item.productId },
          //   { $inc: { quantity: -item.qty } },
          //   { upsert: true }
          // );
          // log(`🟢 Stock updated: -${item.qty} for product ${item.productId}`);
        // }

        //  log(`📦 Processing Order event: 📨 [${routingKey}]`, event.eventId);
        log(`📦 Processed Order event: 📨 [${routingKey}]`, event.eventId);
      }

      // Handle Order Cancelled
      if (routingKey === "order.cancelled.v1") {
      }

      // Mark as processed
      processedMessageIds.add(messageId);
      ch.ack(msg);

    } catch (err) {
      log(`❌ Failed to handle event, retrying 🔁: ${err.message}`);
      // Send to Stock's own retry queue → main → DLQ
      ch.nack(msg, false, false);
    }
  });

  log(`🚀 [consumeOrderEvents] Stock Consumer Live on queue: ${queue}`);
}
