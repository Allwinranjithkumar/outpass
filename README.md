# HostelLeave

A fast, mobile-first companion app for the PSG iTech hostel leave portal (Aveon Infotech CMS v7.1.9.0), built to make applying for leave and tracking approvals effortless on both phone and laptop.

> **Important Notice on Portal Automation:**
> Any automated interaction with the college hostel portal should be done **with the permission of the hostel office and/or IT team**, strictly for your own personal account, and with polite rate limits (minimum 5 minutes between status checks). Never store your portal password in code or git.

## Architecture

- **No database required:** Runs purely as a lightweight stateless backend proxy/adapter + local JSON preset store (`backend/data/presets.json`), keeping setup simple.
- **Adapter layer (`PortalClient`):** All portal-specific logic lives behind one interface (`login`, `listLeaves`, `applyLeave`, `getApprovalDetails`, `cancelLeave`).
- **Mock mode by default:** `MockPortalClient` provides realistic sample leaves, approval timelines, and instant apply/cancel so the entire app works without touching the real portal.

## Quick Start (Mock Mode)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template (optional; defaults to mock mode)
cp .env.example .env

# 3. Start backend + frontend together
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000/api/health

## Running Tests

```bash
npm test
```
