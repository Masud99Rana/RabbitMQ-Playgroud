// 1️⃣ FANOUT Exchange — broadcast
// 📌 All consumers receive the message.

const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "logs";
  await ch.assertExchange(exchange, "fanout", { durable: false });

  const msg = "Broadcast message!";
  ch.publish(exchange, "", Buffer.from(msg));
  console.log("Sent:", msg);

  await ch.close();
  await conn.close();
}
run();

// 👉 Run:
// Terminal 1
// node fanout/consumer1.js

// Terminal 2
// node fanout/consumer2.js

// Terminal 3
// node fanout/publisher.js

// Both receive message. 🎉