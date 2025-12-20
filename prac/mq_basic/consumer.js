const amqp = require("amqplib");

async function consume() {
  const connection = await amqp.connect("amqp://admin:admin@localhost:5672");
  const channel = await connection.createChannel();

  const queue = "hello";
  await channel.assertQueue(queue);

  console.log("Waiting for messages...");

  channel.consume(queue, (msg) => {
    console.log("Received:", msg.content.toString());
    channel.ack(msg);
  });
}

consume();
