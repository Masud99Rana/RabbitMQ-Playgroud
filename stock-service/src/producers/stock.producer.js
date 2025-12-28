import { connectRabbit } from "../rabbit/rabbit.js";
import { log } from "../utils/logger.js";

export async function publishStockEvent(type, event) {
  const ch = await connectRabbit();
  const exchange = process.env.STOCK_EXCHANGE || "stock.exchange";

  ch.publish(
    exchange,
    type, // routing key: stock.low, stock.updated
    Buffer.from(JSON.stringify(event)),
    { persistent: true, messageId: event.eventId }
  );

  log(`📤 Stock Event Published [${type}]:`, event.eventId);
}
