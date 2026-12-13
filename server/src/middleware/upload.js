import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import ApiError from "../utils/ApiError.js";

const types = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

const storage = multer.diskStorage({
    destination(req, file, callback) {
        const folder = path.join("src", "uploads", String(req.user.department._id));
        fs.mkdir(folder, { recursive: true }, error => callback(error, folder));
    },
    filename(req, file, callback) {
        callback(null, randomUUID() + path.extname(file.originalname).toLowerCase());
    }
});

export default multer({
    storage,
    fileFilter(req, file, callback) {
        const extension = path.extname(file.originalname).toLowerCase();
        if (types[extension] !== file.mimetype) {
            return callback(new ApiError(415, "Only PDF and DOCX files are supported"));
        }
        callback(null, true);
    },
    limits: { fileSize: 20 * 1024 * 1024 }
});
