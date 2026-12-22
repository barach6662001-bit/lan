# LAN / ЛАН Enterprise Agro-OS v2.0

Production Multi-Tenant Agro-ERP SaaS (Next.js 14 + TypeScript + Supabase PostgreSQL/PostGIS + Leaflet GIS).

## Deployment Steps
1. In Supabase **SQL Editor**, run the entire `supabase/schema.sql` (100% idempotent — safe on fresh or existing DB).
2. Upload all files & folders from this repository to GitHub (preserve `src/`, `public/`, `supabase/`).
3. In Vercel Project Settings -> **Environment Variables**, configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `LAN_INTEGRATION_SECRET`
4. Deploy. Sign up at `/login`, create your enterprise, and optionally click **Load Starter Farm Data** to explore all modules immediately.
