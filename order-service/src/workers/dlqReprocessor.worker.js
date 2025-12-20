import { connectRabbit } from "../rabbit/rabbit.js";
import "dotenv/config";
import { log } from "../utils/logger.js";

const DLQ_QUEUE = process.env.ORDER_DLQ;
const EXCHANGE = process.env.ORDER_EXCHANGE;


/**
 *  Reprocess messages from the Dead-Letter Queue (DLQ)
 *  that failed due to transient errors.
 */
export async function startDLQReprocessor() {
  const ch = await connectRabbit();

  setInterval(async () => {
    try {
      // Fetch messages from DLQ (non-destructive)
      const msg = await ch.get(DLQ_QUEUE, { noAck: false });
      if (!msg) return;

      const content = JSON.parse(msg.content.toString());

      // Example: only retry if transientError=true
      if (content.transientError) {
        ch.publish(EXCHANGE, "main", msg.content, { persistent: true });
        log("Reprocessed transient DLQ message", content.eventId);
      }

      // Ack message to remove from DLQ
      ch.ack(msg);

    } catch (err) {
      log("DLQ Reprocessor error:", err.message);
    }
  }, 30000); // every 30 seconds
}
