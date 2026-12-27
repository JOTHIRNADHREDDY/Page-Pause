# Page & Pause — Evaluation & Feature Transparency

**Evaluated live against:** [https://page-pause.vercel.app](https://page-pause.vercel.app) (commit `ed7fac1`)  
**Date:** 27 December 2026

> Synthetic personas verify API reliability, structured validation, metadata grounding, language detection, and disagreement re-ranking. They do **not** replace real-user reading satisfaction tests.

---

## 1. Ten-Persona Live Evaluation

Every persona ran two live requests:
1. `POST /api/sarvam/discovery` (adaptive follow-up + evidence & emotion extraction)
2. `POST /api/books/discover` (Google Books + Open Library + deduplication + contrast candidates)

| # | Persona | Discovery | Valid JSON | Lang Detected | Evidence Quotes | Book API | Top Verified Pick | Est. Days | Not Prioritized |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Robotics student | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *NASA Systems Engineering Handbook* — Stephen J. Kapurch `[google_books]` | 22d | 2 |
| 2 | First-time reader | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *Exploring Science through Young Adult Literature* — Paula Greathouse `[google_books]` | 12d | 2 |
| 3 | Aspiring founder | `200` | `true` | `en-IN` | 6 (+1 mood) | `200` | *Continuous Discovery Habits* — Teresa Torres `[google_books]` | 13d | 2 |
| 4 | Fiction enthusiast | `200` | `true` | `en-IN` | 2 (+1 mood) | `200` | *Literary Lapses [42 Stories]* — Stephen Leacock `[openlibrary]` | 15d | 2 |
| 5 | Busy professional | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *Paid or Passed* — JENIS.D `[google_books]` | 5d | 2 |
| 6 | Leadership learner | `200` | `true` | `en-IN` | 5 (+1 mood) | `200` | *Team Leadership* — Graham Kelly `[google_books]` | 22d | 2 |
| 7 | Telugu-speaking beginner | `200` | `true` | `te-IN` | 3 | `200` | *Man V. Nature* — Diane Cook `[openlibrary]` | 17d | 2 |
| 8 | Science enthusiast | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *Forest Ecology* — Stephen H. Spurr `[google_books]` | 23d | 2 |
| 9 | Reflective reader | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *The Daily Stoic Journal* — Ryan Holiday `[google_books]` | 20d | 2 |
| 10 | Inconsistent reader | `200` | `true` | `en-IN` | 3 (+1 mood) | `200` | *Building Good Reading Habits* — Lucy Calkins `[google_books]` | 7d | 2 |

### Observed Limitations (Honest Notes)
- **Personas 1 & 2 (tone/style nuance):** Raw keyword retrieval from Google Books/Open Library occasionally surfaces formal handbooks (*NASA Systems Engineering Handbook*) or academic books (*Exploring Science through Young Adult Literature*) even when the reader asked to avoid theory or wanted a light beginner read.
- **Mitigation built in:** Users see `"Why this?"` criteria, `"Why these weren't prioritized"`, and `"Not for me"` to exclude mismatched titles and re-rank immediately.

---

## 2. Core Workflow Live Checks

| Test | Endpoint | Status / Latency | Verified Outcome |
| --- | --- | --- | --- |
| **Disagreement & Re-rank** | `POST /api/books/discover` (`excludeIds: ["ol-OL2657504W"]`) | `200` | Rejected title excluded (`repeatedAfterExclude: false`); new primary pick surfaced (*Eastern deciduous forest*) + 2 contrast candidates. |
| **Evidence-based Active Recall** | `POST /api/sarvam/recall` (`action: "evidence_check"`) | `200` (`1066 ms`) | Correctly validated prototype validation concept, flagged missing *willingness to pay* nuance, generated targeted follow-up, and explicitly tagged grounding as *"Your reflection note & verified edition metadata (no full book excerpt)"*. |
| **Knowledge-to-Action** | `POST /api/research/actions` | `200` (`1851 ms`) | Returned concrete 10-minute task (*"Draft a one-page concept summary"*) with cue/trigger (*"Before you reach out to any potential customers"*). |
| **Multilingual Verification** | `Saaras v4` / `Bulbul v3` / `Discovery` | `200` | Tested live across English (`en-IN`), Telugu (`te-IN`), Hindi (`hi-IN`), and Tamil (`ta-IN`). |
| **Fallback Catalogue** | `POST /api/books/discover` (obscure query) | `200` | Cleanly returned verified local curated books instead of empty results or errors. |

---

## 3. Feature Transparency Matrix

| Capability | Status | Notes |
| --- | --- | --- |
| Adaptive multi-turn discovery + JSON validation | **Implemented & Tested** | `sarvam-105b` with `response_format: json_object`, auto-repair & anti-repeat guards. |
| Evidence-backed Reading DNA + revision history | **Implemented & Tested** | Quotes, `confirmed`/`uncertain`/`rejected` status toggles, and version diffs (`v1 → v2+`). |
| Dual-source discovery (Google Books + Open Library + fallback) | **Implemented & Tested** | Deduplicated by ISBN / title-author, fast direct cover URLs, 7-factor ranking. |
| Contrast candidates & Disagreement re-ranking | **Implemented & Tested** | `"Not for me"` excludes rejected titles and records revisitable disagreement history. |
| Comparative Book Audition + authorized preview links | **Implemented & Tested** | 4-row rubric, text size/warm page, never fabricates book excerpts. |
| Evidence-based Active Recall (Before & After) | **Implemented & Tested** | Explain first → evidence check → second attempt → `1/3/7/14` day review. |
| Knowledge-to-Action with triggers & learned notes | **Implemented & Tested** | Generates small 5–30 min experiments linked to reflections & goals. |
| Adaptive Reading Roadmap recalculation | **Implemented & Tested** | Deterministic page/day calculator offering **Extend date** vs. **Slightly increase pace**. |
| Talk to Pause (`Saaras → 105B → Bulbul`) | **Implemented & Tested** | Dedicated `/companion` voice coach, comparer & post-session reflection. |
| Supabase Auth & Cloud Sync | **Implemented (Dashboard Setup Required)** | Client + SQL migration ready (`supabase/migrations/0001_page_pause_schema.sql`); requires running SQL + adding `VITE_SUPABASE_*` env vars on Vercel. |
| Voice Agents (Samvaad Dashboard Embed) | **Planned / Optional** | Loader activates automatically once `VITE_SARVAM_AGENT_ID` is set. |
| Cowork Managed Agent (`page-pause-reading-researcher`) | **Implemented & Live** | Deployed v1 (`01MAVEZ3SDTKEHZ1QKE0VTGXM3`) on `chat.sarvamclaw.sarvam.ai` with live SSE streaming (`/cowork`, `/api/cowork/run`), web search verification, Reading DNA context & session continuity. |
| Cowork Workspace Webhook | **Implemented (Secret Optional)** | HMAC-SHA256 receiver verified live (`GET/POST /api/sarvam/cowork-webhook`); set `SARVAM_COWORK_WEBHOOK_SECRET` to enforce signature verification. |
| Content Studio (Instant Voice Cloning) | **Partial (Endpoint Live)** | `GET /api/sarvam/voices` verified `200`; UI requires user consent & 10–15s mic sample. |
| Real-user reading satisfaction study | **Planned** | Synthetic personas run; live human pilot is the next step after the hackathon. |
