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
- [`requirements.md`](requirements.md) — Product intent, user journeys, acceptance criteria, and constraints.

## License

See [`LICENSE`](LICENSE).

---

# ReadCompass AI — System Architecture

> Discover yourself. Discover your books.

**Sarvam Year-End Hackathon | Read More Books track**  
**Status:** Proposed MVP architecture; integrations and deployment require verification.

## 1. Product vision

ReadCompass starts with the individual rather than the book catalogue. It helps readers understand their curiosity, explore suitable books, make independent choices, develop sustainable reading habits and retain knowledge.

```mermaid
mindmap
  root((ReadCompass AI))
    Discover yourself
      Adaptive conversation
      Interests and emotions
      Aspirations and barriers
      Editable Reading DNA
    Discover books
      Verified metadata
      Personalized ranking
      Hidden gems
      New perspectives
    Book Audition
      Authorized previews
      Compare experiences
      Capture reactions
      Refine preferences
    Reading journey
      Personal library
      Daily goals
      Timer and page logging
    Reflection Studio
      Voice and text notes
      Active recall
      Practical applications
      Spaced repetition
    Multilingual accessibility
      Speech recognition
      Speech synthesis
      Translation
      Text fallback
```

## 2. High-level system architecture

Use a modular monolith: one React frontend, one FastAPI backend and one PostgreSQL database. Keep service boundaries internal to avoid unnecessary deployment complexity.

```mermaid
flowchart TD
    U[Desktop and mobile users] <--> FE[React + TypeScript frontend]
    FE <--> API[FastAPI REST API]
    FE <--> AUTH[Supabase Auth]
    API --> AUTH
    API --> D[Discovery and Reading DNA]
    API --> B[Book retrieval and ranking]
    API --> A[Book Audition feedback]
    API --> H[Reading habit engine]
    API --> R[Reflection and recall]
    API --> L[Language and document services]
    D --> AI[Sarvam API adapters]
    B --> AI
    A --> AI
    R --> AI
    L --> AI
    AI --> S1[Sarvam 105B]
    AI --> S2[Saaras STT]
    AI --> S3[Bulbul TTS]
    AI --> S4[Mayura Translate]
    AI --> S5[Document AI]
    B --> GB[Google Books]
    B --> OL[Open Library]
    B --> FC[Verified fallback catalogue]
    D & B & A & H & R & L --> DB[(Supabase PostgreSQL)]
```

## 3. Frontend architecture

```mermaid
mindmap
  root((Frontend))
    Visual identity
      Warm ivory and forest green
      Editorial serif headings
      Natural textures
      Accessible responsive layouts
    Entry experience
      Landing page
      Guest discovery
      Optional account creation
    Discovery
      Adaptive questions
      Voice and text input
      Language selection
      Reading DNA reveal
    Book exploration
      Curated collections
      Book details
      Authorized previews
      Book Audition
    Personal space
      Library
      Reading dashboard
      Timer and progress
    Reflection
      Journal
      Voice notes
      Recall questions
      Saved insights
    Shared infrastructure
      React Router
      API service layer
      State management
      Error and loading states
      Accessibility
```

**Experience principles:** curiosity over popularity, exploration over recommendation, enjoyment over obligation and reflection over memorization. Use React, TypeScript, Vite, Tailwind CSS, Framer Motion and lightweight SVG. Do not let visual effects delay the core workflow.

## 4. Backend architecture

```mermaid
mindmap
  root((FastAPI backend))
    API layer
      Routers
      Pydantic schemas
      Authentication
      Input validation
    Application services
      Discovery engine
      Reading DNA generator
      Book search and ranking
      Audition feedback
      Habit engine
      Reflection engine
    Integration adapters
      Sarvam LLM
      Saaras
      Bulbul
      Mayura
      Document AI
      Google Books
      Open Library
    Persistence
      User profiles
      Conversations
      Book metadata
      Library and sessions
      Reflections
    Reliability
      Timeouts and retries
      Rate limiting
      Structured output validation
      Safe logging
      Health endpoint
```

## 5. Sarvam AI integration map

