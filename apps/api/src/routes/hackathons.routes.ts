import { Router } from "express";
import {
  CONTENT_DELETER_ROLES,
  EVENT_HACKATHON_MANAGER_ROLES,
  MEMBER_PARTICIPATION_ROLES,
  createHackathonSchema,
  idParamSchema,
  transitionHackathonStatusSchema,
  updateHackathonSchema,
} from "@iot-club/shared";
import { badRequest } from "../lib/errors.js";
import {
  asyncHandler,
  extractRequestMeta,
  sendSuccess,
} from "../lib/response.js";
import { optionalAuth, requireAuth, requireRole } from "../middleware/auth.js";
import {
  getAuthContext,
  requireAuthContext,
} from "../middleware/request-id.js";
import { imageUploadMiddleware } from "../middleware/upload.js";
import { validateRequest } from "../middleware/validate.js";
import {
  createHackathon,
  deleteDraftHackathon,
  getHackathonDetail,
  getHackathonDetailBySlug,
  listHackathons,
  listMyHackathonTeams,
  removeHackathonBanner,
  removeHackathonPaymentQr,
  transitionHackathonStatus,
  updateHackathon,
  uploadHackathonBanner,
  uploadHackathonPaymentQr,
} from "../services/hackathon.service.js";
import { hackathonsTeamsRouter } from "./hackathons-teams.routes.js";

export const hackathonsRouter = Router();

hackathonsRouter.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const auth = getAuthContext(req);
    const items = await listHackathons(auth?.role);
    if (items.some((item) => !item.problemStatementsMeta?.isReleased)) {
      res.setHeader("Cache-Control", "no-store");
    }
    sendSuccess(res, 200, items);
  }),
);

hackathonsRouter.get(
  "/teams/me",
  requireAuth,
  requireRole(...MEMBER_PARTICIPATION_ROLES),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const teams = await listMyHackathonTeams(auth.userId, auth.role);
    sendSuccess(res, 200, teams);
  }),
);

hackathonsRouter.get(
  "/slug/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const slug = (req.params.slug ?? "").trim().toLowerCase();
    if (!slug) {
      throw badRequest("Invalid hackathon slug");
    }
    const auth = getAuthContext(req);
    const actor = auth ? { userId: auth.userId, role: auth.role } : undefined;
    const detail = await getHackathonDetailBySlug(actor, slug);
    if (!detail.hackathon.problemStatementsMeta?.isReleased) {
      res.setHeader("Cache-Control", "no-store");
    }
    sendSuccess(res, 200, detail);
  }),
);

hackathonsRouter.get(
  "/:id",
  optionalAuth,
  validateRequest({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const auth = getAuthContext(req);
    const actor = auth ? { userId: auth.userId, role: auth.role } : undefined;
    const detail = await getHackathonDetail(actor, params.id);
    if (!detail.hackathon.problemStatementsMeta?.isReleased) {
      res.setHeader("Cache-Control", "no-store");
    }
    sendSuccess(res, 200, detail);
  }),
);

hackathonsRouter.post(
  "/",
  requireAuth,
  requireRole(...EVENT_HACKATHON_MANAGER_ROLES),
  validateRequest({ body: createHackathonSchema }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as ReturnType<typeof createHackathonSchema.parse>;
    const created = await createHackathon(
      auth.userId,
      auth.role,
      body,
      extractRequestMeta(req),
    );
    sendSuccess(res, 201, created);
  }),
);

hackathonsRouter.patch(
  "/:id",
  requireAuth,
  requireRole(...EVENT_HACKATHON_MANAGER_ROLES),
  validateRequest({ params: idParamSchema, body: updateHackathonSchema }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const body = req.body as ReturnType<typeof updateHackathonSchema.parse>;
    const updated = await updateHackathon(
      auth.userId,
      auth.role,
      params.id,
      body,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, updated);
  }),
);

hackathonsRouter.delete(
  "/:id",
  requireAuth,
  requireRole(...CONTENT_DELETER_ROLES),
  validateRequest({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    await deleteDraftHackathon(
      auth.userId,
      auth.role,
      params.id,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, { deleted: true });
  }),
);

const transitionHackathonStatusMiddlewares = [
  requireAuth,
  requireRole("core", "admin"),
  validateRequest({
    params: idParamSchema,
    body: transitionHackathonStatusSchema,
  }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const body = req.body as ReturnType<
      typeof transitionHackathonStatusSchema.parse
    >;
    const updated = await transitionHackathonStatus(
      auth.userId,
      auth.role,
      params.id,
      body.status,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, updated);
  }),
] as const;

hackathonsRouter.post("/:id/status", ...transitionHackathonStatusMiddlewares);
hackathonsRouter.patch("/:id/status", ...transitionHackathonStatusMiddlewares);

hackathonsRouter.post(
  "/:id/banner",
  requireAuth,
  requireRole("core", "admin"),
  validateRequest({ params: idParamSchema }),
  imageUploadMiddleware.single("banner"),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    if (!req.file) {
      throw badRequest("Banner image file is required");
    }
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const alt =
      typeof req.body === "object" && req.body !== null && "alt" in req.body
        ? (req.body as { alt?: unknown }).alt
        : undefined;
    const updated = await uploadHackathonBanner(
      auth.userId,
      auth.role,
      params.id,
      req.file.buffer,
      extractRequestMeta(req),
      alt,
    );
    sendSuccess(res, 200, updated);
  }),
);

hackathonsRouter.delete(
  "/:id/banner",
  requireAuth,
  requireRole("core", "admin"),
  validateRequest({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const updated = await removeHackathonBanner(
      auth.userId,
      auth.role,
      params.id,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, updated);
  }),
);

hackathonsRouter.post(
  "/:id/payment-qr",
  requireAuth,
  requireRole("core", "admin"),
  validateRequest({ params: idParamSchema }),
  imageUploadMiddleware.single("qr"),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    if (!req.file) {
      throw badRequest("Payment QR image file is required");
    }
    const updated = await uploadHackathonPaymentQr(
      auth.userId,
      auth.role,
      params.id,
      req.file.buffer,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, updated);
  }),
);

hackathonsRouter.delete(
  "/:id/payment-qr",
  requireAuth,
  requireRole("core", "admin"),
  validateRequest({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const params = req.params as ReturnType<typeof idParamSchema.parse>;
    const updated = await removeHackathonPaymentQr(
      auth.userId,
      auth.role,
      params.id,
      extractRequestMeta(req),
    );
    sendSuccess(res, 200, updated);
  }),
);

hackathonsRouter.use("/", hackathonsTeamsRouter);
