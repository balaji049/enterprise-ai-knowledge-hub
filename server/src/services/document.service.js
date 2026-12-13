import { rm } from "node:fs/promises";
import Document from "../models/Document.js";
import ApiError from "../utils/ApiError.js";
import * as pythonService from "./python.service.js";
import { logActivity } from "./activityLogger.service.js";

export async function uploadAndIndexDocument(data, user) {
    const doc = await Document.create({ ...data, status: "Processing" });
    const event = {
        module: "Documents", action: "Upload", target: doc.name,
        performedBy: user._id, department: user.department._id
    };
    let result;
    try {
        result = await pythonService.indexDocument({
            document_id: String(doc._id), document_name: doc.originalName,
            department: user.department.code, file_path: doc.filePath
        });
    } catch (error) {
        doc.status = "Failed";
        await doc.save();
        await logActivity({ ...event, details: "Document indexing failed", status: "Failed" });
        throw error;
    }
    doc.status = "Indexed";
    doc.chunkCount = result.chunks;
    doc.processing = { textExtracted: true, chunked: true, embedded: true, indexed: true };
    doc.lastIndexedAt = new Date();
    await doc.save();
    await logActivity({ ...event, details: "Document indexed" });
    return doc;
}

export const getDocuments = department =>
    Document.find({ department }).populate("department").populate("uploadedBy", "fullName");

export async function getDocument(id, department) {
    const doc = await Document.findOne({ _id: id, department })
        .populate("department", "name").populate("uploadedBy", "fullName");
    if (!doc) throw new ApiError(404, "Document not found");
    return doc;
}

export async function deleteDocument(id, user) {
    const department = user.department._id;
    const doc = await getDocument(id, department);
    // Keep the metadata for retry if the index is unavailable.
    await pythonService.removeDocument(String(doc._id), user.department.code);
    await rm(doc.filePath, { force: true });
    await Document.deleteOne({ _id: id, department });
    await logActivity({
        module: "Documents", action: "Delete", target: doc.name,
        details: "Document deleted", performedBy: user._id, department
    });
}

export const getDocumentStats = async (departmentId) => {

    const documents = await Document.find({

        department: departmentId

    });

    const total = documents.length;

    const indexed = documents.filter(

        document => document.status === "Indexed"

    ).length;

    const processing = documents.filter(

        document => document.status === "Processing"

    ).length;

    const failed = documents.filter(

        document => document.status === "Failed"

    ).length;

    const storage = documents.reduce(

        (total, document) => total + (document.fileSize || 0),

        0

    );

    return {

        total,

        indexed,

        processing,

        failed,

        storage

    };

};
