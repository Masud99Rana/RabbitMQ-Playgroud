import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import userRoutes from "./routes/userRoutes";

dotenv.config();
const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use("/users", userRoutes);

const PORT = process.env.PORT || 3003;
app.listen(PORT, () => console.log(`User service running on port ${PORT}`));
