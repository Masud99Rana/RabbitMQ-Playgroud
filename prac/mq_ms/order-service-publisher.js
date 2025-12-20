/**
 * Order Service Publisher
 * Publishes order lifecycle events
 */

const amqp = require("amqplib");

async function publishOrderEvent(eventType, payload) {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "order.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  ch.publish(exchange, eventType, Buffer.from(JSON.stringify(payload)), { persistent: true });
  console.log(`Order Service Published ${eventType}:`, payload);

  await ch.close();
  await conn.close();
}

// Example usage
(async () => {
  await publishOrderEvent("order.placed", { orderId: 101, userId: 1 });
  await publishOrderEvent("order.delivered", { orderId: 101, userId: 1 });
  await publishOrderEvent("order.completed", { orderId: 101, userId: 1 });
})();
