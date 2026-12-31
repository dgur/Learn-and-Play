# Making Learn & Play generic (any language → any language)

Goal: adding a language should mean adding data, not code. The user picks
the language they speak (flags on the homepage) and the whole interface
follows; then they pick the language they want to learn.

## Decisions (Daniel, 2026-12-25)

- One premium for the whole app: all language pairs and all games.
  No payment service yet — payments are a separate later phase.
- Music, violin and math are also language-generic, but translated only
  to Hebrew and English for now; other UI languages fall back to English.
- French is the first new language, to prove the generic structure.
- Every phase is its own branch, tested locally by Daniel before merge.
  Nothing deploys to Firebase without his approval.

## Phases

Status 2026-12-25: all phases implemented on stacked branches
(`feature/sentence-quizzes-stages-21-50` → `feature/generic-i18n` →
`feature/generic-concepts` → `feature/generic-routing` →
`feature/generic-french` → `feature/generic-math` →
`feature/generic-music` → `feature/generic-cleanup`), awaiting Daniel's
local review. Nothing pushed or deployed. Promo codes are still in client
code; moving them server-side belongs to the later payments phase.

0. **Sentence quizzes branch** (`feature/sentence-quizzes-stages-21-50`):
   sentence + reverse sentence quizzes for stages 1–50. Awaiting review.
1. **Multilingual UI infrastructure** (`feature/generic-i18n`, stacked on
   phase 0): interface strings in `public/i18n/ui-<code>.js` (Hebrew and
   English), flag picker on the homepage and in the language games,
   choice saved in localStorage, browser-language guess on first visit,
   RTL/LTR follows the UI language, missing keys fall back to English.
   The interface follows the user's language, not the pair being learned.
2. **Concept data model**: one dictionary of concepts (id, emoji,
   category, translation per language), sentences and categories the same
   way, alphabet per target language. A migration script converts the
   three current pair files, with a test proving nothing was lost
   (1,020 concepts, same stage order, same sentences). An adapter builds
   the object the engine already understands, so the engine barely changes.
3. **Pair selection and routing**: homepage asks "I speak" then
   "I want to learn"; URLs like `/learn/he/fr/`; old URLs (`/english/`)
   keep working; progress is stored per pair, migrated from the old keys.
4. **Prove it with French**: French translations column, French alphabet,
   French UI strings, French TTS. With no engine changes this should give
   French from Hebrew/English/Russian and Hebrew/English/Russian from
   French. Italian after that is content work only.
5. **Generic math**: extract its hardcoded Hebrew strings into the i18n
   files (Hebrew/English), share login/progress with the rest of the app.
6. **Generic music and violin**: same, plus note names per language
   (דו־רה־מי vs C-D-E) and translated song titles. De-duplicate the
   audio/login code copied across the standalone games.
7. **Cleanup**: delete the old per-pair data files and `public/backup/`;
   fix the promo codes that are visible in client code (with payments).

## Testing every phase

- `npm test`: data integrity, UI key parity between languages, missing
  translations, sentence coverage.
- Daniel tests locally (`npm start`) in at least two UI languages,
  checking direction, TTS and saved progress.
- Before a real deploy: a Firebase Hosting preview channel, so the live
  site is untouched until approved.
