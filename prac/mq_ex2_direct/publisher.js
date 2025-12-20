// 2️⃣ DIRECT Exchange — route by severity
// ⛔ Only queues with matching routing key receive.
// Routing keys example:
//     info
//     warning
//     error

const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "direct_logs";
  await ch.assertExchange(exchange, "direct", { durable: false });

  const severity = process.argv[2] || "info";
  const msg = `Message of ${severity}`;
  ch.publish(exchange, severity, Buffer.from(msg));
  console.log("Sent:", msg);

  await ch.close();
  await conn.close();
}
run();

// To run the publisher, use the command:
// node direct/publisher.js warning

// node consumer-info.js
// node consumer-warning.js
// node publisher.js info
// node publisher.js warning
