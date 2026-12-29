# Page & Pause

> Find books for the questions you care about. A calm, multilingual reading companion that helps you choose independently, read consistently, and remember what stays with you.

**Live demo:** [https://page-pause.vercel.app](https://page-pause.vercel.app)  
**Demo video (1:48, Bulbul narration):** [Watch `demo/page-pause-demo.mp4`](https://github.com/JOTHIRNADHREDDY/Page-Pause/blob/main/demo/page-pause-demo.mp4) ([direct MP4](https://raw.githubusercontent.com/JOTHIRNADHREDDY/Page-Pause/main/demo/page-pause-demo.mp4))  
**Evaluation & transparency report:** [`EVALUATION.md`](EVALUATION.md)  
**Hackathon:** Sarvam Year-End Hackathon · *Read More Books (Resolution 01)*

Page & Pause starts with what *you* are curious about instead of bestseller lists—letting you speak or type in English or 10 Indian languages, watch your Reading DNA evolve with real quotes, disagree with AI recommendations, audition books honestly before committing, and turn what you read into lasting insight.

---

## Core Journey

1. **Adaptive Discovery (`/discover`)** — Talk or type in your language (`Saaras` → `Sarvam 105B` → `Bulbul`). Each turn updates your preferences with a strict language lock and JSON validation.
2. **Evidence-Backed Reading DNA (`/portrait`)** — See the exact quotes behind your reading profile, toggle statements (`confirmed` / `uncertain` / `rejected`), edit manually, and inspect revision history.
3. **Explainable Picks & AI Disagreement (`/explore`)** — Dual-source verified search (`Google Books` + `Open Library` + curated fallback) with **Primary pick**, **Alternative**, and **Outside your usual** roles, why other books were not prioritized, and an inline 2-step **“Not for me”** loop that updates your DNA and re-ranks live.
4. **Book Audition & Library (`/books/:id`, `/audition/:id`, `/library`)** — Compare books side-by-side by length, difficulty, style, and authorized preview links (no fabricated excerpts), with Mayura translation and Bulbul read-aloud.
5. **Adaptive Reading Roadmap (`/journey`)** — Track reading sessions with a live timer and recalculate your schedule after missed days (**Extend date** vs. **Slightly increase pace**).
6. **Reflection Studio, Active Recall & Knowledge-to-Action (`/reflect`, `/garden`)** — Upload PDF/photo notes with Document AI, run evidence-based active recall (flags misunderstandings and missing source content), filter your Knowledge Journal, save insights back to Reading DNA, schedule spaced repetition (`1 → 3 → 7 → 14d`), and accept/modify/dismiss practical actions.
7. **Talk to Pause & Cowork Research (`/companion`, `/research`, `/cowork`)** — Dedicated multilingual voice coach plus a live streaming Sarvam Cowork agent (`page-pause-reading-researcher v1`).

---

## Architecture Overview

```mermaid
flowchart TD
    User["Reader (Desktop / Mobile)"] --> App["React 19 + TypeScript SPA\n(Vite + Tailwind + Wouter)"]
    App <--> Store["localStorage\n(+ optional Supabase sync)"]
    App --> API["Vercel Serverless API\n(12 functions, Hobby limit)"]

    subgraph Voice["Multilingual Voice Loop"]
        STT["Saaras v4 / Dictate v1\n(Speech → Text)"]
        TR["Mayura / Sarvam Translate\n(11 Languages + LID)"]
        TTS["Bulbul v3\n(Natural Speech)"]
    end

    subgraph Core["Personalization & Recall"]
        Disc["Adaptive Discovery\n& Disagreement Loop"]
        DNA["Evidence-Backed\nReading DNA"]
        Books["Google Books + Open Library\n+ Barrier-Aware Ranking"]
        Recall["Reflection Studio\n(Doc AI + Active Recall + Actions)"]
        Plan["Adaptive Reading Roadmap\n(Miss-Day Recalculation)"]
    end

    subgraph Agents["AI Engines"]
        LLM["Sarvam 105B"]
        TF["Token Factory\n(glm5.3-flash)"]
        Prism["Sarvam Prism\n(Decisions API)"]
        Cowork["Sarvam Cowork\n(Managed Agent SSE)"]
    end

    API --> STT & TR & TTS & Prism & LLM & TF & Cowork
    API --> Books
    Disc --> DNA --> Books --> Plan --> Recall
    Recall -->|"Extracted insight"| DNA
    Recall -->|"Knowledge to Action"| Plan
```

---

## Sarvam AI Integrations (Verified Live vs. Optional)

| Product | Model / Endpoint | Status | How Page & Pause Uses It |
| --- | --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b` | **Live** | Adaptive discovery, Reading DNA, disagreement loop, companion chat, evidence-based recall |
| **Token Factory** | `glm5.3-flash`, `gemma4`, `qwen38-27b` | **Live** | Active Recall quizzes & book search query generation |
| **Sarvam Prism** | `sarvam-prism` | **Live** | Instant shelf match, tone score & gentle-start signal with probabilities |
| **Saaras** | `saaras:v4` | **Live** | Multilingual speech → text across Discovery, Audition & Talk to Pause |
| **Bulbul** | `bulbul:v3` | **Live (11/11 langs)** | Natural voice replies & translated book overview read-aloud |
| **Dictate** | `dictate-v1` | **Live** | Book-aware voice dictation grounded with titles & authors |
| **Mayura / Sarvam Translate** | `mayura:v1`, `sarvam-translate:v1` | **Live** | Translation, transliteration & language detection |
| **Document AI** | `doc-ai-v1` | **Live** | Parse PDF/photo reading notes into Reflection Studio |
| **Cowork (Managed Agent)** | `page-pause-reading-researcher v1` (`chat.sarvamclaw.sarvam.ai`) | **Live (SSE)** | Autonomous reading research, roadmaps & reports at `/cowork` and `/research` |
| **Cowork Webhook** | `/api/sarvam/cowork-webhook` | **Implemented (secret optional)** | HMAC-SHA256 receiver (`Sarvam-Signature` + `Sarvam-Timestamp`) |
| **Content Studio** | `/voices/create`, `/voices/clone` | **Partial (endpoint live)** | Optional consented custom voice cloning on `/you` (needs 10–15s mic sample) |
| **Voice Agents (Samvaad)** | `VITE_SARVAM_AGENT_ID` | **Optional / Planned** | Dashboard widget activates once an agent embed ID is configured |

### Verified Bulbul v3 Languages (Live Test)

All **11 languages** returned `HTTP 200` with playable audio against `https://page-pause.vercel.app`:

| Language | Code | Status | Latency | Language | Code | Status | Latency |
| --- | --- | :---: | ---: | --- | --- | :---: | ---: |
| English | `en-IN` | `200` | 1957 ms | Bengali | `bn-IN` | `200` | 1158 ms |
| Hindi | `hi-IN` | `200` | 1119 ms | Marathi | `mr-IN` | `200` | 924 ms |
| Telugu | `te-IN` | `200` | 931 ms | Gujarati | `gu-IN` | `200` | 1134 ms |
| Tamil | `ta-IN` | `200` | 761 ms | Punjabi | `pa-IN` | `200` | 907 ms |
| Kannada | `kn-IN` | `200` | 868 ms | Odia | `od-IN` | `200` | 861 ms |
| Malayalam | `ml-IN` | `200` | 879 ms | | | | |

---

## Known Limitations & Transparency

- **Synthetic vs. real-user evaluation:** 10 synthetic reader personas were evaluated live in [`EVALUATION.md`](EVALUATION.md); a real-user reading satisfaction study is planned next.
- **Database persistence:** Browser `localStorage` works out of the box with no login. Optional **Supabase** cloud sync (`supabase/migrations/0001_page_pause_schema.sql`) activates when `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured in Vercel.
- **External API previews:** Book Audition links only to authorized Google Books / Open Library previews; no full copyrighted book text is scraped or fabricated.
- **Academic reference filtering:** Expanded on Day 5 (`companion to`, `dictionary`, `annotated guide`, `routledge`) so casual and beginner readers aren't served dense reference companions first.
- **Vercel Hobby limit:** Serverless handlers are grouped into `api/_*.ts` helpers routed via `vercel.json` to stay cleanly within the **12-function limit**.

---

## Run Locally

### 1. Install dependencies
```bash
pnpm install --frozen-lockfile
```

### 2. Configure environment variables
Copy `.env.example` to `.env`:
```bash
# Required for live AI, voice & Cowork
SARVAM_API_KEY=your_sarvam_api_key

# Optional — raises Google Books quota (Open Library + curated fallback work without it)
GOOGLE_BOOKS_API_KEY=your_google_books_api_key

# Optional — Sarvam Cowork managed agent & signed webhook
SARVAM_COWORK_AGENT_ID=your_cowork_agent_id
SARVAM_COWORK_WEBHOOK_SECRET=your_webhook_secret

# Optional — Supabase cloud sync (localStorage works without it)
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

# Optional — Samvaad Voice Agents embed widget
VITE_SARVAM_AGENT_ID=your_samvaad_agent_id
```

### 3. Start the app
```bash
pnpm dev:static
```
Open `http://localhost:3000`.

### Useful Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev:static` | Run the frontend locally |
| `pnpm build:static` | Build the static app into `dist/public` |
| `pnpm check` | TypeScript type check |
| `pnpm test` | Run Vitest tests |

---

## Project Structure

```text
Page-Pause/
├── api/                          # 12 Vercel serverless functions + shared handlers
│   ├── _sarvam.ts                # Shared Sarvam AI adapters
│   ├── _readingSchema.ts         # Reading DNA schema, barrier-aware ranking & fallback catalogue
│   ├── _discoveryHandler.ts      # Adaptive discovery + strict language lock
│   ├── _feedbackHandler.ts       # Inline disagreement → DNA proposal handler
│   ├── _researchHandler.ts       # Deep Research, Roadmap, Actions & Weekly Report
│   ├── _coworkHandler.ts         # Streaming SSE proxy to Sarvam Cowork agent
│   ├── books/discover.ts         # Google Books + Open Library + deduplication
│   └── sarvam/                   # health, voice-turn, portrait, recall, prism, translate, dictate, document, voices, speak, cowork-webhook
├── client/src/
│   ├── pages/Home.tsx            # Core Page & Pause screens
│   ├── components/readcompass/   # DiscoveryEvidencePanel, AdaptivePlanPanel, TalkToPause, ResearchWorkbench, CoworkAgentTab, CloudSyncCard, BookCover, SarvamVoicePanel
│   └── lib/                      # readcompass.ts, sarvam.ts, supabase.ts
├── cowork/reading-researcher/    # Deployed Sarvam Cowork agent spec (AGENT.md, agent.json)
├── supabase/migrations/          # Optional RLS-protected Postgres schema
├── demo/page-pause-demo.mp4      # 1:48 narrated demo video (Bulbul v3)
├── EVALUATION.md                 # 10-persona live eval & transparency matrix
└── vercel.json                   # Build, SPA & API rewrite config
```

## License

MIT — see [`LICENSE`](LICENSE).
