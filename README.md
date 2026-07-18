# ClarityOS

Privacy-first Progressive Web App that helps users break harmful habits with intelligent nudges, multimodal urge tracking, generative friction, and CBT-informed coaching via **Gemini 2.5 Flash**.

## Stack

- **Next.js 14+** (App Router) · **TypeScript** (strict) · **Tailwind CSS**
- **Zustand** + LocalStorage (no remote DB for user logs)
- **Gemini 2.5 Flash** via secure serverless route (`/api/intervene`)
- **Jest** + **React Testing Library** (100% coverage thresholds)
- **PWA**: `manifest.json` + service worker (`public/sw.js`)

## Security

- `GEMINI_API_KEY` is **server-only** (`process.env.GEMINI_API_KEY`)
- Zero client-side Gemini calls — all AI traffic proxies through `/api/intervene`
- Markdown fences are stripped before `JSON.parse` on model output

## Setup

```bash
npm install
cp .env.example .env.local
# Add your key from https://aistudio.google.com/apikey
npm run dev
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm test` | Unit + integration tests |
| `npm run test:coverage` | Coverage report (100% threshold) |
| `npm run typecheck` | Strict TypeScript check |

## Core modules

| Path | Role |
|------|------|
| `types/habit.ts` | Domain interfaces + pure metrics |
| `store/habit-store.ts` | Zustand + LocalStorage |
| `lib/ai/schemas.ts` | Gemini `responseSchema` + validators |
| `lib/ai/gemini.ts` | Server-side Gemini client |
| `lib/ai/parse-json.ts` | Markdown-fence stripping |
| `app/api/intervene/route.ts` | Secure intervene endpoint |
| `components/urge-dashboard.tsx` | 15s WebRTC confessional + CBT |
| `components/generative-friction.tsx` | High-risk cognitive speedbumps |
| `components/excuse-vectoring.tsx` | Distortion mapping |
| `components/contract-guardrails.tsx` | Tiered reduction audit |

## Deploy (Vercel)

1. Import the repo into Vercel
2. Set `GEMINI_API_KEY` in Project → Settings → Environment Variables
3. Deploy

## Crisis disclaimer

ClarityOS is a support tool, not emergency care. If you or someone else is in immediate danger, contact local emergency services or a crisis hotline.
