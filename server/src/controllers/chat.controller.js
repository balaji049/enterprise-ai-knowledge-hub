import asyncHandler from "../middleware/asyncHandler.js";
import { askAI as ask } from "../services/chat.service.js";
import { successResponse } from "../utils/apiResponse.js";

export const askAI = asyncHandler(async (req, res) => {
    const { conversationId, question } = req.body ?? {};
    const answer = await ask({ conversationId, question, user: req.user });
    successResponse(res, "Answer generated successfully", answer);
});
