import "dotenv/config";
import mongoose from "mongoose";
import { seedDepartments } from "./departments.seed.js";
import { seedUsers } from "./users.seed.js";

const password = process.env.DEMO_PASSWORD;
if (!password || password.trim().length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error("Set a local DEMO_PASSWORD of at least 12 characters and at most 72 bytes");
}
if (process.env.NODE_ENV === "production") throw new Error("Demo seeding is disabled in production");

try {
    await mongoose.connect(process.env.MONGODB_URI);
    await seedUsers(await seedDepartments(), password);
} finally {
    await mongoose.disconnect();
}
