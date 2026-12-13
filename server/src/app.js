import express from "express";
import cors from "cors";
import morgan from "morgan";
import conversationRoutes from "./routes/conversation.routes.js";
import routes from "./routes/index.js";
import analyticsRoutes from "./analytics/analytics.routes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();
const allowedOrigins = ["http://localhost:3000", process.env.CLIENT_URL].filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === "development") app.use(morgan(":method :status :response-time ms"));

app.get("/", (req, res) => {
    res.json({ success: true, message: "Enterprise AI Knowledge Hub API" });
});
app.use("/api", routes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/conversations", conversationRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
