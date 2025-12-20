// stock.consumer.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";
import { Stock } from "../models/Stock.js";

/**
 * In-memory map to track processed message IDs for idempotency
 * (Alternatively, store processed events in Mongo)
 */
const processedMessageIds = new Set();

// export async function startStockConsumer() {}

export async function consumeOrderEvents() {
  const ch = await connectRabbit();

  const queue = process.env.ORDER_QUEUE;

  // channel.consume(queue, (msg) => {
  //   const order = JSON.parse(msg.content.toString());
  //   log("📦 Reduce stock for:", order);

  //   channel.ack(msg);
  // });

  // ch.consume("stock.main", (msg) => {
  //   const order = JSON.parse(msg.content.toString());
  //   log("📦 Reduce stock for:", order);
  //   ch.ack(msg);
  // });


  await ch.consume(queue, async (msg) => {
    try {
      const messageId = msg.properties.messageId;
      if (processedMessageIds.has(messageId)) {
        log("Duplicate message skipped:", messageId);
        ch.ack(msg);
        return;
      }

      const event = JSON.parse(msg.content.toString());
      log("Received OrderCreated event:", event);

      // Update stock for each item
      for (const item of event.items) {
        await Stock.updateOne(
          { productId: item.productId },
          { $inc: { quantity: -item.qty } },
          { upsert: true }
        );
        log(`Stock updated for product ${item.productId}, qty -${item.qty}`);
      }

      // Mark message processed
      processedMessageIds.add(messageId);

      log("Completed OrderCreated event:", event);
      ch.ack(msg);
    } catch (err) {
      log("Failed to process order event, will retry:", err.message);
      ch.nack(msg, false, false); // send to retry / DLQ
    }
  });

  log("Stock consumer running...");

}