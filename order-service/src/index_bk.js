// index.js
import { setupOrderQueues } from "./rabbit.js";
import { startOrderConsumer } from "./order.consumer.js";
import { publishOrder } from "./order.producer.js";

async function start() {
  await setupOrderQueues();
  await startOrderConsumer();

  // send test orders
  await publishOrder({ orderId: 1, userId: 88, amount: 199 });
  await publishOrder({ orderId: 2, userId: 22, amount: 299, fail: true });
  await publishOrder({ orderId: 3, userId: 12, amount: 399 });
}

start();
