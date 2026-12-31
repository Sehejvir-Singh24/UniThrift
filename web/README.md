# UniThrift & UniMatch v2 (Next.js + Supabase)

Clean, secure Next.js App Router rebuild of **UniThrift** (Campus Marketplace) and **UniMatch** (Campus Hackathon, Startup & Competition Teammate Finder — zero dating-app UI).

## Quick Go-Live Checklist

### 1. Run the Security & Builder SQL Migration in Supabase
Open your Supabase SQL Editor (`https://supabase.com/dashboard/project/bwhvbynmqubjwgonsywd/sql/new`) and run:
- `supabase/migrations/20261231000000_v2_security_and_builder_unimatch.sql`

This patches all 6 critical security vulnerabilities (RLS privilege escalation, public PII exposure, public `id_cards` bucket, unguarded admin RPC, client-side boost tampering) and creates the UniMatch v2 tables (`squads`, `squad_applications`, `collab_invites`, `collab_messages`, `product_messages`, `sponsored_opportunities`).

### 2. Redeploy Updated Payment Edge Functions (Optional until UPI boosts go live)
Updated files:
- `supabase/functions/create-fam-payment/index.ts` (honors accepted offers + adds ₹49 Featured Squad boost)
- `supabase/functions/_shared/fam-payments.ts` (fulfils `squad_feature` server-side)

### 3. Run Locally or Deploy to Vercel
```bash
cd web
npm install
npm run dev
```

To deploy on Vercel from `Sehejvir-Singh24/UniThrift`:
- Set **Root Directory** to `web`
- Add environment variables:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- In Supabase Auth → URL Configuration, add your Vercel production URL (and `http://localhost:3000/profile`) to **Redirect URLs**.
- Shut down or remove the legacy Render Express server (`server/server.js`) once v2 is live so the open email relay cannot be abused.
