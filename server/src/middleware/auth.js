import jwt from "jsonwebtoken";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "./asyncHandler.js";

export default asyncHandler(async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new ApiError(401, "Authentication required");
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        throw new ApiError(401, "Invalid or expired token");
    }
    const user = await User.findById(decoded.id).select("-password").populate("department");
    if (!user || !user.isActive || !user.department?.code) {
        throw new ApiError(401, "Account unavailable");
    }
    req.user = user;
    next();
});
