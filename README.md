# Family Roots — Naik Family Tree

An interactive family tree that grows down from a realistic ground cross-section. The existing UI and family-tree features are retained; the app now runs locally with your own PostgreSQL database and local photo storage.

## Features
- Ground and soil artwork, root-shaped animated connectors, pan/zoom canvas
- Male/female colour-coded circles, photo or first-letter icons
- Crown (head of family), RIP (deceased), single-parent and adopted badges
- One head-of-family badge per immediate family unit; separate child branches can each have a head
- Family-head count displayed in the top bar
- Search, view mode, passcode-protected edit mode, add/edit/delete people, spouses and children

## Requirements
- Node.js 22.13+ (or Node 24+)
- PostgreSQL 14+

## Local setup

1. Create a PostgreSQL database, for example:

   ```sql
   CREATE DATABASE familytree;
   ```

2. Copy `.env.example` to `.env` and set your own PostgreSQL credentials and edit passcode:

   ```env
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/familytree
   EDIT_PASSCODE=your-family-passcode
   ```

3. Install dependencies and create/apply the database schema:

   ```bash
   npm install
   npm run db:push
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000.

The starter Naik family data is inserted automatically only when the `people` table is empty. Uploaded photos are stored locally under `uploads/photos/` and served from `/api/photo/...`; back up that folder with your database.

## Useful commands

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run typecheck` — TypeScript checks
- `npm test` — tests
- `npm run db:push` — create/update the PostgreSQL schema from the Drizzle models
- `npm run db:studio` — open Drizzle Studio
