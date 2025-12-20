import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function setupOrderQueues() {
  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE || "order.exchange";
  const mainQueue = process.env.ORDER_QUEUE || "order.main";
  const retryQueue = process.env.ORDER_RETRY_QUEUE || "order.retry";
  const dlq = process.env.ORDER_DLQ || "order.dlq";

  // Topic exchange supports routing
  // await ch.assertExchange("order.exchange", "topic", { durable: true });
  await ch.assertExchange(exchange, "topic", { durable: true });

  /**
   *  Main processing queue
   *  deadLetterExchange causes failed jobs to be routed to retry queue
   */
  await ch.assertQueue(mainQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "retry",
  });

  /**
   *  RETRY queue – 30 sec backoff
   *  TTL delays message
   *  After TTL expires -> moves back to main queue
   */
  await ch.assertQueue(retryQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "main",
    messageTtl: 30000, // 30s delay
  });

  /**
   * DEAD LETTER queue
   * DLQ queue receives items that exceeded retry attempts
   */
  await ch.assertQueue(dlq, { durable: true });

  // Routing
  // await ch.bindQueue("order.main", "order.exchange", "main");
  // await ch.bindQueue("order.retry", "order.exchange", "retry");
  // await ch.bindQueue("order.dlq", "order.exchange", "dlq");

  await ch.bindQueue(mainQueue, exchange, "main");
  await ch.bindQueue(retryQueue, exchange, "retry");
  await ch.bindQueue(dlq, exchange, "dlq");

  log("Order Queues Ready");
}
