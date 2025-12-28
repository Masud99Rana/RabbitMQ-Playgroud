// stock.producer.js 
// ***** This file was copied from order-service%20copy/src/producers/order.producer.js and modified accordingly *****

import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";
import { v4 as uuidv4 } from "uuid";



export async function publishStockEvent(eventType, data) {

  // // Example usage:
  // await publishStockEvent("stock.reserved.v1", {
  //   orderId: "123",
  //   items: [{ productId: "P1", qty: 2 }],
  // });

  const ch = await connectRabbit();
  const exchange = process.env.STOCK_EXCHANGE || "stock.exchange";

  const event = {
    eventId: uuidv4(),
    eventType,
    eventVersion: 1,
    timestamp: Date.now(),
    source: "stock-service",
    data,
  };

  ch.publish(exchange, eventType, Buffer.from(JSON.stringify(event)), {
    persistent: true,
    messageId: event.eventId,
  });

  log(`📤 Stock Event Published: ${eventType}, ID: ${event.eventId}`);
  return event;
}

export async function publishStockEventTemp(routingKey, data) {
  const ch = await connectRabbit();
  const exchange = process.env.STOCK_EXCHANGE || "stock.exchange";

  ch.publish(exchange, routingKey, Buffer.from(JSON.stringify(data)), {
    persistent: true,
    messageId: data.eventId || data.id, // ensures idempotency
  });

  log(`📤 Stock event published: [${routingKey}]`, data);
}

// Example helper functions
export async function publishStockLowAlert(productId, qty) {
  await publishStockEvent("stock.low.v1", {
    eventId: `${productId}-${Date.now()}`,
    productId,
    quantity: qty,
    timestamp: new Date(),
  });
}

export async function publishStockUpdated(productId, oldQty, newQty) {
  await publishStockEvent("stock.updated.v1", {
    eventId: `${productId}-${Date.now()}`,
    productId,
    oldQuantity: oldQty,
    newQuantity: newQty,
    timestamp: new Date(),
  });
}









export async function publishStockMainEventTemp(event) {

  // Event structure example:
  // await publishStockEvent({
  //   eventId: "stock-low-123",
  //   type: "StockLow",
  //   productId: "P1",
  //   availableQty: 3
  // });

  const ch = await connectRabbit();

  const exchange = process.env.STOCK_EXCHANGE || "stock.exchange";
  const routingKey = "main";

  ch.publish(exchange, routingKey, Buffer.from(JSON.stringify(event)), {
    persistent: true,
    messageId: event.eventId,
  });

  log(`📤 Stock Event Published: ${event.eventId}`);
}