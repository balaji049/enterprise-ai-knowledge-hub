import asyncHandler from "../middleware/asyncHandler.js";
import events from "../analytics/analytics.events.js";
import { ANALYTICS_EVENT_TYPES as types } from "../analytics/analytics.constants.js";
import * as service from "../services/document.service.js";
import ApiError from "../utils/ApiError.js";
import { successResponse } from "../utils/apiResponse.js";

function describe(document) {
    const data = document.toObject();
    delete data.filePath;
    return data;
}

function record(user, type, resourceId) {
    return events.log({
        employee: user._id, department: user.department._id, type,
        resourceId, resourceType: "Document"
    });
}

export const getDocuments = asyncHandler(async (req, res) => {
    const documents = await service.getDocuments(req.user.department._id);
    successResponse(res, "Documents fetched successfully", documents.map(describe));
});

export const uploadDocument = asyncHandler(async (req, res) => {
    const { file, user } = req;
    if (!file) throw new ApiError(400, "Choose a PDF or DOCX file");
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const document = await service.uploadAndIndexDocument({
        name: name || file.originalname, originalName: file.originalname,
        department: user.department._id, uploadedBy: user._id,
        fileName: file.filename, filePath: file.path, mimeType: file.mimetype, fileSize: file.size
    }, user);
    await record(user, types.DOCUMENT_UPLOAD, document._id);
    successResponse(res, "Document indexed successfully", describe(document), 201);
});

export const getDocument = asyncHandler(async (req, res) => {
    const document = await service.getDocument(req.params.id, req.user.department._id);
    successResponse(res, "Document fetched successfully", describe(document));
});

export const downloadDocument = asyncHandler(async (req, res) => {
    const document = await service.getDocument(req.params.id, req.user.department._id);
    if (req.query.preview !== "true") await record(req.user, types.DOCUMENT_DOWNLOAD, document._id);
    res.download(document.filePath, document.originalName);
});

export const deleteDocument = asyncHandler(async (req, res) => {
    await service.deleteDocument(req.params.id, req.user);
    await record(req.user, types.DOCUMENT_DELETE, req.params.id);
    successResponse(res, "Document deleted successfully");
});

export const getDocumentStats = asyncHandler(async (req, res) => {
    const stats = await service.getDocumentStats(req.user.department._id);
    successResponse(res, "Document statistics fetched", stats);
});
