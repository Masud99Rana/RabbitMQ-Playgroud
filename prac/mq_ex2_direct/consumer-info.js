const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "direct_logs";
  await ch.assertExchange(exchange, "direct", { durable: false });

  const q = await ch.assertQueue("", { exclusive: true });
  await ch.bindQueue(q.queue, exchange, "info");

  console.log("Waiting for info...");
  ch.consume(q.queue, msg => {
    console.log("INFO ->", msg.content.toString());
  }, { noAck: true });
}
run();
