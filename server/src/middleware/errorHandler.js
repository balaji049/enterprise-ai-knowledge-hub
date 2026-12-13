import ApiError from "../utils/ApiError.js";
import { errorResponse } from "../utils/apiResponse.js";

export default function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);
    if (err instanceof ApiError) return errorResponse(res, err.message, err.statusCode);
    if (err.code === "LIMIT_FILE_SIZE") return errorResponse(res, "File exceeds 20 MB", 413);
    if (err.type === "entity.too.large") return errorResponse(res, "Request too large", 413);
    if (err.code === 11000) return errorResponse(res, "Record already exists", 409);
    if (err.type === "entity.parse.failed" ||
        ["CastError", "ValidationError", "MulterError"].includes(err.name)) {
        return errorResponse(res, "Invalid request", 400);
    }
    return errorResponse(res, "Internal server error", 500);
}
