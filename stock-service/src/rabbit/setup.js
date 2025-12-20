import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function setupStockQueues() {
  const ch = await connectRabbit();

  // await ch.assertExchange("stock.exchange", "topic", { durable: true });
  // await ch.assertQueue("stock.main", { durable: true });
  // await ch.bindQueue("stock.main", "stock.exchange", "update");

  // log("Stock Queues Ready");

  const queue = process.env.ORDER_QUEUE;
  await ch.assertQueue(queue, { durable: true });
  log(`✔ Stock queue initialized: ${queue}`);

}


export async function setupQueues() {
  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE || "order.exchange";
  const mainQueue = process.env.ORDER_QUEUE || "order.main";
  const retryQueue = process.env.ORDER_RETRY_QUEUE || "order.retry";
  const dlq = process.env.ORDER_DLQ || "order.dlq";


  // Topic exchange for orders
  await ch.assertExchange(exchange, "topic", { durable: true });

  // Main queue
  await ch.assertQueue(mainQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "retry"
  });

  // Retry queue
  await ch.assertQueue(retryQueue, {
    durable: true,
    deadLetterExchange: exchange,
    deadLetterRoutingKey: "main",
    messageTtl: 30000
  });

  // Dead-letter queue
  await ch.assertQueue(dlq, { durable: true });

  // Bind queues
  await ch.bindQueue(mainQueue, exchange, "main");
  await ch.bindQueue(retryQueue, exchange, "retry");
  await ch.bindQueue(dlq, exchange, "dlq");

  log("RabbitMQ queues ready in Stock Service");
}