# Page & Pause

> Find books for the questions you care about. A calm place to read more and remember what stays with you.

**Live demo:** [https://page-pause.vercel.app](https://page-pause.vercel.app)  
**Hackathon:** Sarvam Year-End Hackathon · *Read More Books (Resolution 01)*

Page & Pause is a quiet, curiosity-first reading companion. Instead of starting with bestseller lists or ratings, it starts with what *you* are curious about—and lets you talk or type in your own language with no account required.

---

## How It Works

```mermaid
flowchart LR
    U["Reader\n(Speak or Type)"] --> S["Saaras\nSpeech → Text"]
    S --> M["Sarvam 105B\nUnderstand → Reason → Personalize"]
    M --> B["Bulbul\nText → Natural Speech"]
    B --> R["Personalized\nVoice & Text Reply"]
```

1. **Discover yourself (`/discover`)** — Answer a few calm questions by voice or text in 11 Indian languages or English (auto-detected).
2. **Reading Portrait (`/portrait`)** — See an editable sketch of your interests and reading style.
3. **Explore & Audition (`/explore`, `/books/:id`, `/audition/:id`)** — Browse books by curiosity, read honest fit/mismatch notes, and reflect on how a book feels before saving it.
4. **Read & Reflect (`/library`, `/reflect`, `/you`, `/garden`)** — Track gentle daily reading sessions and save private reflections in your browser.

---

## What's Live vs. Planned

| Feature | Status |
| --- | --- |
| Curiosity discovery, Reading Portrait, Bookshop, Book Audition, Library, Timer & Reflection Studio | **Live** (React SPA, `localStorage`) |
| **Saaras** (`saaras:v4`) speech-to-text, **Sarvam 105B** (`sarvam-105b`) reasoning & **Bulbul** (`bulbul:v3`) voice replies | **Live** (Vercel serverless API) |
| Multilingual support (English + 11 Indian languages; tested live in English & Telugu) | **Live** |
| Real book metadata search (Google Books & Open Library) | Planned |
| Accounts, cloud sync & spaced-repetition recall (FastAPI + Supabase PostgreSQL) | Planned |
| Mayura translation & Document AI note extraction | Planned (stretch) |

> **Honesty note:** The current demo uses 5 illustrative sample books (no fabricated quotes or unauthorized excerpts) and keeps saved progress local to your browser. Your `SARVAM_API_KEY` stays server-side only.

---

## Architecture Overview

```mermaid
flowchart TD
    User["Browser (Desktop / Mobile)"] --> App["React 19 + TypeScript SPA\n(Vite + Tailwind + Wouter)"]
    App <--> Local["localStorage\n(Progress, Library, Reflections)"]
    App --> API["Vercel Serverless Functions\n/api/sarvam/voice-turn & /health"]
    API --> STT["Saaras v4\n(STT)"]
    API --> LLM["Sarvam 105B\n(Reasoning)"]
    API --> TTS["Bulbul v3\n(TTS)"]
```

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Wouter, Framer Motion, Lucide Icons
- **Voice & AI Backend:** Vercel Node.js functions calling Sarvam AI (`api/_sarvam.ts`, `api/sarvam/voice-turn.ts`, `api/sarvam/health.ts`)
- **Hosting:** Auto-deployed to Vercel from `main` via [`vercel.json`](vercel.json)

---

## Run Locally

### 1. Install dependencies
```bash
pnpm install --frozen-lockfile
```

### 2. Configure environment (optional for AI voice)
Copy `.env.example` to `.env` and add your key:
```bash
SARVAM_API_KEY=your_sarvam_api_key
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
├── api/                         # Vercel serverless functions (Sarvam pipeline)
│   ├── _sarvam.ts               # Saaras, Sarvam 105B & Bulbul helpers
│   └── sarvam/
│       ├── health.ts            # Pipeline status endpoint
│       └── voice-turn.ts        # Full STT → LLM → TTS endpoint
├── client/
│   ├── public/images/           # Bundled editorial photos
│   └── src/
│       ├── App.tsx              # Router & theme setup
│       ├── pages/Home.tsx       # All Page & Pause screens
│       ├── components/readcompass/
│       │   ├── BookCover.tsx
│       │   └── SarvamVoicePanel.tsx  # Mic recording, pipeline status & audio playback
│       └── lib/
│           ├── readcompass.ts   # Types, sample books & localStorage state
│           └── sarvam.ts        # Audio WAV encoding & API client
├── architecture.md              # Detailed technical design notes
├── requirements.md              # Product goals & requirements
├── vercel.json                  # Vercel build & SPA routing config
└── .env.example                 # Environment variable template
```

## License

MIT — see [`LICENSE`](LICENSE).
