# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

CENTER.DI is a desktop application (.exe) for managing a Child Development Center (CDI). It runs as an Electron app on Windows and is also accessible from mobile phones on the same WiFi network via browser. Stack: **Electron + React (Vite) + Express + SQLite (node-sqlite3-wasm)**.

## Commands

### Development
```bash
npm run dev          # Start full app: Vite client + Electron (waits for Vite on :5173)
npm run dev:client   # Start only the Vite dev server (port 5173)
```

### Build & Production
```bash
npm run build:client  # Build React to client/dist/
npm run build         # Build React + generate .exe installer in dist-electron/
npm start             # Run in production mode (loads from client/dist)
```

### Database seed
```bash
node seed_db.js       # Seed initial data
node server/setup.js  # Run setup script (npm run setup)
```

The SQLite database lives at `datos/centerdi.db` in dev. In production it moves to Electron's `userData` path. Back up by copying the entire `datos/` folder.

## Architecture

### Process layout
```
Electron main (electron/main.js)
  └─ spawns Express server (server/index.js) on port 3000
  └─ opens BrowserWindow
       ├─ dev:  loads http://localhost:5173  (Vite HMR)
       └─ prod: loads client/dist/index.html (static)
```

Electron communicates with the renderer via `preload.js`, which exposes `window.electronAPI` with two methods: `getLocalIP()` and `getAppPath()`. All other communication goes through the Express API at `/api/*`.

### Server (Express)
- Entry: `server/index.js` — mounts all routes and static file serving
- DB wrapper: `server/database.js` — wraps `node-sqlite3-wasm` to expose a `better-sqlite3`-compatible API (`prepare().run/get/all`, `exec`, `pragma`). **All routes use this wrapper, not better-sqlite3 directly.**
- Auth middleware: `server/middleware/auth.js` — JWT Bearer token validation (`authMiddleware`) + role guard (`requireRole(...roles)`)
- File uploads: `server/middleware/upload.js` (multer) — serves at `/uploads/`
- Static files (photos, documents): served from `datos/` at `/archivos/`

### Client (React)
- Entry: `client/src/main.jsx` → `App.jsx`
- Auth state: `client/src/context/AuthContext.jsx` — provides `user`, `login`, `logout`, `refreshUser`, and the pre-configured `API` axios instance. JWT stored in `localStorage` as `cdi_token`.
- API calls: use `useApi()` hook (`client/src/hooks/useApi.js`) for stateful requests (loading/error/data), or the `api` object for one-shot calls. Both use the `API` axios instance from `AuthContext`, which auto-attaches the Bearer token.
- Routing: React Router v6, all routes nested under a `ProtectedRoute` wrapper inside `<Layout>`
- Styling: Tailwind CSS v3

### Role system
Roles enforced on both server (`requireRole`) and client (`ProtectedRoute`):
`superadmin` | `directora` | `patrocinio` | `tutor` | `cocinera` | `psicologa` | `nutricionista` | `doctora` | `laboratorista`

### Data storage
- DB: `datos/centerdi.db` (SQLite, WAL mode, foreign keys ON)
- Uploaded files: `server/uploads/`
- Photos/docs for beneficiaries: `datos/` (served at `/archivos/`)

## Key patterns

- **New API route**: create `server/routes/your-module.js`, require it in `server/index.js` as `app.use('/api/your-module', require('./routes/your-module'))`. Use `authMiddleware` and `requireRole` from `server/middleware/auth.js`.
- **New page**: add component under `client/src/pages/`, import it in `App.jsx`, add a `<Route>` — wrap with `<ProtectedRoute roles={[...]}>` if role-restricted.
- **Timezone**: all dates use `America/El_Salvador` (UTC-6, no DST).
- **Printing**: the app opens `about:blank` popup windows for print previews via `document.write`. Electron is configured to allow this in `main.js`.
- **Mobile access**: the Express server listens on `0.0.0.0:3000`, so devices on the same WiFi can reach it at the host machine's local IP.
