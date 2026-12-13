# BriefReady

**Know what was said. Ask what wasn't.**

BriefReady turns a vague client request into a clear, quote-verified, editable project brief before work begins. Every `Confirmed` item must pass **Quote Lock**—an exact, word-for-word substring check against the original client message (or follow-up reply).

Built by **Pulse Code** (Debmalyo Rez & Delisha Ray).

## Key Features
- **Side-by-side review**: Original client request stays visible beside the structured brief with bidirectional click-to-highlight.
- **Quote Lock verification**: Server-side check that downgrades any `Confirmed` label lacking an exact verbatim source quote.
- **Vague-term flagging**: Highlights subjective terms (`modern`, `quickly`, `ASAP`, `simple`, `affordable`, etc.) with plain-language explanations.
- **Missing-decision detection**: Checks Deliverables, Pages & Scope, Features, Integrations & Payments, Timeline, Budget, Content & Owners, Target Audience, and Definition of Done.
- **Editable brief, checklist & questions**: Inline editing across every section with `User edited` markers, revert-to-proposal, and blocker-first client questions.
- **Reply Diff**: Paste a client's follow-up reply to see `Resolved`, `Clarified`, `New Scope`, `Changed`, and `Still Open` items and apply updates to the brief.
- **Copy Brief export**: One-click copy or `.md` / `.txt` download in Markdown, Plain Text, or Client Questions formats.
- **Explicit Rules-only mode**: Deterministic keyword/regex analyzer and diff fallback that never silently masks AI errors.
- **Privacy & safety**: No login or database; server-side API key; Zod validation; payload and rate limits; untrusted-data XML delimiters against prompt injection.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js 22+, Express (`server.ts`)
- **AI**: Google Gemini (`gemini-4-hydrogen`) via `@google/genai` with strict JSON `responseSchema`
- **Validation**: Zod

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY=your_key_here
   ```
3. Run locally in development:
   ```bash
   npm run dev
   ```
4. Build and run in production:
   ```bash
   npm run build
   npm start
   ```

The app runs on `http://localhost:3000` (or `process.env.PORT`).

## Direct Public Deployment (No Preview Wrapper)
You can deploy this repository directly so visitors land straight on BriefReady with no login or preview screen:

- **Render / Railway** (recommended for full-stack Node + Express):
  - Connect your public GitHub repository.
  - Build command: `npm install && npm run build`
  - Start command: `npm start`
  - Environment variable: `GEMINI_API_KEY` *(never commit `.env` to GitHub)*
  - Open the generated public URL in an incognito window to verify.

- **Note on limits**: Session state lives in memory (refreshing clears edits, matching our no-database privacy design), pasted text only (up to 12,000 characters), and rate limiting is in-memory per server instance.
