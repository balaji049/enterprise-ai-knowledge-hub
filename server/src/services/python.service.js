import axios from "axios";
import fs from "node:fs";
import FormData from "form-data";
import { AI_SERVICE } from "../config/ai.js";
import ApiError from "../utils/ApiError.js";

async function post(path, payload, options) {
    try {
        const { data } = await axios.post(AI_SERVICE.BASE_URL + path, payload, options);
        return data;
    } catch (error) {
        if (["ECONNABORTED", "ETIMEDOUT"].includes(error.code)) {
            throw new ApiError(504, "AI service timed out");
        }
        if (path === "/documents/index" && error.response?.status === 422) {
            throw new ApiError(422, "Upload a readable PDF or DOCX with text");
        }
        throw new ApiError(502, "AI service unavailable");
    }
}

export async function indexDocument({ document_id, document_name, department, file_path }) {
    const form = new FormData();
    form.append("document_id", document_id);
    form.append("document_name", document_name);
    form.append("department", department);
    form.append("file", fs.createReadStream(file_path));
    const data = await post("/documents/index", form, {
        headers: form.getHeaders(), timeout: 120000
    });
    if (data?.status !== "Indexed" || !Number.isInteger(data.chunks) || data.chunks < 1) {
        throw new ApiError(502, "Document indexing failed");
    }
    return data;
}

export async function askAI(conversationId, question, department) {
    const result = await post("/chat", { conversationId, question, department }, { timeout: 60000 });
    const ai = result?.data;
    if (typeof ai?.answer !== "string" || !ai.answer.trim() ||
        (ai.sources != null && !Array.isArray(ai.sources))) {
        throw new ApiError(502, "Invalid AI response");
    }
    return ai;
}

export async function removeDocument(id, department) {
    try {
        const result = await axios.delete(AI_SERVICE.BASE_URL + "/documents/" + id, {
            params: { department }, timeout: 15000
        });
        if (!result.data?.success) throw new Error("Unconfirmed deletion");
    } catch {
        throw new ApiError(502, "Document index unavailable. Retry the deletion later.");
    }
}
