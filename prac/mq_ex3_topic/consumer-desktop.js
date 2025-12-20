const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "topic_logs";
  await ch.assertExchange(exchange, "topic", { durable: false });

  const q = await ch.assertQueue("", { exclusive: true });
  await ch.bindQueue(q.queue, exchange, "desktop.#");

  console.log("Waiting for mobile topics...");
  ch.consume(q.queue, msg => {
    console.log("MOBILE ->", msg.content.toString());
  }, { noAck: true });
}
run();
