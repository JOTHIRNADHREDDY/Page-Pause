# Page & Pause — Product Requirements

## Product intent
The product is named **Page & Pause**; use this exact brand consistently in the wordmark and document metadata.
Page & Pause helps people discover their own curiosity and reading preferences rather than follow popularity or someone else's recommendations. The experience should feel like a quiet independent bookstore, personal journal, and thoughtful companion—not a generic AI assistant, productivity tracker, or recommendation dashboard.

## Hackathon context
This is an entry for the Sarvam Year-End Hackathon, **Read More Books — Resolution 01**: build something that helps people read more and remember it. The landing page should explicitly connect curiosity-led discovery and gentle reading rhythms to reflection and retention, without turning the challenge into pressure or a productivity contest.

## Emotional and visual direction
- Encourage curiosity, comfort, self-discovery, confidence, and joyful reading without judgement or pressure.
- Prioritize curiosity over popularity, exploration over recommendation, enjoyment over obligation, and independence over dependence.
- Use the provided palette: warm ivory `#F7F4ED`, deep forest green `#233D32`, soft sage `#B9C8AD`, muted amber `#C58B52`, soft charcoal `#252525`, natural parchment `#E9E2D5`.
- Use expressive editorial serif headings and readable sans-serif interface text; generous whitespace, paper-like surfaces, botanical details, restrained motion, and responsive accessible controls.
- Avoid excessive cards, gradients, shadows, gamification, arbitrary compatibility percentages, and fabricated book excerpts.

## Core journeys
1. Landing invitation explains the philosophy, visibly identifies the hackathon and Resolution 01, shows how the experience helps people read more and remember what matters, and offers a no-registration discovery entry.
2. Discovery is one thoughtful question at a time, starts with life and curiosity, supports natural text, optional suggestions, language choice, skip/edit/previous controls, and voice-ready UI. The current interactions must clearly identify AI and speech as mock/not connected.
3. Reading portrait reveals evolving interests and suggested ways of reading; each insight explains its connection to user answers and can be edited.
4. Personalized shelves let users explore books by personal questions, interests, and aspirations rather than popularity. Detail views explain resonance, experience, complexity, format, possible mismatch, and authorized preview availability without fake excerpts or unsupported metadata.
5. Book Audition allows preview-like interaction only with clearly labeled original summaries when no authorized excerpt is available, permits comparing multiple selections, and captures reflective feedback without treating rejection as failure.
6. Library, home, and reading journey support saved books, gentle reading sessions/timer/goals, recent discoveries, and browser-persistent demo state without guilt-inducing streaks.
7. Reflection Studio allows writing and saving private-feeling reflections, uses thoughtful prompts, and presents mock AI follow-up as mock; users can edit/delete their reflections.
8. Optional Knowledge Garden provides a lightweight view of interests and saved reflections, not a complex graph database.

## Functional acceptance
- A coherent responsive application navigable between Home, Discover, Library, Reflect, and You.
- Discovery-to-portrait-to-book exploration-to-audition-to-library/reflection flow is available without sign-in.
- Core demo state persists in browser storage; reset/empty/loading/error/success states are intelligible where applicable.
- Text interactions work locally with a mock service abstraction; no successful live AI, book retrieval, or voice API is claimed.
- Voice UI is microphone-permission-aware and clearly labeled as not integrated until Sarvam backend support exists.
- Reading session/timer, book saving/comparison, portrait editing, and reflection management are functional.
- Use keyboard-accessible semantic controls, visible focus states, sufficient contrast, reduced-motion support, and touch-friendly mobile navigation.

## Scope and constraints
- Frontend MVP built on the initialized React/TypeScript/Tailwind project and existing routing/dependencies.
- API service abstraction is prepared for future FastAPI/Sarvam integration; no credentials in the frontend and no backend service is currently enabled.
- Sample books are illustrative demo content with honest metadata and no fabricated quotations or unauthorized full excerpts.
- Do not require account creation to start exploring; do not make purchase/rating/bestseller metrics the central interaction.
