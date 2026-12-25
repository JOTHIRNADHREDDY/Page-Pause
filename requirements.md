# Page & Pause — Product Requirements

## Product intent
The product is named **Page & Pause**. It helps people discover their own curiosity and reading preferences rather than follow popularity or someone else's recommendations. The experience feels like a quiet independent bookstore, personal journal, and thoughtful companion — not a productivity tracker or recommendation dashboard.

## Hackathon context
Entry for the **Sarvam Year-End Hackathon — Read More Books (Resolution 01)**: build something that helps people read more and remember it.

## Core journeys
1. **Landing invitation (`/`)** — Explains curiosity-first reading and links to no-sign-in discovery.
2. **Adaptive discovery (`/discover`)** — One question at a time with free text, starter chips, skip/edit controls, language selector, Saaras voice input, Sarvam Prism shelf/tone signal, and fast Sarvam 105B replies (text first, Bulbul voice second). Returning users can retake discovery at any time.
3. **Reading Portrait (`/portrait`)** — Editable portrait shaped by `/text-lid` + Sarvam 105B (title, note, tags, reading style, first step, and Open Library search queries).
4. **Personal Bookshop (`/explore`)** — Curated starter shelves plus live Token Factory + Open Library search, clear-results control, and side-by-side comparison.
5. **Book Detail & Audition (`/books/:id`, `/audition/:id`)** — Honest resonance/caveat notes, Style & Pace, "Set as reading", Translate/Transliterate + Bulbul read-aloud, text size & warm page toggles, reaction capture with Prism, and unsaved-note confirmation on exit.
6. **Library, Reading Timer & Journey (`/library`, `/journey`, `/you`)** — Saved books (curated + Open Library), live reading timer, weekly bars, adjustable gentle goal (5–60 min), gentle in-app reminders toggle, warm reading page, and optional Content Studio Instant Voice Cloning with explicit consent.
7. **Reflection Studio (`/reflect`)** — Book picker, local draft auto-save, character counter, Dictate (book-aware STT), Document AI (PDF/photo note parsing), Pause with AI, edit/delete notes, Token Factory open-weight Active Recall quizzes (GLM 5.3 Flash / Gemma 4 31B / Qwen 3.8 27B), and `1 → 3 → 7 → 14 day` gentle spaced repetition.
8. **Knowledge Garden (`/garden`)** — Clickable lightweight curiosity map connecting interests to exploration and reflections.

## Technical & honesty constraints
- All Sarvam API keys stay server-side in Vercel Serverless Functions (`api/`).
- No fabricated quotes or unauthorized book excerpts; Open Library metadata is clearly distinguished from curated notes.
- Separate dashboard-hosted Sarvam products (Samvaad Voice Agents, Cowork) are documented honestly as optional hooks rather than mocked.
- Browser `localStorage` persists state without requiring login or account creation.
