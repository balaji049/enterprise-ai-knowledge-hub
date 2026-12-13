import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";
import { generateConversationTitle } from "../utils/conversationTitle.js";
import { requireConversation } from "./conversation.service.js";
import { askAI as queryAI } from "./python.service.js";
import { logActivity } from "./activityLogger.service.js";
import ApiError from "../utils/ApiError.js";

export async function askAI({ conversationId, question, user }) {
    const text = typeof question === "string" ? question.trim() : "";
    if (!text || text.length > 4000) throw new ApiError(400, "Enter a question of 1–4000 characters");
    const conversation = await requireConversation(conversationId, user);
    const ai = await queryAI(conversationId, text, user.department.code);
    const title = conversation.title === "New Chat"
        ? generateConversationTitle(text).slice(0, 80) || text.slice(0, 80)
        : conversation.title;

    // Keep provider failures out of history so a retry does not repeat the question.
    await Message.insertMany([
        { conversation: conversationId, role: "user", content: text },
        { conversation: conversationId, role: "assistant", content: ai.answer,
          responseTime: ai.response_time, sources: ai.sources || [] }
    ]);
    await Conversation.updateOne({ _id: conversationId }, { title, lastMessageAt: new Date() });
    await logActivity({
        module: "Chat", action: "Ask AI", target: conversationId,
        details: "AI response generated", performedBy: user._id, department: user.department._id
    });
    return { ...ai, conversationId, conversation_title: title };
}
