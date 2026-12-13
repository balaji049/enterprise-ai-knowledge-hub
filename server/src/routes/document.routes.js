import { Router } from "express";
import auth from "../middleware/auth.js";
import { trackEvent } from "../analytics/analytics.middleware.js";
import { ANALYTICS_EVENT_TYPES } from "../analytics/analytics.constants.js";
import authorize from "../middleware/authorize.js";
import upload from "../middleware/upload.js";
import { ROLES } from "../constants/roles.js";
import * as controller from "../controllers/document.controller.js";

const router = Router();
const admin = authorize(ROLES.ADMIN, ROLES.SUPER_ADMIN);
router.use(auth);
router.get("/", trackEvent(ANALYTICS_EVENT_TYPES.SEARCH, req =>
    req.query.search ? { query: req.query.search } : null
), controller.getDocuments);
router.get("/stats", controller.getDocumentStats);
router.get("/:id", trackEvent(ANALYTICS_EVENT_TYPES.DOCUMENT_VIEW, req => ({
    resourceId: req.params.id, resourceType: "Document"
})), controller.getDocument);
router.get("/:id/download", controller.downloadDocument);
router.post("/", admin, upload.single("file"), controller.uploadDocument);
router.delete("/:id", admin, controller.deleteDocument);
export default router;
