# ClarityOS

> **GenAI-powered Web App for Breaking Bad Habits & Addiction**  
> Privacy-first Progressive Web App that helps users reduce or overcome harmful habits through intelligent nudges, personalized tracking, adaptive CBT coaching, and multimodal support mechanisms — powered by **Groq** (`llama-3.3-70b-versatile`).

---

## ✅ Test Coverage: 100%

```
Test Suites: 21 passed, 21 total
Tests:       238 passed, 238 total
Coverage:    Statements 100% | Branches 100% | Functions 100% | Lines 100%
```

Run tests yourself:

```bash
npm test                  # run all 238 tests
npm run test:coverage     # full coverage report (100% threshold enforced)
npm run test:ci           # CI mode: lcov + json + text-summary output
```

All pure modules (`lib/`, `store/`, `types/`, `app/api/`) are held to **100% coverage thresholds** enforced in `jest.config.js`. Components are covered with React Testing Library integration tests.

---

## Problem Statement Alignment

**Challenge: Breaking Bad Habits & Addiction**  
Build a GenAI-powered solution that helps users reduce or overcome harmful habits through intelligent nudges, personalized tracking, adaptive coaching, and support mechanisms.

| Requirement | Implementation |
|---|---|
| **Intelligent nudges** | High-risk hour detection → auto-triggers `GenerativeFriction` pause with Gemini-generated reflection prompts |
| **Personalized tracking** | Urge intensity logs with streak metrics, 7-day trend chart, daily AI nudge on the home dashboard |
| **Adaptive coaching** | 5-tier reduction model with `ContractGuardrails` — tier auto-updates based on Gemini contract audit |
| **Support mechanisms** | CBT micro-exercises via `UrgeDashboard`, cognitive distortion mapping via `ExcuseVectoring`, WebRTC 15s voice confessional |

---

## Stack

- **Next.js 14+** (App Router) · **TypeScript** (strict) · **Tailwind CSS**
- **Zustand** + **Supabase** (profiles + urge logs; LocalStorage fallback if unset)
- **Groq** chat (`llama-3.3-70b-versatile`) via secure serverless route (`/api/intervene`)
- **Jest 29** + **React Testing Library** · 238 tests · 100% coverage
- **PWA**: `manifest.json` + service worker (`public/sw.js`)

---

## Security

- `GROQ_API_KEY` is **server-only** (`process.env.GROQ_API_KEY`)
- Zero client-side Groq calls — all AI traffic proxies through `/api/intervene`
- Supabase: only the **anon** key is public; **RLS** ensures each user only reads/writes their own `profiles` + `urge_logs`
- Markdown fences are stripped before `JSON.parse` on model output
- API route validates + type-checks all incoming bodies before forwarding to Gemini
- Rate-limit and CSP headers on all API responses

---

## Setup

```bash
npm install
cp .env.example .env.local
```

### 1. Groq (AI coaching — replaces Gemini)

```env
GROQ_API_KEY=your_groq_key     # https://console.groq.com/keys
# GROQ_MODEL=llama-3.3-70b-versatile
```

```bash
export GROQ_API_KEY=<your-api-key-here>
```

Coaching uses Groq chat (`llama-3.3-70b-versatile` by default). No Prompt Guard.

### 2. Supabase (user data)

1. Create a project at [supabase.com](https://supabase.com)
2. **SQL Editor** → paste and run `supabase/schema.sql`
3. **Authentication → Providers** → enable **Email** (email + password)  
   Optional: turn off “Confirm email” under Auth settings while developing.
4. **Project Settings → API** → copy URL + `anon` key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

Without Supabase env vars, the app still runs and stores data in **LocalStorage** (useful for tests / quick demos). With Supabase set, data loads from the cloud; any existing LocalStorage profile is **migrated once** if the remote profile is empty.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm test` | Run all 238 unit + integration tests |
| `npm run test:coverage` | Coverage report (100% threshold) |
| `npm run test:ci` | CI-friendly coverage (lcov + json) |
| `npm run typecheck` | Strict TypeScript check (0 errors) |
| `npm run lint` | ESLint (Next.js rules) |

---

## AI Modes (GenAI Core)

ClarityOS uses Gemini 2.5 Flash with structured `responseSchema` for deterministic JSON output across 5 AI modes:

| Mode | Trigger | Gemini Output |
|---|---|---|
| `urge_analysis` | User logs an urge (text + optional voice) | `riskLevel`, `summary`, `cbtExercise` |
| `friction` | High-risk hour window detected | `headline`, `reflectionPrompt`, `delaySeconds`, `alternativeActions` |
| `excuse_vector` | User inputs a rationalization | `distortions`, `reframes`, `empathyMessage`, `riskScore` |
| `contract_audit` | Weekly goal review | `aligned`, `recommendedTier`, `weeklyTarget`, `guardrails` |
| `daily_nudge` | Home dashboard load | `greeting`, `motivationalMessage`, `todayFocus`, `affirmation` |

---

## Core Modules

| Path | Role |
|------|------|
| `types/habit.ts` | Domain interfaces + pure metrics computation |
| `store/habit-store.ts` | Zustand store with manual LocalStorage persistence |
| `lib/ai/schemas.ts` | Gemini `responseSchema` definitions + runtime validators |
| `lib/ai/gemini.ts` | Server-side Gemini 2.5 Flash client |
| `lib/ai/parse-json.ts` | Markdown-fence stripping + safe JSON parse |
| `app/api/intervene/route.ts` | Secure API gateway — sole Gemini endpoint |
| `components/urge-dashboard.tsx` | Multimodal urge check-in (slider + 15s WebRTC audio) |
| `components/generative-friction.tsx` | High-risk cognitive speedbumps with countdown timer |
| `components/excuse-vectoring.tsx` | CBT distortion mapping + compassionate reframes |
| `components/contract-guardrails.tsx` | 5-tier tiered reduction audit |
| `components/progress-chart.tsx` | 7-day urge intensity trend chart (SVG) |
| `components/home-dashboard.tsx` | Daily AI nudge + streak metrics + tool navigation |

---

## Deploy (Vercel)

1. Import the repo into Vercel
2. Set `GEMINI_API_KEY` in Project → Settings → Environment Variables
3. Deploy — the `/api/intervene` route runs as a serverless function

---

## Crisis Disclaimer

ClarityOS is a support tool, not emergency care. If you or someone else is in immediate danger, contact local emergency services or a crisis hotline. The AI will always surface crisis resources when risk level is `crisis`.
