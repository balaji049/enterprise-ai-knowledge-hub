import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/mongodb.js";

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");
await connectDB();
const port = process.env.PORT || 5000;
app.listen(port, () => console.log("Server running on port " + port));
