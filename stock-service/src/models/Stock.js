import mongoose from "mongoose";

/**
 * Optional Stock model to simulate inventory updates
 */
const StockSchema = new mongoose.Schema({
  productId: { type: String, required: true, unique: true },
  quantity: { type: Number, default: 0 }
});

export const Stock = mongoose.model("Stock", StockSchema);
