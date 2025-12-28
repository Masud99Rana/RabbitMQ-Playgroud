// stock/setup.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

// naming suggestions:
// setupStockQueues  
// setupStockEventQueues
// initializeStockQueues
// configureStockQueues
// initStockEventQueues

export async function setupStockEventQueues() {
  const ch = await connectRabbit();

   // Exchanges
  const stockExchange  = process.env.STOCK_EXCHANGE || "stock.exchange";
  const orderExchange = process.env.ORDER_EXCHANGE || "order.exchange";

  // Queues
  const mainQueue = process.env.STOCK_MAIN_QUEUE || "stock.main";
  const retryQueue = process.env.STOCK_RETRY_QUEUE || "stock.retry";
  const dlq = process.env.STOCK_DLQ || "stock.dlq";


  // Stock topic exchange for event routing
  await ch.assertExchange(stockExchange, "topic", { durable: true });
  
  // => Queues with retry/DLQ
  // main processing queue (send failed jobs to retry exchange)
  await ch.assertQueue(mainQueue, {
    durable: true,
    deadLetterExchange: stockExchange,
    deadLetterRoutingKey: "retry",
  });

  // retry queue - 30 sec backoff (30 sec delay, then sends back to main)
  await ch.assertQueue(retryQueue, {
    durable: true,
    deadLetterExchange: stockExchange,
      deadLetterRoutingKey: "main",
      messageTtl: 30000, // 30s delay
    });
  
    // Dead letter queue (permanently failed)
    await ch.assertQueue(dlq, { durable: true });
  
    // Bind queues to exchange ( Bind queues for internal retry handling )
    await ch.bindQueue(mainQueue, stockExchange, "main");
    await ch.bindQueue(retryQueue, stockExchange, "retry");
    await ch.bindQueue(dlq, stockExchange, "dlq");

    // Bind event routing (for all stock.* events to main queue)
      // 🎯 When should you bind it?
      // Stock publishes events like:
      // stock.low → low inventory alert
      // stock.updated → stock adjusted for some reason
    await ch.bindQueue(mainQueue, stockExchange, "stock.*");

    // -> Bind to Order events that Stock cares about
    // await ch.bindQueue(mainQueue, orderExchange, "order.created.*");
    // -> wants all Order events
    // await ch.bindQueue(mainQueue, orderExchange, "order.#");
    // -> wildcard flexibility:
    // await ch.bindQueue(mainQueue, orderExchange, "order.*.v1");

    // 📌 Bind ONLY the required order events
    await ch.bindQueue(mainQueue, orderExchange, "order.created.v1");
    await ch.bindQueue(mainQueue, orderExchange, "order.cancelled.v1");

    // 📌 Then bind queue:
    // order.created.*  → only v1 and v2 ( all created events, any version )
    // order.*.v1       → only version 1 events ( all order events, v1 only )
    // order.#          → EVERYTHING ( all order events, any version )
  
    log("🐇 [setupStockEventQueues] ✔ Stock queues ready and bound to order.* events");
}




