# Page & Pause

> Find books for the questions you care about. A calm place to read more and remember what stays with you.

**Live demo:** [https://page-pause.vercel.app](https://page-pause.vercel.app)  
**Demo video (1:48, Bulbul narration):** [Watch `demo/page-pause-demo.mp4`](https://github.com/JOTHIRNADHREDDY/Page-Pause/blob/main/demo/page-pause-demo.mp4) ([direct MP4](https://raw.githubusercontent.com/JOTHIRNADHREDDY/Page-Pause/main/demo/page-pause-demo.mp4))  
**Evaluation & transparency report:** [`EVALUATION.md`](EVALUATION.md)  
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

## What's Live

| Sarvam Product | Model / Endpoint | How Page & Pause Uses It |
| --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b` | Personalized discovery replies, AI Reading Portrait & reflection responses |
| **Token Factory** | `glm5.3-flash`, `gemma4`, `qwen38-27b` | Open-weight LLMs generating Active Recall quizzes & book search queries |
| **Sarvam Prism** | `sarvam-prism` | Instant shelf match, tone score & gentle-start signal with probabilities |
| **Saaras** | `saaras:v4` | Multilingual speech → text in Discovery & Book Audition |
| **Bulbul** | `bulbul:v3` | Natural voice replies & read-aloud of translated book overviews |
| **Dictate** | `dictate-v1` | Book-aware voice dictation grounded with book titles & authors |
| **Mayura / Sarvam Translate** | `mayura:v1`, `sarvam-translate:v1`, `/transliterate`, `/text-lid` | Translate, transliterate & auto-detect 11 Indian languages + English |
| **Document AI** | `/doc-ai/v1/job/parse` | Upload PDF/photo reading notes straight into Reflection Studio |
| **Content Studio (Voice Cloning)** | `/voices/create`, `/voices/clone` | Optional consented custom voice profile on `/you` |
| **Voice Agents (Talk to Pause)** | `saaras:v4` → `sarvam-105b` → `bulbul:v3` + Samvaad embed (`VITE_SARVAM_AGENT_ID`) | Dedicated `/companion` voice coach, book comparer & post-session reflection chat |
| **Cowork (Managed Agent + Webhook)** | `page-pause-reading-researcher` (`v1`, `chat.sarvamclaw.sarvam.ai`) + `/api/cowork/run` + `/api/sarvam/cowork-webhook` | **Live** streaming Cowork research agent (`/cowork`, `/research`), Deep Research, Reading Roadmap, Knowledge to Action, Weekly Report & HMAC-signed webhook |

Plus **live Google Books + Open Library search** (`/api/books/discover`), **live Reading Timer & weekly log** (`/journey`), **gentle spaced-repetition recall** (`1 → 3 → 7 → 14 days`), **editable reflections with book picker & auto-saved drafts**, and **fast text-before-TTS replies** (105B shows in ~1.6s while Bulbul streams in parallel).

---

## Architecture Overview

```mermaid
flowchart TD
    User["Browser (Desktop / Mobile)"] --> App["React 19 + TypeScript SPA\n(Vite + Tailwind + Wouter)"]
    App <--> Local["localStorage\n(Progress, Library, Reflections)"]
    App --> API["Vercel Serverless Functions\n/api/sarvam/*"]
    API --> STT["Saaras v4 / Dictate v1\n(Speech → Text)"]
    API --> Prism["Sarvam Prism\n(Decisions & Routing)"]
    API --> LLM["Sarvam 105B\n(Token Factory)"]
    API --> TR["Mayura / Sarvam Translate\n(11 Languages)"]
    API --> DOC["Document AI\n(PDF / Photo Notes)"]
    API --> TTS["Bulbul v3\n(Natural Speech)"]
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
├── api/                         # Vercel serverless functions
│   ├── _sarvam.ts               # Shared Sarvam AI adapters
│   ├── _readingSchema.ts        # Reading DNA schema, 7-factor ranking & verified catalogue
│   ├── _discoveryHandler.ts     # Adaptive multi-turn discovery handler (routed via portrait.ts)
│   ├── _feedbackHandler.ts      # Audition feedback → DNA proposal handler (routed via portrait.ts)
│   ├── books/
│   │   └── discover.ts          # Google Books + Open Library + deduplication + explanations
│   └── sarvam/
│       ├── health.ts            # Live model status endpoint
│       ├── voice-turn.ts        # Saaras → Sarvam 105B → Bulbul
│       ├── portrait.ts          # Sarvam 105B Reading DNA, discovery & feedback router (12-fn Hobby limit)
│       ├── recall.ts            # Token Factory open-weight Active Recall quiz
│       ├── prism.ts             # Sarvam Prism (decisions/routing)
│       ├── translate.ts         # Mayura / Sarvam Translate, transliterate & LID
│       ├── dictate.ts           # Dictate (book-aware STT)
│       ├── document.ts          # Document AI (PDF/photo note parsing)
│       ├── voices.ts            # Content Studio Instant Voice Cloning
│       ├── cowork-webhook.ts    # Optional signed Cowork webhook receiver
│       └── speak.ts             # Bulbul TTS for translated text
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
