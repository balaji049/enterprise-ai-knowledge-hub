import asyncHandler from "../middleware/asyncHandler.js";
import * as service from "../services/conversation.service.js";
import { successResponse } from "../utils/apiResponse.js";

export const createConversation = asyncHandler(async (req, res) => {
    const { _id, title, employee, department } =
        await service.createConversation(req.user._id, req.user.department._id);
    successResponse(res, "Conversation created", { _id, title, employee, department }, 201);
});

export const getConversations = asyncHandler(async (req, res) => {
    const conversations = await service.getConversations(req.user);
    successResponse(res, "Conversations fetched", conversations.map(
        ({ _id, title, lastMessageAt }) => ({ _id, title, lastMessageAt })
    ));
});

export const getMessages = asyncHandler(async (req, res) => {
    const messages = await service.getMessages(req.params.id, req.user);
    successResponse(res, "Messages fetched", messages.map(
        ({ _id, role, content, sources, responseTime, createdAt }) =>
            ({ _id, role, content, sources, responseTime, createdAt })
    ));
});
