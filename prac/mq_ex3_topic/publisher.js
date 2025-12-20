// 3️⃣ TOPIC Exchange — wildcard routing

// Supports:
    // * = one word
    // # = zero or more words

// Topics example:
    // mobile.android
    // mobile.ios
    // desktop.windows
    // desktop.mac
    // desktop.mac.games



const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "topic_logs";
  await ch.assertExchange(exchange, "topic", { durable: false });

  const key = process.argv[2] || "mobile.android";
  const msg = `Message for ${key}`;
  ch.publish(exchange, key, Buffer.from(msg));
  console.log("Sent:", msg);

  await ch.close();
  await conn.close();
}
run();
// To run the publisher, use the command:
// node topic/consumer-mobile.js
// node topic/consumer-desktop.js
// node topic/publisher.js mobile.ios
// node topic/publisher.js mobile.android
// node topic/publisher.js desktop.mac
// node topic/publisher.js desktop.mac.games

// Mobile consumers receive mobile messages.
// Desktop consumer receives all desktop variants.