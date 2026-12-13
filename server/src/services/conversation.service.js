import { isObjectIdOrHexString } from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import ApiError from "../utils/ApiError.js";

const scope = user => ({ employee: user._id, department: user.department._id });

export const createConversation = (employee, department) =>
    Conversation.create({ employee, department, title: "New Chat" });

export const getConversations = user =>
    Conversation.find(scope(user)).sort({ lastMessageAt: -1, _id: -1 });

export async function requireConversation(id, user) {
    if (!isObjectIdOrHexString(id)) throw new ApiError(400, "Invalid conversation ID");
    const conversation = await Conversation.findOne({ _id: id, ...scope(user) });
    if (!conversation) throw new ApiError(404, "Conversation not found");
    return conversation;
}

export async function getMessages(id, user) {
    await requireConversation(id, user);
    return Message.find({ conversation: id }).sort({ createdAt: 1, _id: 1 });
}
