/**
 * Notification Service
 * Consumes all user and order events and sends notifications
 */

const amqp = require("amqplib");

async function consumeEvents() {

  // ❌  Created two queues for one microservice is not best practice
  // 👉 1 microservice = 1 queue

  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const userExchange = "user.domain.events";
  const orderExchange = "order.domain.events";

  await ch.assertExchange(userExchange, "topic", { durable: true });
  await ch.assertExchange(orderExchange, "topic", { durable: true });

  const qUser = await ch.assertQueue("notification-service.user.queue", { durable: true });
  const qOrder = await ch.assertQueue("notification-service.order.queue", { durable: true });

  // Bind to all user and order events
  await ch.bindQueue(qUser.queue, userExchange, "#");  // all user events
  await ch.bindQueue(qOrder.queue, orderExchange, "#"); // all order events

  console.log("Notification Service listening to all user and order events...");

  ch.consume(qUser.queue, (msg) => {
    const eventType = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());
    console.log(`Notification received [${eventType}]:`, payload);
    ch.ack(msg);
  });

  ch.consume(qOrder.queue, (msg) => {
    const eventType = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());
    console.log(`Notification received [${eventType}]:`, payload);
    ch.ack(msg);
  });
}

consumeEvents();



async function consumeEventsOneQueue() {
  // ❌  Created two queues for one microservice is not best practice
  // 👉 1 microservice = 1 queue

  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const userExchange = "user.domain.events";
  const orderExchange = "order.domain.events";

  await ch.assertExchange(userExchange, "topic", { durable: true });
  await ch.assertExchange(orderExchange, "topic", { durable: true });

  const q = await ch.assertQueue("notification-service.events", { durable: true });

  await ch.bindQueue(q.queue, userExchange, "#");   // all user events
  await ch.bindQueue(q.queue, orderExchange, "#");  // all order events


  console.log("Notification Service listening to all user and order events...");

  ch.consume(q.queue, (msg) => {
    const event = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());

    console.log(`[Notification] Received ${event}`, payload);
    ch.ack(msg);
  });
}







// ``````````````
async function consumeEventsExample() {
  const connection = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await connection.createChannel();

  const exchange = "events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  // Create a temporary exclusive queue
  const q = await ch.assertQueue("", { exclusive: true });

  const bindingKeys = [
    "user.*",            // all user events
    "order.delivered",   // specific order event
    "order.completed"
  ];

  // Bind all routing keys
  for (const key of bindingKeys) {
    await ch.bindQueue(q.queue, exchange, key);
    console.log(`✓ Bound queue -> ${key}`);
  }

  console.log(`🚀 Waiting for messages on queue: ${q.queue}`);

  await ch.consume(q.queue, (msg) => {
    if (!msg) return;

    const eventType = msg.fields.routingKey;
    const content = JSON.parse(msg.content.toString());

    console.log("\n📩 Event received:", eventType, content);

    switch (eventType) {
      case "user.created":
        console.log(`📌 Reward: Grant signup bonus to User ${content.userId}`);
        break;

      case "user.blocked":
        console.log(`🔒 Reward: Remove benefits (User ${content.userId})`);
        break;

      case "order.delivered":
        console.log(`📦 Notify User ${content.userId}: Order delivered`);
        break;

      case "order.completed":
        console.log(`🎉 Notify User ${content.userId}: Order completed`);
        break;

      default:
        console.log("ℹ️ Unhandled event:", eventType);
    }

    ch.ack(msg);
  });
}
// consumeEventsExample().catch(console.error);


async function startNotificationConsumer() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("notification.events", { durable: true });

  const keys = [
    "user.*",
    "order.delivered",
    "order.completed"
  ];

  for (const key of keys) {
    await ch.bindQueue(q.queue, exchange, key);
  }

  console.log("📢 Notification Service listening...");

  ch.consume(q.queue, msg => {
    const event = msg.fields.routingKey;
    const data = JSON.parse(msg.content.toString());

    if (event.startsWith("user.")) {
      console.log(`📩 Email to User ${data.userId} about: ${event}`);
    }

    if (event === "order.delivered") {
      console.log(`🚚 Notify delivery to user ${data.userId}`);
    }

    if (event === "order.completed") {
      console.log(`🏁 Notify completion to user ${data.userId}`);
    }

    ch.ack(msg);
  });
}


async function consumeUserEventsExampe2() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("notification-service-queue", { durable: true });

  // Listen to all user events
  await ch.bindQueue(q.queue, exchange, "user.*");

  console.log("Notification Service listening for user.* events...");

  ch.consume(q.queue, (msg) => {
    const user = JSON.parse(msg.content.toString());
    const eventType = msg.fields.routingKey;
    console.log(`Notification Service received ${eventType}:`, user);
    // e.g., send email/SMS
    ch.ack(msg);
  });
}


async function consumeUserCreated() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("order-service-queue", { durable: true });

  // Only care about new users
  await ch.bindQueue(q.queue, exchange, "user.created");

  console.log("Order Service listening for user.created events...");

  ch.consume(q.queue, (msg) => {
    const user = JSON.parse(msg.content.toString());
    console.log("Order Service received user.created:", user);
    // e.g., create default order profile
    ch.ack(msg);
  });
}

async function consumeUserEvents() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("order-service-queue", { durable: true });

  // Listen to all user events
  await ch.bindQueue(q.queue, exchange, "user.*");

  console.log("Order Service listening for user.* events...");

  ch.consume(q.queue, (msg) => {
    const user = JSON.parse(msg.content.toString());
    const eventType = msg.fields.routingKey;
    console.log(`Order Service received ${eventType}:`, user);
    ch.ack(msg);
  });
}



async function consumeUserSpecificEvents() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("reward-service.user.queue", { durable: true });

  // Only new users
  // await ch.bindQueue(q.queue, exchange, "user.created"); 
  
  // Bind multiple events
  const events = ["user.created", "user.blocked", "user.deleted"];
  for (const evt of events) {
    await ch.bindQueue(q.queue, exchange, evt);
  }

  console.log("Reward Service listening for user events...");

  ch.consume(q.queue, (msg) => {
    const user = JSON.parse(msg.content.toString());
    const eventType = msg.fields.routingKey;

    switch (eventType) {
      case "user.created":
        console.log(`Adding reward points to user ${user.id}`);
        break;
      case "user.blocked":
        console.log(`Suspending reward points for user ${user.id}`);
        break;
      case "user.deleted":
        console.log(`Removing all reward points for user ${user.id}`);
        break;
    }

    ch.ack(msg);
  });
}