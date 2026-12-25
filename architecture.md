# Page & Pause — Architecture & Design

## 1. Overview

**Page & Pause** is a responsive client-side single-page application (SPA) built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **Wouter**, **Framer Motion**, and **Lucide Icons**.

The MVP requires **no backend server or database**: all interactive state persists in browser `localStorage`, and future AI, book retrieval, and Sarvam speech integrations are isolated behind typed service contracts in [`client/src/lib/readcompass.ts`](client/src/lib/readcompass.ts).

- **Production URL:** [https://page-pause.vercel.app](https://page-pause.vercel.app)
- **Hackathon context:** Sarvam Year-End Hackathon · *Read More Books — Resolution 01*
- **Design intent:** Independent bookstore editorial aesthetic with botanical-journal calm—prioritizing curiosity over popularity and reflection over streaks.

---

## 2. System Architecture

```mermaid
flowchart LR
    User["Reader (Browser)"] --> SPA["Page & Pause SPA\n(React 19 + Wouter)"]
    SPA --> Views["Home.tsx Views\n(/, /discover, /portrait, /explore,\n/books/:id, /audition/:id,\n/library, /reflect, /you, /garden)"]
    Views --> State["DemoState\n(readcompass.ts)"]
    State <--> Storage["localStorage\n(readcompass-demo-v1)"]
    Views --> Mock["mockServices\n(Local delays + static catalog)"]
    Mock -. "Future swap via\nfutureServiceContracts" .-> FutureAPI["Planned Backend API\n(FastAPI + Sarvam STT/TTS + LLM)"]

    subgraph Hosting["Static Hosting (Vercel / optional GH Pages)"]
        CDN["dist/public\n(index.html, assets/, images/, api/platform/config.js)"]
    end

    CDN --> User
```

### Active MVP vs. Inherited Template Scaffolding

The repository was initialized from a full-stack template (`React / Express / tRPC / Drizzle`), so the repo contains both the active client MVP and optional server scaffolding:

| Layer | Location | Status in MVP |
| --- | --- | --- |
| **Client SPA** | `client/` | **Active** — deployed as static files from `dist/public` |
| **State & Mock Services** | `client/src/lib/readcompass.ts` | **Active** — 5 illustrative books, adaptive prompt logic, `localStorage` persistence |
| **Static Public Config** | `vite.config.ts` → `dist/public/api/platform/config.js` | **Active** — emits empty runtime config safely with no secrets |
| **Express / tRPC / Drizzle** | `server/`, `shared/`, `drizzle/` | **Inherited / Unused** — preserved for optional future full-stack work |

---

## 3. Application Routes & User Flow

Routing is handled by Wouter wrapped with `<WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>` in [`client/src/App.tsx`](client/src/App.tsx), allowing seamless operation on both root paths (`/`) and subpaths (`/Page-Pause/`).

```mermaid
flowchart TD
    Landing["/ (Landing Invitation)\nwhen !profileComplete"] --> Discover["/discover\n(Curiosity Questions)"]
    Discover --> Portrait["/portrait\n(Editable Reading Portrait)"]
    Portrait --> Explore["/explore\n(Personal Bookshop Shelves)"]
    Explore --> Detail["/books/:id\n(Book Details & Caveats)"]
    Detail --> Audition["/audition/:id\n(Book Audition & Reaction)"]
    Audition --> Library["/library\n(Saved Books)"]
    Explore --> Sanctuary["/ (Sanctuary Home)\nwhen profileComplete"]
    Library --> Reflect["/reflect\n(Reflection Studio)"]
    Sanctuary --> You["/you\n(Reading Journey)"]
    You --> Garden["/garden\n(Knowledge Garden)"]
```

| Route | Component View | Notes |
| --- | --- | --- |
| `/` | `Landing` or `SanctuaryHome` | Switches automatically once `state.profileComplete` is `true` |
| `/discover` | `Discovery` or `Explore` | One-question-at-a-time onboarding before profile completion; shows bookshop afterward |
| `/portrait` | `Portrait` | Editable interest tags and reading portrait note (falls back to `Discovery` if incomplete) |
| `/explore` | `Explore` | Shelves organized by personal questions rather than popularity |
| `/books/:id` | `BookDetail` | Resonance explanation, experience, complexity, form, and candid caveat |
| `/audition/:id` | `Audition` | Original descriptive orientation, text size & warm-page controls, reaction capture |
| `/library` | `Library` | Saved books and quick access to reading/reflection |
| `/reflect` | `ReflectionStudio` | Create, edit, and delete reflections stored locally |
| `/you` | `YouPage` | Reading sessions, daily gentle goal, reminder toggle, and reset options |
| `/garden` | `KnowledgeGarden` | Lightweight view of curiosity threads and saved reflections |
| `/404` | `NotFound` | Explicit 404 page; all other routes fall through to `Home` |

The canonical route list is mirrored in [`client/public/manus-routes.json`](client/public/manus-routes.json).

---

## 4. State Model & Persistence

All user progress is stored client-side under `STORAGE_KEY = "readcompass-demo-v1"` in [`client/src/lib/readcompass.ts`](client/src/lib/readcompass.ts):

```ts
type DemoState = {
  answers: { question: string; answer: string }[];
  profileComplete: boolean;
  interestTags: string[];
  portraitNote: string;
  savedBookIds: string[];
  currentBookId: string;
  readingProgress: number;
  dailyGoalMinutes: number;
  dailyMinutes: number;
  dayKey: string;            // Resets dailyMinutes automatically on a new calendar day (en-CA)
  sessions: ReadingSession[];
  reflections: Reflection[];
  feedback: Record<string, string>;
  remindersEnabled: boolean;
  warmMode: boolean;
};
```

- **Graceful degradation:** `loadDemoState()` merges persisted values with `createInitialState()` defaults and handles missing or corrupted storage safely; `saveDemoState()` catches storage errors so the UI remains usable in restricted browsing contexts.
- **Daily rhythm without pressure:** `dayKey` resets `dailyMinutes` to `0` each day without punitive streak penalties.
- **No fabricated content:** Book records are clearly labeled illustrative demo entries (`5` books), and Book Audition displays original descriptive text rather than copyrighted excerpts.

---

## 5. Future Service Contracts

`mockServices` currently provides brief local delays (`acknowledgeDiscoveryTurn`, `getBookShelf`) and reports `voiceAvailability: "not-connected"`. When a backend is connected (e.g., FastAPI + Sarvam STT/TTS + LLM), `futureServiceContracts` defines the intended integration boundary:

| Capability | Method | Planned Path |
| --- | --- | --- |
| Discovery turns | `POST` | `/api/discovery/turns` |
| Reading profile generation | `POST` | `/api/reading-profile` |
| Personalized book shelves | `GET` | `/api/books/collections` |
| Audition feedback | `POST` | `/api/auditions/feedback` |
| Library sync | `GET` | `/api/library` |
| Reading sessions | `POST` | `/api/reading-sessions` |
| Reflections CRUD | `POST` | `/api/reflections` |
| Speech-to-Text (Sarvam) | `POST` | `/api/speech/transcriptions` |
| Text-to-Speech (Sarvam) | `POST` | `/api/speech/synthesis` |
| Language model responses | `POST` | `/api/assistant/responses` |

No API keys or secrets are bundled into the frontend.

---

## 6. Design System

- **Aesthetic:** Independent bookstore editorial with subtle botanical-journal details.
- **Core principles:** Personal discovery before book lists; one calm decision at a time; editorial clarity over dashboard density; progress without pressure.
- **Color palette:**
  - Warm ivory `#F7F4ED` (primary reading surface)
  - Natural parchment `#E9E2D5` (subtle panels and rules)
  - Deep forest green `#233D32` (signature brand color)
  - Soft sage `#B9C8AD` (curiosity and botanical accents)
  - Muted amber `#C58B52` (warm pause marks and highlights)
  - Soft charcoal `#252525` (body ink)
- **Typography:** **Playfair Display** for editorial headings and **DM Sans** for UI/body text (loaded in [`client/index.html`](client/index.html)).
- **Accessibility & motion:** Semantic controls, keyboard focus states, warm reading mode, text scaling in Book Audition, and `prefers-reduced-motion` honored throughout Framer Motion transitions.

---

## 7. Build, Assets & Deployment

- **Vite base path:** [`vite.config.ts`](vite.config.ts) sets `base: process.env.VITE_BASE_PATH || "/"` so assets, `%BASE_URL%api/platform/config.js`, and Wouter routing work on both root domains (Vercel) and subpaths (GitHub Pages).
- **Editorial images:** [`client/src/pages/Home.tsx`](client/src/pages/Home.tsx) serves bundled images from `client/public/images/` (`reading-fallback.jpg`, `book-audition-fallback.jpg`) whenever `VITE_USE_LOCAL_IMAGES === "true"` or `import.meta.env.BASE_URL !== "/"`, preventing 404 requests to platform-only `/manus-storage/` paths.
- **Vercel (`vercel.json`):** Runs `VITE_USE_LOCAL_IMAGES=true pnpm build:static`, publishes `dist/public`, and rewrites non-asset paths (`/((?!assets/|images/|api/).*)`) to `/index.html` for client-side routing. Every push to `main` auto-deploys to [https://page-pause.vercel.app](https://page-pause.vercel.app).
- **GitHub Pages (optional):** [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds with `VITE_BASE_PATH=/Page-Pause/` and copies `index.html` to `404.html` for SPA deep-link support.
