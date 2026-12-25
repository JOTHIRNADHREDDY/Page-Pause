# Page & Pause — Architecture & Design

## Overview
A responsive client-side single-page application on the initialized React 19 + TypeScript + Vite + Tailwind project, using Wouter for route state, Framer Motion for restrained transitions, and Lucide icons. The MVP does not require server/database resources. Browser localStorage persists demo progress. Replaceable typed service interfaces isolate future discovery, profile, books, audition, library, session, reflection, and speech integrations; current implementation is explicitly mock data and local-only behavior.

**Hackathon framing:** Sarvam Year-End Hackathon · Read More Books · Resolution 01. The landing narrative explicitly connects curiosity-led discovery and gentle reading habits (read more) with the reflection practice that helps ideas stay and connect to life (remember more).

## Design direction
**Movement:** Independent bookstore editorial with botanical-journal and contemporary digital-library influences, as requested.

**Core principles:** (1) Personal discovery before book lists. (2) One calm decision at a time. (3) Editorial clarity rather than dashboard density. (4) Progress without pressure.

**Color philosophy:** Warm ivory and parchment create a tactile quiet reading surface; forest green grounds trust and growth; sage suggests unfolding curiosity; amber adds a small touch of warmth; charcoal carries legible text. Tokens mirror the provided palette.

**Layout paradigm:** Minimal horizontal editorial masthead, generous asymmetrical hero spread, quiet persistent desktop navigation, and single-column mobile reading flow. Personal discovery and a current thought stay prominent; dense grids are avoided.

**Signature elements:** (1) An open-page mark with twin pause bars, reflecting reading and reflection. (2) Fine branching curiosity lines and seed-like markers to show ideas connecting without score-based charts. (3) Warm paper rules, folio labels, and book-jacket colors to evoke a thoughtful independent bookstore.

**Interaction philosophy:** Begin without sign-in. Ask one question at a time. Explain why a book may resonate, include a credible caveat, and treat dismissal as preference learning. Provide visible edit, skip, and back actions. Voice remains opt-in and honestly marked as a future integration.

**Animation:** Brief opacity/position reveals and gentle botanical growth, never blocking actions. Honor `prefers-reduced-motion`. No autoplay sound.

**Typography:** Playfair Display or Lora for expressive display/editorial headings; Inter for UI and body text. Strong readable hierarchy, comfortable line length, restrained italics.

**Brand essence:** A calm reading companion for curious people who want to find books worth staying with and keep the ideas that matter; thoughtful, curious, and unhurried.

**Brand voice:** Clear, warm, grounded, and invitational. Examples: “Forget books for a moment. What are you curious about?” and “A book doesn't have to be for everyone to be right for you.”

**Wordmark & logo:** Page & Pause wordmark paired with a simple open-book mark and small pause bars in warm amber, signaling a reading moment held gently.

**Signature brand color:** Deep forest `#233D32`, softened by warm ivory and sage.

## Structure and data flow
- `client/src/pages/Home.tsx`: app shell and stateful experience (landing, discovery, portrait, discover shelves, book detail/audition, library, reflection, personal space/garden) while sharing top and mobile navigation.
- `client/src/lib/readcompass.ts`: typed demo models, sample books, local persistence utilities, mock async service interfaces and behavior.
- `client/src/index.css`: global design tokens, typography, responsive layout, accessible states and motion preference.
- `client/index.html`: document metadata and font loading.
- `public/manus-routes.json`: stable page routes for revisitable views.
- `requirements.md`: source-of-truth product requirements.

## Services and honesty
The mock service exposes discovery turns, portrait derivation, book collection/detail data, audition feedback, reading log, and reflection operations. It uses a local delay for gentle transition states only, never claims live AI retrieval. The voice button explains that Sarvam speech is not connected; no microphone permission is requested. Book sample records are marked illustrative; preview screens show only original descriptive text unless a real authorized preview URL is present.

## Quality and delivery
Use the configured TypeScript diagnostics, `pnpm check`, `pnpm build:static`, verify the route manifest and HTTP readiness in Preview. Keep the app usable without an account and preserve existing starter infrastructure.
