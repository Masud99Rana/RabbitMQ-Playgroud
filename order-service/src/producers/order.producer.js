// order.producer.js
import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Publish order events to RabbitMQ
 * Uses eventId as jobId to prevent duplicates
 * Customer places order -> order.created.v1
 * Seller confirms order -> order.updated.v1
 * Warehouse packs order -> order.packed.v1
 * Delivery starts [Courier picked] -> order.shipped.v1
 * Order delivered -> order.delivered.v1
 * Order cancelled -> order.cancelled.v1
 * Order returned -> order.returned.v1
 * Payment processed -> order.paid.v1
 * Payment failed -> order.payment_failed.v1
 * Refund issued -> order.refunded.v1
 * Customer requests refund -> order.refund_requested.v1
 * Customer reviews order -> order.reviewed.v1
 * etc.
 */


export async function publishOrderEvent(eventType, data) {

  // // Usage Example:
  // await publishOrderEvent("order.created.v1", {
  //   orderId: "123",
  //   items: [{ productId: "P1", qty: 2 }],
  //   total: 500,
  // });

  const ch = await connectRabbit();
  const exchange = process.env.ORDER_EXCHANGE || "order.exchange";

  const event = {
    eventId: uuidv4(),
    eventType,
    eventVersion: 1,
    timestamp: Date.now(),
    source: "order-service",
    data,
  };

  ch.publish(exchange, eventType, Buffer.from(JSON.stringify(event)), {
    persistent: true,
    messageId: event.eventId,
  });

  log(`📤 Order Event Published: ${eventType}, ID: ${event.eventId}`);
  return event;
}

export async function publishOrderEventTest() {
  const ch = await connectRabbit();
  const exchange = process.env.ORDER_EXCHANGE || "order.exchange";
  const routingKey = "order.created.v1";

  // const testEvent = {
  //   // eventId: uuidv4(),
  //   eventId: "1",
  //   eventType: "order.created.v1",
  //   eventVersion: 1,
  //   timestamp: Date.now(),
  //   source: "order-service",
  //   data: {
  //     orderId: "T-1001",
  //     items: [{ productId: "P-1", qty: 2 }],
  //   },
  // };

  // ch.publish(exchange, routingKey, Buffer.from(JSON.stringify(testEvent)), {
  //   persistent: true,
  //   messageId: testEvent.eventId,
  // });

  const total = 100;

    const routingKeys = [
      "order.created.v1",
      // "order.updated.v1",
      // "order.cancelled.v1",
      // "order.shipped.v1"
    ];

  const orders = Array.from({ length: total }).map((_, idx) => {
    const key = routingKeys[Math.floor(Math.random() * routingKeys.length)];

    return{
      // routingKey: "order.created.v1",
      routingKey: key,
      payload: {
        eventId:`TEST-${idx + 1}`,
        eventType: "order.created.v1",
        eventVersion: 1,
        timestamp: Date.now(),
        source: "order-service",
        data: {
          orderId: `TEST-${idx + 1}`,
          items: [
            { productId: "P-100", qty: Math.floor(Math.random() * 5) + 1 },
            { productId: "P-200", qty: Math.floor(Math.random() * 3) + 1 }
          ]
        },
      },
    };
  });

  log("--------------publishOrderEventTest() start-----------------");
  log(`🚀 Starting publish of ${total} messages...\n`);
  const start = performance.now();

  orders.forEach((event) => {
    const content = Buffer.from(JSON.stringify(event.payload));
    ch.publish(exchange, event.routingKey, content, {
      persistent: true,
      // messageId: crypto.randomUUID(),
      messageId: event.payload.eventId,
      type: event.routingKey,
    });
    log(`📤 Sent event → ${event.routingKey} (${event.payload.eventId})`);
  });

  log(`🎉 Successfully published ${total} events!`);
  log(`📤 Test Order Event Published to ${exchange} with routing key ${routingKey}`);
  
  const end = performance.now();
  const duration = end - start;
  const perMsg = duration / total;
  const msgPerSec = (total / duration) * 1000;
  log("------- \n");
  log(`🏁 Completed publish! ${total} events!`);
  log(`⏱ Total time: ${duration.toFixed(2)} ms`);
  log(`📨 Time per message: ${perMsg.toFixed(4)} ms`);
  log(`⚡ Messages/second: ${msgPerSec.toFixed(2)} msg/s\n`);

  log("--------------publishOrderEventTest() end-----------------");
}

export async function publishOrderCreatedEventTemp(order) {

  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE;
  // const routingKey = "main";
  const routingKey = "order.created.v1";

  const messageId = uuidv4();

  ch.publish(
    exchange,
    routingKey,
    Buffer.from(JSON.stringify(order)),
    {
      persistent: true,  // survives broker restart
      messageId, // ensures idempotency
      contentType: "application/json",
    }
  );

  log(`🐇 [publishOrderEvent] Published,  Exchange -> ${exchange}, Key -> ${routingKey}`);
  log("📤 MessageID: 📨", messageId);
}


export async function publishOrderShippedEventTemp(order) {
  
  const ch = await connectRabbit();

  const exchange = process.env.ORDER_EXCHANGE;
  // const routingKey = "main";
  const routingKey = "order.shipped.v1";

  const messageId = uuidv4();

  ch.publish(
    exchange,
    routingKey,
    Buffer.from(JSON.stringify(order)),
    {
      persistent: true,  // survives broker restart
      messageId, // ensures idempotency
      contentType: "application/json",
    }
  );

  log(`🐇 [publishOrderShippedEvent] Published,  Exchange -> ${exchange}, Key -> ${routingKey}`);
  log("📤 MessageID: 📨", messageId);
}