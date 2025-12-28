// stock.consumer.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";
import { Stock } from "../models/Stock.js";

const processedMessageIds = new Set();

export async function consumeOrderEventsTemp() {

  const ch = await connectRabbit();
  const queue = process.env.ORDER_MAIN_QUEUE || "order.main";

  await ch.consume(queue, async (msg) => {
    if (!msg) return;

    try {
      const messageId = msg.properties.messageId;

      if (processedMessageIds.has(messageId)) {
        log("⚠ Duplicate skipped:", messageId);
        ch.ack(msg);
        return;
      }

            
      const routingKey = msg.fields.routingKey;
      const event = JSON.parse(msg.content.toString());

      log(`📦 Processing Order event: 📨[${routingKey}]`, event);


      for (const item of event.items) {
        await Stock.updateOne(
          { productId: item.productId },
          { $inc: { quantity: -item.qty } },
          { upsert: true }
        );
        log(`🟢 Stock -${item.qty} for product ${item.productId}`);
      }


      // // Handle Order Created
      // if (routingKey === "order.created") {
      //   for (const item of event.items) {
      //     await Stock.updateOne(
      //       { productId: item.productId },
      //       { $inc: { quantity: -item.qty } },
      //       { upsert: true }
      //     );
      //     log(`📦 Reduced stock: ${item.productId} -${item.qty}`);
      //   }
      // }

      // // Handle Order Cancelled
      // if (routingKey === "order.cancelled") {
      //   for (const item of event.items) {
      //     await Stock.updateOne(
      //       { productId: item.productId },
      //       { $inc: { quantity: item.qty } },
      //       { upsert: true }
      //     );
      //     log(`♻ Restored stock: ${item.productId} +${item.qty}`);
      //   }
      // }

      processedMessageIds.add(messageId);
      ch.ack(msg);

      log(`✅ Completed Order event. 📨[${routingKey}], 📦: ${event.orderId}, `);
    } catch (err) {
      log(`❌ Failed to handle event,  retrying 🔁: ${err.message}`);
      ch.nack(msg, false, false); // sends to retry/DLQ (handled by OrderSvc)
    }
  });

  // log("🔥 Stock consumer running…");
  log(`🚀 Stock Consumer Live on queue: ${queue}`);
}



// example of stock consumer
// // stock/consumer.js
// import { connectRabbit } from "../rabbit/rabbit.js";
// import { log } from "../utils/logger.js";
// import { Stock } from "../models/Stock.js";

// const processedMessageIds = new Set();

export async function consumeEventsTemp() {
  const ch = await connectRabbit();
  const queue = process.env.STOCK_MAIN_QUEUE || "stock.main";

  await ch.consume(queue, async (msg) => {
    if (!msg) return;

    try {
      const messageId = msg.properties.messageId;
      const routingKey = msg.fields.routingKey;
      const event = JSON.parse(msg.content.toString());

      // Idempotency
      if (processedMessageIds.has(messageId)) {
        log("⚠ Duplicate skipped:", messageId);
        return ch.ack(msg);
      }

      // ----- Handle Order Events -----
      if (routingKey.startsWith("order.")) {
        log(`📦 Handling Order event [${routingKey}]`, event);

        if (routingKey === "order.created.v1") {
          for (const item of event.data.items) {
            const stock = await Stock.findOne({ productId: item.productId });
            const oldQty = stock?.quantity || 0;
            await Stock.updateOne(
              { productId: item.productId },
              { $inc: { quantity: -item.qty } },
              { upsert: true }
            );
            log(`🟢 Stock -${item.qty} for product ${item.productId}`);
            if (oldQty - item.qty < 5) {
              await publishStockLowAlert(item.productId, oldQty - item.qty);
            }
            await publishStockUpdated(item.productId, oldQty, oldQty - item.qty);
          }
        }

        if (routingKey === "order.cancelled.v1") {
          for (const item of event.data.items) {
            const stock = await Stock.findOne({ productId: item.productId });
            const oldQty = stock?.quantity || 0;
            await Stock.updateOne(
              { productId: item.productId },
              { $inc: { quantity: item.qty } },
              { upsert: true }
            );
            log(`♻ Stock restored +${item.qty} for product ${item.productId}`);
            await publishStockUpdated(item.productId, oldQty, oldQty + item.qty);
          }
        }
      }

      // ----- Handle Stock Events (self-consumption, optional) -----
      if (routingKey.startsWith("stock.")) {
        log(`🔄 Handling Stock event [${routingKey}]`, event);
        // Example: internal reordering or analytics triggers
      }

      processedMessageIds.add(messageId);
      ch.ack(msg);
    } catch (err) {
      log(`❌ Failed to handle event [${msg.fields.routingKey}], retrying: ${err.message}`);
      ch.nack(msg, false, false); // Stock's own retry → main → DLQ
    }
  });

  log(`🚀 Stock Consumer running on queue: ${queue}`);
}