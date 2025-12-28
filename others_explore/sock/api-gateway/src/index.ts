import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import gatewayRoutes from "./routes/gatewayRoutes";

dotenv.config();
const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use("/", gatewayRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API Gateway running on port ${PORT}`));
