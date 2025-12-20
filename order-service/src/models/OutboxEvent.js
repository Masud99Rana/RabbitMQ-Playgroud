import mongoose from "mongoose";

/**
 * OutboxEvent: stores events before sending to RabbitMQ
 * Ensures reliability even if RabbitMQ is down.
 */
const OutboxSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true }, // UUID for dedupe
  eventType: { type: String, required: true },             // e.g., 'OrderCreated'
  payload: { type: Object, required: true },
  sent: { type: Boolean, default: false },
  retries: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

export const OutboxEvent = mongoose.model("OutboxEvent", OutboxSchema);
