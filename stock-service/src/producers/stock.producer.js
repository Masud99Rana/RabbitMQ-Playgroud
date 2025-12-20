// stock.producer.js 
// ***** This file was copied from order-service%20copy/src/producers/order.producer.js and modified accordingly *****

import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function publishOrder(order) {
  const ch = await connectRabbit();
  ch.publish(
    "order.exchange",
    "main",
    Buffer.from(JSON.stringify(order)),
    { persistent: true }
  );
  log("Order Published:", order.orderId);
}