```mermaid
mindmap
  root((Sarvam AI))
    Sarvam 105B
      Adaptive discovery
      Structured Reading DNA
      Search query generation
      Explainable recommendations
      Feedback interpretation
      Reflection and recall
    Saaras
      Spoken discovery answers
      Audition feedback
      Voice reflections
    Bulbul
      Spoken questions
      Book explanations
      Reflection responses
    Mayura
      Translate descriptions
      Translate saved insights
    Document AI
      Extract supported reading notes
      Feed extracted text to reflection
```

The first three integrations are core. Mayura and Document AI are stretch integrations with genuine user-facing purposes. Verify model identifiers, language coverage, quotas and document formats before implementation. API credentials stay on the backend.

## 6. Adaptive discovery workflow

```mermaid
sequenceDiagram
    actor U as Reader
    participant F as Frontend
    participant A as FastAPI
    participant S as Saaras
    participant M as Sarvam 105B
    participant T as Bulbul
    participant D as Database
    loop Until sufficient preferences are collected
        U->>F: Answer by voice or text
        F->>A: Submit answer and session ID
        opt Voice input
            A->>S: Transcribe audio
            S-->>A: Transcript
        end
        A->>M: Context and missing preferences
        M-->>A: Structured preferences and next question
        A->>A: Validate structured response
        opt Voice output enabled
            A->>T: Synthesize question
            T-->>A: Audio
        end
        A-->>F: Question and optional audio
    end
    A->>M: Generate reading portrait
    M-->>A: Structured Reading DNA
    A-->>F: Editable profile
    U->>F: Approve or correct profile
    F->>A: Save profile
    A->>D: Persist approved preferences
```

Example profile:

```json
{
  "reading_identity": "The Curious Builder",
  "interests": ["technology", "innovation"],
  "motivations": ["build meaningful products"],
  "preferred_style": "practical storytelling",
  "reading_experience": "beginner",
  "daily_reading_minutes": 10,
  "preferred_language": "te-IN",
  "reading_barriers": ["dense theoretical writing"]
}
```

Reading DNA is an editable preference model, not a psychological diagnosis.

## 7. Book retrieval and ranking

```mermaid
flowchart TD
    P[Approved Reading DNA] --> Q[105B generates targeted queries]
    Q --> G[Google Books API]
    Q --> O[Open Library API]
    G --> V[Normalize and deduplicate metadata]
    O --> V
    G -. Failure .-> F[Verified local catalogue]
    O -. Failure .-> F
    F --> V
    V --> R[Rank candidates using preference weights]
    R --> E[105B explains suitability and limitations]
    E --> C[Curated collections]
    C --> A[Book Audition]
```

| Ranking factor | Initial weight |
|---|---:|
| Interests | 25% |
| Goals | 20% |
| Writing style | 15% |
| Difficulty | 15% |
| Emotional preferences | 10% |
| Available time | 10% |
| Exploration potential | 5% |

Weights are provisional engineering assumptions. Normalize available features, handle missing metadata explicitly and avoid presenting scores as probabilities. The LLM explains verified candidates rather than inventing books or excerpts.

## 8. Book Audition feedback loop

```mermaid
flowchart LR
    P[Reading DNA] --> R[Personalized shortlist]
    R --> A[Authorized preview or labelled description]
    A --> F[Reader reaction]
    F --> I[105B interprets feedback]
    I --> C{Reader approves change?}
    C -->|Yes| U[Update preferences]
    U --> P
    C -->|No| P
    F -->|Choose book| L[Personal library]
```

Collect reactions to topic, writing style, difficulty and desire to continue. Treat rejection as useful information. Never fabricate excerpts; link to authorized previews when embedding is unavailable.

## 9. Reading habits and knowledge retention

```mermaid
mindmap
  root((Reading and retention))
    Habit engine
      Adjustable daily goals
      Reading timer
      Manual page logging
      Gentle progress
    Reflection inputs
      Typed notes
      Saaras voice transcription
      Document AI extraction
    Sarvam 105B processing
      Key insights
      Follow-up questions
      Recall questions
      Real-life applications
    Knowledge journal
      User-approved insights
      Book references
      Review schedule
      Editable notes
```

