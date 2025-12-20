// order.producer.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

/**
 * Publish order events from outbox to RabbitMQ
 * Uses eventId as jobId to prevent duplicates
 */

export async function publishOrderEvent(order) {
  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE;
  const routingKey = "main";

  // ch.publish(
  //   "order.exchange",
  //   "main",
  //   Buffer.from(JSON.stringify(order)),
  //   { persistent: true }
  // );

  ch.publish(exchange, routingKey, Buffer.from(JSON.stringify(order)), {
    persistent: true,
    messageId: order.orderId // ensures idempotency
  });

  log("📤 Order Event Published:", order.orderId);
}
