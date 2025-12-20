import express from "express";
import morgan from "morgan";
import axios from "axios";
import "dotenv/config";
import { v4 as uuidv4 } from "uuid";

const app = express();
app.use(express.json());
app.use(morgan("dev"));

const PORT = process.env.PORT || 3000;


const ORDER_URL = process.env.ORDER_URL;
const STOCK_URL = process.env.STOCK_URL;

// load routes
// routes(app, process.env);


app.get("/", async (req, res) => {
  try {
    
    res.json({success: true, message: "Api Gateway running!"});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/orders/create", async (req, res) => {
  try {
    const orderData = {
      
      orderId: uuidv4(),
      items: [{
        productId: uuidv4(),
        qty: 5
      }],
      amount: 580 
    };

    const response = await axios.post(`${ORDER_URL}/order`, orderData);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.get("/orders", async (req, res) => {
  try {
    const response = await axios.get(`${ORDER_URL}/`);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/stocks", async (req, res) => {
  try {
    const response = await axios.get(`${STOCK_URL}/`);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start API Gateway server
app.listen(PORT, () => console.log("🚀 API Gateway running on port", PORT));