# KhataVoice AI

Voice-first inventory, billing, and digital *udhaar* (credit) ledger built for Indian local *kirana* stores and small merchants.

## What it does
KhataVoice AI gives a *kirana* merchant one place to run the shop's daily bookkeeping:

- **Inventory:** product list with stock levels, units, selling prices, and low-stock alerts.
- **Billing:** record a cash sale against one or more products and see the day's sales total.
- **Voice-driven entries:** speak in Hindi, Hinglish, or English using the browser Web Speech API (`en-IN` / `hi-IN`); the parsed action, such as a cash bill, credit entry, payment recovery, or stock-in, is previewed before it is applied. Deterministic local NLP keeps this working without an API key.
- **Udhaar tracking:** per-customer credit ledger with running balances, payment recoveries, and a WhatsApp reminder that includes the pending amount and a UPI payment request.

The dashboard also summarises cash vs. udhaar totals, top pending balances, and low-stock items. Everything runs locally in demo mode; Supabase can be added for persistent, multi-device data.

## Stack
- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons
- **Voice & NLP:** Browser Web Speech API (`en-IN` / `hi-IN`) + `/api/parse-voice` (OpenAI / Adaption AI compatible with deterministic Hinglish/Hindi/English NLP fallback)
- **Database & Auth:** Zero-config local demo mode (`localStorage`) + optional Supabase PostgreSQL with Row-Level Security (`supabase/schema.sql`)

## Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000` — Live Demo Mode loads immediately with pre-populated Indian *kirana* inventory and customer *udhaar* accounts.

## Production Build
```bash
npm run build
npm run start
```

## Optional Cloud Setup (Supabase + Adaption AI)
1. Copy `.env.example` to `.env.local`.
2. Run `supabase/schema.sql` inside your Supabase SQL Editor.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. (Optional) Add `ADAPTION_API_KEY` and `ADAPTION_BASE_URL` for LLM-powered voice parsing.

## Deploy to Vercel or Rack'Em
- **Vercel:** Push to GitHub and import the repository on Vercel (zero extra config).
- **Rack'Em / Docker:** Build using the included `Dockerfile`.
