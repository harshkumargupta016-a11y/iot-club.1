# Architecture

```mermaid
flowchart LR
  Web["React 19 SPA (apps/web)"] -->|"HTTPS + Bearer JWT + HttpOnly Cookie"| Api["Express 4 API (apps/api)"]
  Api -->|"Mongoose 9 (Transactions)"| Mongo[("MongoDB Replica Set")]
  Api -->|"Images"| Cloudinary["Cloudinary"]
  Api -->|"Email"| Brevo["Brevo REST API"]
  Shared["@iot-club/shared (Zod 4 + DTOs)"] -.-> Web
  Shared -.-> Api
```

- **`packages/shared`**: Single source of truth for `.strict()` Zod schemas, enums, DTOs, and `Asia/Kolkata` date helpers.
- **`apps/api`**: Thin routes (`src/routes/`) → services with RBAC, transactions, and audit logs (`src/services/`) → Mongoose models (`src/db/models/`).
- **`apps/web`**: Domain modules under `src/features/` and shared UI under `src/components/`.
