const amqp = require("amqplib");

async function publish() {
  const connection = await amqp.connect("amqp://admin:admin@localhost:5672");
  const channel = await connection.createChannel();

  const queue = "hello";
  await channel.assertQueue(queue);

  const msg = "Hello RabbitMQ from Masud!";
  channel.sendToQueue(queue, Buffer.from(msg));

  console.log("Sent:", msg);
  await channel.close();
  await connection.close();
}

publish();


// In that example, no exchange is explicitly used.
// So RabbitMQ uses the default exchange automatically.

// 🟢 What is the default exchange?

// RabbitMQ has a built-in exchange with:
// Name: "" (empty string)
// Type: direct
// Routing rule: the routing key must equal the queue name

// So when you call:
// channel.sendToQueue(queue, Buffer.from(msg));

// It is equivalent to:
// channel.publish("", queue, Buffer.from(msg));

// Meaning:
// Use exchange ""
// Routing key = "hello"
// Routes directly into queue named "hello"

// 📌 Why does this matter?
// *** Because sendToQueue() works only if you want 1 queue.
// If you want routing, broadcasting, etc, you should use:

// fanout
// direct
// topic
// headers