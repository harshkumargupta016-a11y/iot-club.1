# Security

- **Auth & Sessions:** Argon2id passwords; HS256-pinned short-lived access JWT (memory only) + 14-day rotating refresh JWT in `HttpOnly`, `SameSite=Strict` cookie (`/api/v1/auth`). Refresh token reuse revokes the entire token family.
- **CSRF & CORS:** Cookie endpoints enforce `Origin`/`Referer` parity against `CORS_ORIGINS`. `app.set("trust proxy", 1)` assumes a single reverse proxy (Nginx) setting `X-Forwarded-For`.
- **RBAC:** `core` and `admin` are management-only roles (`403` on personal registration/participation/leaderboard). See `apps/api/src/routes/` and `apps/api/src/services/` for per-endpoint guards.
- **Uploads & Exports:** Raster uploads (JPEG/PNG/WebP) are magic-byte validated before Cloudinary upload; CSV exports quote fields and prefix formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`).
