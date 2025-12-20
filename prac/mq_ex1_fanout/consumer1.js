const amqp = require("amqplib");

async function run() {
  const conn = await amqp.connect("amqp://admin:admin@localhost:5672");
  const ch = await conn.createChannel();

  const exchange = "logs";
  await ch.assertExchange(exchange, "fanout", { durable: false });

  const q = await ch.assertQueue("", { exclusive: true });
  await ch.bindQueue(q.queue, exchange, "");

  console.log("Consumer 1 listening...");
  ch.consume(q.queue, msg => {
    console.log("Consumer 1 got:", msg.content.toString());
  }, { noAck: true });
}
run();
