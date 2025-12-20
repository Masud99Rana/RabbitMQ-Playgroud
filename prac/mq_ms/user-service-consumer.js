/**
 * User Service
 * Consumes user lifecycle events and order events
 * Updates internal state and triggers other processes if needed
 */

const amqp = require("amqplib");

async function consumeEvents() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  // Exchanges
  const userExchange = "user.domain.events";
  const orderExchange = "order.domain.events";
  await ch.assertExchange(userExchange, "topic", { durable: true });
  await ch.assertExchange(orderExchange, "topic", { durable: true });

  // Create queue for this service
  // 1 microservice = 1 queue
  const q = await ch.assertQueue("user-service.user.queue", { durable: true });

  // Bind queues to exchanges with routing keys [ receive any event from both domains]
  await ch.bindQueue(q.queue, userExchange, "#");   // all user events
  await ch.bindQueue(q.queue, orderExchange, "#");  // all order events

  // If want more control:
  // await ch.bindQueue(q.queue, userExchange, "user.*");
  // await ch.bindQueue(q.queue, orderExchange, "order.*");
  // even precise:
  // await ch.bindQueue(q.queue, orderExchange, "order.completed");
  // await ch.bindQueue(q.queue, orderExchange, "order.delivered");


  console.log("User Service listening to all relevant events...");

  ch.consume(q.queue, (msg) => {
    const eventType = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());

    console.log(`User Service received ${eventType}:`, payload);
    // Here you could update DB or internal state

    ch.ack(msg);
  });
}

consumeEvents();