```mermaid
flowchart TD
    L[Selected book] --> H[Reading session]
    H --> N{Reflection input}
    N --> T[Text]
    N --> V[Saaras transcription]
    N --> D[Document AI extraction]
    T & V & D --> R[105B reflection engine]
    R --> I[Insights and recall questions]
    I --> U[User reviews and edits]
    U --> J[(Personal knowledge journal)]
    J --> S[Deterministic review scheduler]
    S --> Q[Active recall session]
    Q --> J
    I --> M[Optional Mayura translation]
    M --> B[Optional Bulbul speech]
```

Use the reader's notes or authorized content as grounding. Do not imply that the AI has read an unavailable book. Start with simple review intervals such as 1, 3 and 7 days, adjustable according to recall feedback.

## 10. Multilingual architecture

```mermaid
flowchart LR
    U[User language preference] --> C[Locale configuration]
    C --> UI[Localized interface]
    C --> STT[Saaras language settings]
    C --> LLM[105B language instructions]
    C --> TR[Mayura translation]
    C --> TTS[Bulbul language and voice]
    STT & LLM & TR & TTS --> E[Language-specific tests]
    E --> F[Text fallback on voice failure]
```

Target Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi and Odia, plus English. Claim only tested languages; the ten-language target depends on actual API support.

## 11. Database relationships

```mermaid
erDiagram
    USERS ||--o{ READING_PROFILES : owns
    USERS ||--o{ CONVERSATIONS : starts
    USERS ||--o{ RECOMMENDATIONS : receives
    BOOKS ||--o{ RECOMMENDATIONS : appears_in
    USERS ||--o{ AUDITION_FEEDBACK : provides
    BOOKS ||--o{ AUDITION_FEEDBACK : concerns
    USERS ||--o{ USER_LIBRARY : owns
    BOOKS ||--o{ USER_LIBRARY : contains
    USER_LIBRARY ||--o{ READING_SESSIONS : tracks
    READING_SESSIONS ||--o{ REFLECTIONS : generates
    USERS ||--o{ DOCUMENTS : uploads
    USERS {
      uuid id PK
      string language
    }
    READING_PROFILES {
      uuid id PK
      uuid user_id FK
      jsonb preferences
      int version
    }
    CONVERSATIONS {
      uuid id PK
      uuid user_id FK
      jsonb messages
    }
    BOOKS {
      uuid id PK
      string isbn
      string title
      string author
      string source
      string preview_url
    }
    RECOMMENDATIONS {
      uuid id PK
      uuid user_id FK
      uuid book_id FK
      float score
      text reasoning
    }
    AUDITION_FEEDBACK {
      uuid id PK
      uuid user_id FK
      uuid book_id FK
      jsonb reaction
    }
    USER_LIBRARY {
      uuid id PK
      uuid user_id FK
      uuid book_id FK
      string status
      int current_page
      int daily_goal_minutes
    }
    READING_SESSIONS {
      uuid id PK
      uuid library_id FK
      int duration_minutes
      int pages_read
      timestamp created_at
    }
    REFLECTIONS {
      uuid id PK
      uuid session_id FK
      jsonb insights
      jsonb recall_questions
      timestamp next_review
    }
    DOCUMENTS {
      uuid id PK
      uuid user_id FK
      text extracted_text
    }
```

Use foreign keys, ownership checks, row-level security and a unique user/book constraint for library entries. Supabase Auth supplies user identity. Guest sessions may use temporary local state until the user chooses to save.

