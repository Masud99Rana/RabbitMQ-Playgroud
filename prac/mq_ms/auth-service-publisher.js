/**
 * Auth Service
 * Publishes user lifecycle events (created, blocked, deleted)
 */

const amqp = require("amqplib");

async function publishUserEvent(eventType, payload) {
  // Connect to RabbitMQ
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  // Use production-grade topic exchange for user events
  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  // Publish event with routing key
  ch.publish(exchange, eventType, Buffer.from(JSON.stringify(payload)), { persistent: true });
  console.log(`Auth Service Published ${eventType}:`, payload);

  // Close channel and connection
  await ch.close();
  await conn.close();
}

// Example usage
(async () => {
  await publishUserEvent("user.created", { id: 1, name: "Masud" });
  await publishUserEvent("user.blocked", { id: 1 });
  await publishUserEvent("user.deleted", { id: 1 });
})();
