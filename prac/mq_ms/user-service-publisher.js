/**
 * User Service Publisher
 * Publishes events like delivery address added/updated and email verified
 */

const amqp = require("amqplib");

async function publishUserEvent(eventType, payload) {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  ch.publish(exchange, eventType, Buffer.from(JSON.stringify(payload)), { persistent: true });
  console.log(`User Service Published ${eventType}:`, payload);

  await ch.close();
  await conn.close();
}

// Example usage
(async () => {
  await publishUserEvent("user.address.added", { userId: 1, address: "123 Main St" });
  await publishUserEvent("user.address.updated", { userId: 1, address: "456 Oak St" });
  await publishUserEvent("user.email.verified", { userId: 1, email: "masud@example.com" });
})();
