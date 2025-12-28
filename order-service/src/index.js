import 'dotenv/config';
import express from "express";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { Order } from "./models/Order.js";
import { log } from "./utils/logger.js";
import { publishOrderEvent, publishOrderEventTest } from "./producers/order.producer.js";
import { setupOrderEventQueues } from "./rabbit/setup.js";
import { OutboxEvent } from "./models/OutboxEvent.js";
import { consumeOrderEvents } from './consumers/order.consumer.js';


const app = express();
app.use(express.json());

const PORT = process.env.PORT || 4001;

async function start() {
  await mongoose.connect(process.env.MONGO_URL);

  await setupOrderEventQueues();
  await consumeOrderEvents();

  // just for naming ideas
  // await startOrderConsumer();
  // await setupQueues();
  // await consumeOrders();

  publishOrderEventTest().catch(console.error);


  // Publish order endpoint
  app.post("/order", async (req, res) => {
    const { orderId, items, amount } = req.body;
    if (!orderId) return res.status(400).json({ error: "orderId required" });

    try {
      // Save order in Mongo
      const order = await Order.create({ orderId, items, amount });

      // Create outbox event
      const event = await OutboxEvent.create({
        eventId: uuidv4(),
        eventType: "OrderCreated",
        payload: { orderId, items, amount }
      });

      await publishOrderEvent("order.created.v1",{ orderId, amount, items, fail: false });

      // await publishOrderEvent("order.created.v1", {
      //   orderId: "123",
      //   items: [{ productId: "P1", qty: 2 }],
      //   total: 500,
      // });


      res.json({ status: "Order saved and event queued", order, eventId: event.eventId });
    } catch (err) {
      log("Error creating order", err.message);
      res.status(500).json({ error: err.message });
    }
  });
  

  // Express endpoint to publish orders
  app.post("/order_old", async (req, res) => {
    const { orderId, amount, fail } = req.body;

    if (!orderId)
      return res.status(400).send({ error: "orderId missing" });

    await publishOrderEvent({ orderId, amount, fail });

    res.json({ status: "Order sent!", order: req.body });
  });


  // Just a health check
  app.get("/", (req, res) => res.json({ status: "Order service running" }));

  app.listen(PORT, () => {
    log(`🚀 Order service running at port ${process.env.PORT}`);
  });
}

start();