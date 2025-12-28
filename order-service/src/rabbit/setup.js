// order/setup.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function setupOrderEventQueues() {
  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE || "order.exchange";
  const mainQueue = process.env.ORDER_MAIN_QUEUE || "order.main";
  const retryQueue = process.env.ORDER_RETRY_QUEUE || "order.retry";
  const dlq = process.env.ORDER_DLQ || "order.dlq";

  // topic exchange for event routing
  // await ch.assertExchange("order.exchange", "topic", { durable: true });
  await ch.assertExchange(exchange, "topic", { durable: true });

  // main processing queue (send failed jobs to retry exchange)
  await ch.assertQueue(mainQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "retry",
  });

  // retry queue - 30 sec backoff (30 sec delay, then sends back to main)
  await ch.assertQueue(retryQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "main",
    messageTtl: 30000, // 30s delay
  });

  // Dead letter queue (permanently failed)
  await ch.assertQueue(dlq, { durable: true });

  // Bind queues to exchange ( Bind queues for internal retry handling )
  // await ch.bindQueue("order.main", "order.exchange", "main");
  // await ch.bindQueue("order.retry", "order.exchange", "retry");
  // await ch.bindQueue("order.dlq", "order.exchange", "dlq");

  await ch.bindQueue(mainQueue, exchange, "main");
  await ch.bindQueue(retryQueue, exchange, "retry");
  await ch.bindQueue(dlq, exchange, "dlq");

  // Bind event routing (for all order.* events to main queue)
  await ch.bindQueue(mainQueue, exchange, "order.*");


  log("✔ [setupOrderQueues] ✔ Order Service queues ready");
}
