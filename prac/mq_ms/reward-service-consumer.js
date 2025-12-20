/**
 * Reward Service
 * Consumes selected user events to award points
 */

const amqp = require("amqplib");

async function consumeEvents() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "user.domain.events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const q = await ch.assertQueue("reward-service.user.queue", { durable: true });

   // Bind only the events we care about
  const events = [
    "user.created",
    "user.blocked",
    "user.deleted",
    "user.address.added",
    "user.address.updated",
    "user.email.verified"
  ];

  for (const evt of events) {
    await ch.bindQueue(q.queue, exchange, evt);
  }

  console.log("Reward Service listening to user events...");

  ch.consume(q.queue, (msg) => {
    const eventType = msg.fields.routingKey;
    const payload = JSON.parse(msg.content.toString());

    switch (eventType) {
      case "user.created":
        console.log(`Reward: Add points to user ${payload.id}`);
        break;
      case "user.blocked":
        console.log(`Reward: Suspend points for user ${payload.id}`);
        break;
      case "user.deleted":
        console.log(`Reward: Remove points for user ${payload.id}`);
        break;
      case "user.address.added":
        console.log(`Reward: Add points for new address for user ${payload.userId}`);
        break;
      case "user.address.updated":
        console.log(`Reward: Adjust points for updated address for user ${payload.userId}`);
        break;
      case "user.email.verified":
        console.log(`Reward: Bonus points for email verified for user ${payload.userId}`);
        break;
    }

    ch.ack(msg);
  });
}

consumeEvents();

