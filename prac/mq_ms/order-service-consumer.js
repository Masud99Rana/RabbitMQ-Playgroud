/**
 * Order Service
 * Consumes user-related events like address changes for processing orders
 */

const amqp = require("amqplib");

async function consumeUserEvents() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const userExchange = "user.domain.events";
  await ch.assertExchange(userExchange, "topic", { durable: true });

  const q = await ch.assertQueue("order-service.user.queue", { durable: true });

  // Only bind relevant events
  await ch.bindQueue(q.queue, userExchange, "user.address.*");
  await ch.bindQueue(q.queue, userExchange, "user.email.verified");

  console.log("Order Service listening to user events...");

  ch.consume(q.queue, (msg) => {
    const eventType = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());

    console.log(`Order Service received ${eventType}:`, payload);
    // Update order info based on user event

    ch.ack(msg);
  });
}

consumeUserEvents();

