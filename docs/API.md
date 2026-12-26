# API (`/api/v1`)

Route definitions live in `apps/api/src/routes/`; request/response schemas and DTOs live in `packages/shared/src/`.

- **Success:** `{ "success": true, "data": ..., "meta": { "requestId": "...", "pagination"?: { "nextCursor": "...", "hasMore": boolean } } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...], "requestId": "..." } }`
- **Health:** `GET /api/v1/health` (`200` when MongoDB connected, `503` otherwise)
