# CreativeHub API

A production-grade **Creative Project and Asset Management API** inspired by Adobe Creative Cloud, built with **Node.js**, **Express**, and **Azure Cosmos DB**. Solves the engineering challenges of a collaborative design platform: project lifecycle management, role-based collaboration, asset version history, pixel-level comment annotations, and publish workflows — all backed by Cosmos DB's flexible document model that evolves schema-free as creative workflows grow.

## Problem Statement

Creative teams collaborate on projects through iterative design cycles: upload asset → get feedback → revise → repeat. Each iteration needs a traceable version history, and each piece of feedback needs to be pinned to a specific coordinate on the asset. Traditional relational schemas struggle here — embedded version arrays and coordinate comments fit naturally into document storage. Cosmos DB's partition-by-`projectId` design keeps all assets for a project in the same logical shard, ensuring low-latency fetches as project complexity grows.

## Features

- **Project Lifecycle** — `active → published`; projects carry version counter that increments on every update
- **Role-Based Collaboration** — Three roles: `owner` (full control), `editor` (create/edit assets), `viewer` (read-only)
- **Asset Upload & Versioning** — Every file update appends a new version entry in the embedded `versions[]` array; full history preserved
- **Pixel-Level Comments** — Comments carry optional `xPosition` and `yPosition` coordinates for design pin annotations
- **Comment Resolution** — Comments can be marked `isResolved = true` for clean review tracking
- **Publish Workflow** — Owner publishes project, sets `visibility: public` and `status: published` atomically
- **Collaborator Management** — Owner adds collaborators with role assignment; duplicate-collaborator check enforced
- **Asset Soft Delete** — Assets set `status: deleted`; project `assetCount` is a live counter in the project document

## Tech Stack

| Layer     | Technology                            |
|-----------|---------------------------------------|
| Runtime   | Node.js 18+                           |
| Framework | Express 4                             |
| Database  | Azure Cosmos DB (SQL API) — `@azure/cosmos` |
| Auth      | JWT                                   |
| Logging   | Winston                               |

## Getting Started

```bash
git clone https://github.com/Momahmoses/creativehub-api.git
cd creativehub-api
npm install
cp .env.example .env
# Add COSMOS_ENDPOINT and COSMOS_KEY from Azure Portal

npm run dev
```

Containers created automatically on startup. Server starts on `http://localhost:5011`.

## API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/auth/me` | Current user |

### Projects
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/projects` | My projects | Auth |
| POST | `/api/v1/projects` | Create project | Auth |
| GET | `/api/v1/projects/:id` | Get project | Public (if public) |
| PATCH | `/api/v1/projects/:id` | Update project | Auth (editor+) |
| POST | `/api/v1/projects/:id/collaborators` | Add collaborator | Auth (owner) |
| POST | `/api/v1/projects/:id/publish` | Publish project | Auth (owner) |
| GET | `/api/v1/projects/:id/assets` | List project assets | Public (if public) |

### Assets
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/assets` | Upload asset | Auth (editor+) |
| PATCH | `/api/v1/assets/:id` | Update/new version | Auth (editor+) |
| DELETE | `/api/v1/assets/:id` | Soft delete asset | Auth |
| GET | `/api/v1/assets/:id/comments` | Get annotations | Auth |
| POST | `/api/v1/assets/:id/comments` | Add pin comment | Auth |
| PATCH | `/api/v1/assets/:id/comments/:cid/resolve` | Resolve comment | Auth |

## Cosmos DB Container Design

```
Database: creativehub

users       → partition: /id
  → User profile with plan and storageUsedBytes

projects    → partition: /ownerId
  → Project doc with embedded collaborators[] array (userId, role, joinedAt)

assets      → partition: /projectId
  → Asset doc with embedded versions[] array for full history

comments    → partition: /assetId
  → Comment docs with xPosition/yPosition pin coordinates and isResolved flag

templates   → partition: /category
  → Public design templates
```

## Asset Version Flow

```
Upload asset (version: 1)
  → versions: [{ version: 1, fileUrl: '...', uploadedBy: '...', uploadedAt: '...' }]

Update asset file (new version)
  → versions: [..., { version: 2, fileUrl: '...', uploadedBy: '...', uploadedAt: '...' }]
  → asset.version = 2, asset.fileUrl = latest
```

## Project Publish Flow

```
create project (status: active, visibility: private)
  → collaborate, upload assets, iterate
  → POST /projects/:id/publish
  → (status: published, visibility: public)
```

## Architecture

```
src/
├── config/      # CosmosClient; createIfNotExists containers on startup
├── controllers/ # auth, project, asset
├── middleware/  # JWT auth (with optionalAuth for public projects), error handler
├── routes/      # auth, project, asset
└── utils/       # Winston logger, response helpers
database/
└── migrate.js   # Triggers container setup (delegates to cosmos.js connect())
```

## License

MIT — MOMAH MOSES .C.