## 12. API contracts

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/discovery/chat` | Adaptive discovery |
| GET/PATCH | `/api/profile` | Retrieve or update Reading DNA |
| POST | `/api/books/discover` | Personalized retrieval |
| GET | `/api/books/{id}` | Verified book details |
| POST | `/api/audition/feedback` | Record reactions |
| POST | `/api/library/add` | Save book |
| GET | `/api/library` | Retrieve library |
| POST | `/api/reading/session` | Log session |
| GET | `/api/reading/plan` | Daily goal |
| POST | `/api/reflection` | Generate and save reflection |
| GET | `/api/revision` | Due recall questions |
| POST | `/api/voice/transcribe` | Saaras |
| POST | `/api/voice/synthesize` | Bulbul |
| POST | `/api/translate` | Mayura |
| POST | `/api/documents/extract` | Document AI |
| GET | `/health` | Health check |

## 13. Deployment and security

```mermaid
flowchart TD
    G[Public GitHub repository] --> CI[Build and test]
    CI --> V[Vercel frontend]
    CI --> R[Render FastAPI backend]
    U[Browser] -->|HTTPS| V
    U -->|HTTPS and auth token| R
    U --> A[Supabase Auth]
    R -->|Validate identity| A
    R --> DB[(Supabase PostgreSQL)]
    R --> S[Sarvam APIs]
    R --> B[Book APIs]
    ENV[Backend environment secrets] --> R
```

- Keep API keys out of source control and frontend bundles.
- Validate auth tokens, ownership, uploads and model outputs server-side.
- Configure restricted CORS, request limits and timeouts.
- Do not log private reflections, audio or credentials unnecessarily.
- Provide recording consent, editable profiles and deletion controls.
- Treat retrieved documents and book metadata as untrusted data, not instructions.
- Use clear error states; never present mock responses as live AI.

## 14. Repository structure

```text
readcompass-ai/
├── frontend/
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── layouts/
│       ├── hooks/
│       ├── services/
│       ├── types/
│       └── locales/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── database/
│   │   ├── prompts/
│   │   └── services/
│   │       ├── discovery.py
│   │       ├── reading_dna.py
│   │       ├── book_search.py
│   │       ├── book_ranking.py
│   │       ├── audition.py
│   │       ├── habit_engine.py
│   │       ├── reflection.py
│   │       └── sarvam/
│   ├── tests/
│   └── requirements.txt
├── docs/
│   ├── architecture.md
│   ├── api_documentation.md
│   ├── language_testing.md
│   └── daily_progress.md
├── assets/
├── README.md
├── .env.example
└── .gitignore
```

## 15. Five-day implementation mind map

```mermaid
mindmap
  root((Five-day MVP))
    Day 1 Foundation
      Public repository
      Working 105B call
      Landing and discovery
      Reading DNA
      Started update
    Day 2 Core innovation
      Book APIs and ranking
      Book Audition
      Saaras and Bulbul
      Building update
    Day 3 Accessibility
      Mayura if available
      Language testing
      Library and habit engine
      Public deployment
    Day 4 Retention
      Reflection and recall
      Document AI if available
      End-to-end tests
      Product feedback
    Day 5 Ship
      User testing and fixes
      Setup README
      Demo video
      Final submission
      Shipped update
    Every day
      Genuine GitHub commit
      Up to five genuine social posts
      Register posts
      Progress updates
      Verify leaderboard
```

## 16. Architecture decisions and acceptance criteria

| Decision | Reason |
|---|---|
| Modular monolith | Reduce five-day implementation overhead |
| Verified retrieval before LLM explanations | Reduce fabricated book metadata |
| Editable Reading DNA | Preserve reader autonomy |
| Deterministic habit and recall scheduling | Predictable behaviour |
| Optional translation and document processing | Protect core delivery if access is limited |
| Lightweight SVG instead of graph infrastructure | Reduce complexity |

### MVP acceptance checklist

- [ ] Complete discovery-to-reflection journey works end to end.
- [ ] Different reader profiles produce meaningfully different book collections.
- [ ] Book titles and authors are verified; previews are authorized.
- [ ] Audition feedback can refine preferences with user approval.
- [ ] Core Sarvam integrations are tested with real API calls.
- [ ] Every claimed language has documented working tests.
- [ ] Reading sessions and reflections persist correctly.
- [ ] API failures have usable fallback states.
- [ ] Public deployment and fresh-clone setup are verified.
- [ ] No secrets are exposed in GitHub or frontend code.

**Scope note:** The architecture is a proposed implementation, not a claim that features are complete. Five development days are assumed. Prioritize the core journey over stretch integrations if API access or time is limited.
