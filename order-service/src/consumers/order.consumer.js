// order.consumer.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function startOrderConsumer() {
  const ch = await connectRabbit();
  await ch.prefetch(1);

  // const queue = process.env.ORDER_QUEUE;

  log("Order Consumer Started...");

  ch.consume("order.main", async (msg) => {
    if (!msg) return;

    const content = JSON.parse(msg.content.toString());
    log("Processing Order:", content);

    try {
      // simulate processing
      if (content.fail) throw new Error("Force failure test!");

      log("Order completed:", order.orderId);
      ch.ack(msg);
    } catch (err) {
      const attempts = (msg.properties.headers["x-attempts"] || 0) + 1;

      if (attempts >= 3) {
        log("Order failed permanently → DLQ");
        ch.publish(
          "order.exchange",
          "dlq",
          msg.content,
          { persistent: true }
        );
        return ch.ack(msg);
      }

      log(`Retry ORDER ${order.orderId} attempt ${attempts}`);
      ch.publish(
        "order.exchange",
        "retry",
        msg.content,
        {
          persistent: true,
          headers: { "x-attempts": attempts }
        }
      );
      ch.ack(msg);
    }
  });
}
