# Page & Pause — Architecture & Design

## 1. Overview

**Page & Pause** is a responsive reading companion built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **Wouter**, **Framer Motion**, and **Lucide Icons**, backed by lightweight **Vercel Node.js Serverless Functions** in `api/`.

Reader progress, saved books, reading sessions, drafts, and reflections persist locally in browser `localStorage` (no account or login required), while all Sarvam AI and Open Library requests stay server-side so `SARVAM_API_KEY` never reaches the browser bundle.

- **Production URL:** [https://page-pause.vercel.app](https://page-pause.vercel.app)
- **Hackathon context:** Sarvam Year-End Hackathon · *Read More Books — Resolution 01*
- **Design intent:** Independent bookstore editorial aesthetic with botanical-journal calm — curiosity over popularity, reflection over streaks.

---

## 2. System Architecture

```mermaid
flowchart LR
    User["Reader (Browser)"] --> SPA["Page & Pause SPA\n(React 19 + Wouter)"]
    SPA <--> Local["localStorage\n(State, Drafts, Sessions, Recall)"]
    SPA --> API["Vercel Serverless Functions\n(/api/sarvam/* & /api/books/discover)"]
    API --> STT["Saaras v4 / Dictate v1\n(Speech → Text)"]
    API --> Prism["Sarvam Prism\n(Decisions API)"]
    API --> LLM["Sarvam 105B\n(Reasoning & Portrait)"]
    API --> TF["Token Factory Open-Weight\n(GLM / Gemma / Qwen Recall & Search)"]
    API --> TR["Mayura / Sarvam Translate\n(Translate, Transliterate, LID)"]
    API --> DOC["Document AI\n(PDF / Photo Parsing)"]
    API --> TTS["Bulbul v3\n(Natural Speech)"]
    API --> VC["Content Studio Voices\n(Instant Voice Cloning)"]
    API --> OL["Open Library Search API\n(Live Editions)"]
```

---

## 3. Application Routes

| Route | View | Key Features |
| --- | --- | --- |
| `/` | `Landing` or `SanctuaryHome` | Editorial landing before onboarding; reading sanctuary afterward with gentle daily nudge & current book |
| `/discover` | `Discovery` | 5-question curiosity conversation, Saaras voice, Sarvam Prism shelf/tone check, Sarvam 105B replies |
| `/portrait` | `Portrait` | Sarvam 105B + `/text-lid` generated Reading Portrait, editable threads, retake discovery |
| `/explore` | `Explore` | Live Token Factory + Open Library search, curated shelves, side-by-side compare, clear results |
| `/books/:id` | `BookDetail` | Honest fit/caveat notes, Style & Pace, Set as reading, Translate/Transliterate + Bulbul read-aloud |
| `/audition/:id` | `Audition` | Original orientation, text size & warm-page controls, Translate bar, Saaras + Prism reaction capture |
| `/library` | `Library` | Saved books (curated + live Open Library), set as currently reading, remove |
| `/reflect` | `ReflectionStudio` | Book picker, auto-saved draft, char count, Dictate, Document AI, Pause with AI, edit/delete notes, Token Factory Active Recall quiz & spaced-repetition banner |
| `/journey` | `Journey` | Live `ReadingTimer`, weekly bars, adjustable gentle daily goal (`5–60 min`), recent sessions |
| `/you` | `YouPage` | Reading portrait summary, timer shortcut, gentle reminders & warm-page toggles, Content Studio Instant Voice Cloning |
| `/garden` | `KnowledgeGarden` | Clickable curiosity branches linking to book exploration and reflections |

---

## 4. Serverless API Surface

| Endpoint | Sarvam Product / External API | Purpose |
| --- | --- | --- |
| `GET /api/sarvam/health` | Status | Returns configured flag & live model IDs (no secrets) |
| `POST /api/sarvam/voice-turn` | Saaras + Sarvam 105B + Bulbul | Full voice/text turn; UI sends `speak: false` first for fast text, then fetches TTS in parallel |
| `POST /api/sarvam/speak` | Bulbul v3 | Text → natural WAV audio across 11 languages |
| `POST /api/sarvam/prism` | Sarvam Prism | Calibrated shelf choice, tone score, and gentle-start probability |
| `POST /api/sarvam/portrait` | `/text-lid` + Sarvam 105B | Generates structured, editable Reading Portrait |
| `POST /api/sarvam/recall` | Token Factory (`glm5.3-flash`, `gemma4`, `qwen38-27b`) | Generates note-grounded active-recall questions & real-life prompt |
| `POST /api/sarvam/translate` | Mayura / Sarvam Translate / Transliterate / LID | Translate, transliterate, or detect language |
| `POST /api/sarvam/dictate` | Dictate v1 | Context-aware voice dictation grounded with book titles/authors |
| `POST/GET /api/sarvam/document` | Document AI | Asynchronous PDF/photo upload & parsed text extraction |
| `GET/POST /api/sarvam/voices` | Content Studio (Voice Cloning) | List/create consented custom voice & synthesize cloned speech |
| `GET/POST /api/sarvam/cowork-webhook` | Cowork (optional webhook) | Signed webhook receiver for scheduled Cowork reading-digest workflows |
| `POST /api/books/discover` | Token Factory + Open Library | Derives focused query and returns live verified Open Library editions |

*(Note: Voice Agents / Samvaad is a separate dashboard-hosted widget via `@sarvam/voice-agents-embed` and `VITE_SARVAM_AGENT_ID`; it is intentionally not mocked.)*

---

## 5. Performance & Security

- **Fast perceived latency:** `SarvamVoicePanel` fetches the **Sarvam 105B** text reply first (`speak: false`, ~1.6s) and requests **Bulbul** audio asynchronously (~4s) so readers see replies immediately.
- **No secrets in browser bundles:** `SARVAM_API_KEY` and optional `SARVAM_COWORK_WEBHOOK_SECRET` stay strictly inside Vercel Serverless Functions and local `.env` (gitignored).
- **Explicit honesty:** No fabricated book quotes or unauthorized excerpts; curated vs. Open Library editions are clearly labeled; voice cloning requires explicit consent checkbox before recording.
