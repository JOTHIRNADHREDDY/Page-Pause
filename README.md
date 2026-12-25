# Page & Pause

> Find books for the questions you care about. A calm place to read more and remember what stays with you.

**Live demo:** [https://page-pause.vercel.app](https://page-pause.vercel.app)  
**Repository:** [https://github.com/JOTHIRNADHREDDY/Page-Pause](https://github.com/JOTHIRNADHREDDY/Page-Pause)  
**Context:** Sarvam Year-End Hackathon · *Read More Books — Resolution 01*

Page & Pause is a curiosity-first reading companion designed to feel like a quiet independent bookstore and personal journal rather than a recommendation feed, bestseller list, or productivity tracker. You can start exploring immediately with **no account or sign-in required**.

---

## Features

- **Landing Invitation (`/`)** — Editorial introduction explaining the philosophy: start with the person, let the books follow, and pair gentle reading habits with reflection.
- **Curiosity Discovery (`/discover`)** — One calm question at a time with free-text input, optional prompts, skip/back/edit controls, and an adaptive follow-up question. Voice input UI is visibly marked as a future integration (no microphone recording is started).
- **Reading Portrait (`/portrait`)** — Editable sketch of your evolving interest tags and personal reading note, derived from your answers.
- **Personal Bookshop (`/explore`)** — Curated demo shelves grouped by questions and aspirations rather than popularity or ratings.
- **Book Details (`/books/:id`)** — Honest breakdown of why a book might resonate, reading experience, complexity, form, and a candid caveat/mismatch note.
- **Book Audition (`/audition/:id`)** — Calm reading-orientation view with adjustable text size, warm page toggle, and reflective reactions (`"I want to continue"`, `"It made me think"`, `"Not for me right now"`, etc.). Shows clearly labeled original descriptions rather than fabricated or unauthorized book excerpts.
- **Sanctuary Home & Library (`/`, `/library`)** — After completing discovery, `/` transitions to your reading sanctuary with saved books, current book progress, and a gentle daily reading goal.
- **Reflection Studio (`/reflect`)** — Private, browser-local space to write, edit, and delete reflections tied to what you are reading.
- **Reading Journey & Knowledge Garden (`/you`, `/garden`)** — Lightweight overview of your reading sessions, daily rhythm, interests, and saved reflections.

> **Honesty & MVP scope:** This MVP runs fully in the browser using illustrative sample books (`5` titles) and `localStorage` persistence. Live AI retrieval, ranking, and Sarvam speech APIs are **not connected yet** and are isolated behind typed interfaces in [`client/src/lib/readcompass.ts`](client/src/lib/readcompass.ts).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Wouter (routing), Framer Motion, Lucide Icons, Radix UI / shadcn-style primitives
- **Persistence (MVP):** Browser `localStorage` (`readcompass-demo-v1`)
- **Starter Template Scaffolding (optional / unused by MVP):** Express, tRPC, Drizzle ORM (`mysql2`), Vitest
- **Hosting:** Vercel static deployment (`dist/public`), with an optional GitHub Pages workflow

---

## Getting Started

### Prerequisites
- Node.js 22+
- `pnpm` `10.18.0` (matches `packageManager` in `package.json`)

### Install & Run Locally

```bash
pnpm install --frozen-lockfile

# Run the static frontend dev server (recommended for MVP)
pnpm dev:static
```

Open `http://localhost:3000` (or the port specified by `PORT`).

### Available Scripts

| Command | Description |
| --- | --- |
| `pnpm dev:static` | Start the Vite dev server for the client-side SPA |
| `pnpm build:static` | Build the static SPA into `dist/public` |
| `pnpm dev` | Start the full-stack Express + Vite template server |
| `pnpm build` | Build both `dist/public` and the Express server bundle (`dist/index.js`) |
| `pnpm start` | Serve the full-stack production build |
| `pnpm check` | Run TypeScript type checking (`tsc --noEmit`) |
| `pnpm test` | Run Vitest unit tests |
| `pnpm format` | Format files with Prettier |
| `pnpm db:migrate` / `pnpm db:push` | Run Drizzle migrations (inherited template; not required for MVP) |

### Environment Variables (Optional)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_BASE_PATH` | `/` | Base URL path for Vite and Wouter routing (e.g. `/Page-Pause/` for GitHub Pages) |
| `VITE_USE_LOCAL_IMAGES` | `false` | When `true` (or when `VITE_BASE_PATH !== "/"`), loads bundled images from `client/public/images/` instead of `/manus-storage/` paths |

---

## Deployment

### Vercel (Active Production)
Production is deployed automatically from `main` via [`vercel.json`](vercel.json):
- **Install command:** `pnpm install --frozen-lockfile`
- **Build command:** `VITE_USE_LOCAL_IMAGES=true pnpm build:static`
- **Output directory:** `dist/public`
- **Routing:** SPA rewrite sends non-asset routes (`/discover`, `/library`, `/books/:id`, etc.) to `/index.html`

Live URL: **[https://page-pause.vercel.app](https://page-pause.vercel.app)**

### GitHub Pages (Optional)
[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds with `VITE_BASE_PATH=/Page-Pause/` and adds a `404.html` SPA fallback. To activate it, enable **Settings → Pages → Source: GitHub Actions** in the GitHub repository.

---

## Project Structure

```text
Page-Pause/
├── client/
│   ├── index.html                  # Document metadata, fonts, %BASE_URL% config loader
│   ├── public/
│   │   ├── images/                 # Bundled fallback editorial photos
│   │   └── manus-routes.json       # Route manifest
│   └── src/
│       ├── App.tsx                 # Providers, theme, Wouter base router
│       ├── main.tsx                # React entrypoint & tRPC/Query providers
│       ├── index.css               # Design tokens, typography, responsive & reduced-motion styles
│       ├── pages/
│       │   ├── Home.tsx            # App shell & all Page & Pause views
│       │   └── NotFound.tsx        # 404 fallback view
│       ├── components/
│       │   ├── readcompass/BookCover.tsx
│       │   └── ui/                 # Accessible UI primitives
│       └── lib/
│           └── readcompass.ts      # Types, demo catalog, localStorage helpers, service contracts
├── server/                         # Inherited Express/tRPC template backend (unused by MVP)
├── shared/                         # Shared template types/constants
├── drizzle/                        # Inherited database schema/migrations (unused by MVP)
├── patches/                        # pnpm dependency patches (wouter)
├── architecture.md                 # System architecture, design system & future backend contracts
├── requirements.md                 # Product requirements & scope
├── vercel.json                     # Vercel static build & SPA rewrite configuration
└── vite.config.ts                  # Vite config with subpath & public config support
```

---

## Documentation

- [`architecture.md`](architecture.md) — Current deployed app architecture (React SPA + Vercel Sarvam serverless pipeline).
- [`docs/architecture.md`](docs/architecture.md) — ReadCompass AI full target system architecture (mind maps, FastAPI/Supabase blueprint, Sarvam integration map, DB schema, API contracts, and 5-day MVP roadmap).
- [`requirements.md`](requirements.md) — Product intent, user journeys, acceptance criteria, and constraints.

## License

See [`LICENSE`](LICENSE).
