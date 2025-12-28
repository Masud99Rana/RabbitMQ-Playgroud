import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

const processedMessageIds = new Set();

export async function consumeOrderEvents() {
  const ch = await connectRabbit();
  const queue = process.env.ORDER_MAIN_QUEUE || "order.main";

  // Limit in-flight messages
  await ch.prefetch(10);

  await ch.consume(queue, async (msg) => {
    if (!msg) return;

    const routingKey = msg.fields.routingKey;
    const event = JSON.parse(msg.content.toString());
    const messageId = msg.properties.messageId;

    if (processedMessageIds.has(messageId)) {
      log("⚠ Duplicate Stock Event skipped:", messageId);
      return ch.ack(msg);
    }

    try {
      if (routingKey === "stock.low") {
        log("⚡ Low stock alert received:", event);
        // e.g., notify customer or trigger restock
      }

      if (routingKey === "stock.updated") {
        log("ℹ Stock updated event received:", event);
        // e.g., update order eligibility
      }

      processedMessageIds.add(messageId);
      ch.ack(msg);

    } catch (err) {
      log(`❌ Failed to process stock event: ${err.message}`);
      ch.nack(msg, false, false); // send to retry / DLQ
    }
  });

  log(`🚀 Order Service consuming Stock events on queue: ${queue}`);
}
