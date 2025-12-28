import 'dotenv/config';
import express from "express";
import mongoose from "mongoose";
import { setupStockEventQueues } from "./rabbit/setup.js";
import { consumeStockEvents } from "./consumers/stock.consumer.js";
import { log } from './utils/logger.js';


const app = express();
app.use(express.json());

const PORT = process.env.PORT || 4002;

async function start() {
  await mongoose.connect(process.env.MONGO_URL);

  await setupStockEventQueues();
  await consumeStockEvents();

  // just for naming ideas
  // await setupStockQueues();
  // await startStockConsumer();
  // consumeStockOrders();

  // Just a health check
  app.get("/", (req, res) => res.json({ status: "Stock service running" }));

  app.listen(PORT, () => log(`🚀 Stock service listening on port ${PORT}`));
}

start();
