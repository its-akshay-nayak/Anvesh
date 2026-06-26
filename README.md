# AnveshAI

**Open-source platform for building private, citation-aware AI course assistants.**

Professors upload course materials, configure a chatbot, and share a single public link with students. Students chat instantly — no account required. Answers are grounded in your documents with inline citations. Conversations are private per browser tab.

**Live demo:** [anveshai-nine.vercel.app](https://anveshai-nine.vercel.app)

> **License:** [Apache 2.0](./LICENSE)

---

## Why AnveshAI?

| For professors | For students |
|---|---|
| Upload PDFs, DOCX, PPTX, CSV, URLs | Open a link and start asking questions |
| Pick open-source LLMs (Groq, HuggingFace, OpenRouter) | No signup, no app install |
| Crawl course websites into the knowledge base | Study Mode with focus, difficulty, and language |
| Review conversations and analytics | Private chat per browser tab |
| Admin approval for new educator accounts | Multilingual responses (auto-detected) |
| Embed widget on any site | Citations link back to source documents |

---

## Features

### Educator platform
- **Chatbot builder** — name, slug, welcome message, system prompt, theme, conversation starters
- **File manager** — folders, multi-file upload, large-file client upload (>4 MB via Vercel Blob)
- **Web crawler** — ingest live URLs with deduplicated page tracking
- **RAG pipeline** — pgvector semantic search, optional LLM rerank, token-budgeted context
- **Citation-aware answers** — inline `[1]` markers + source cards with page snippets
- **Analytics** — sessions, messages, response time, helpfulness ratings
- **Admin panel** — approve/reject educator signups, platform health stats
- **Evaluate tab** — test chatbot responses against your knowledge base before going live

### Student experience
- **Public chat** — `/c/[slug]` with streaming responses and source citations
- **Study Mode** — `/c/[slug]/study` with configurable focus, style, difficulty, and language
- **Private sessions** — each browser tab gets its own conversation (not shared with other students)
- **Embed widget** — drop-in chat bubble via `public/widget.js`

### AI stack (free-tier friendly)
- **Chat:** Groq, HuggingFace Inference, OpenRouter (`:free` models), Google Gemini
- **Embeddings:** HuggingFace (BGE, GTE), Jina, or LiteLLM proxy
- **Optional gateway:** self-hosted [LiteLLM](https://github.com/BerriAI/litellm) on Railway
- No paid OpenAI/Anthropic required to run in production

---

## Architecture

```mermaid
flowchart TB
  subgraph clients [Clients]
    Prof[Professor Dashboard]
    Student[Student Public Chat]
  end

  subgraph vercel [Vercel — Next.js 15]
    API[App Router API]
    Auth[NextAuth.js]
  end

  subgraph jobs [Background Jobs]
    Inngest[Inngest]
    Ingest[Document ingest]
    Crawl[Web crawler]
    Analytics[Analytics rollup]
  end

  subgraph data [Data]
    Neon[(Postgres + pgvector)]
    Blob[Vercel Blob]
    Redis[(Upstash Redis)]
  end

  subgraph ai [AI Providers]
    Groq[Groq]
    HF[HuggingFace]
    OR[OpenRouter]
  end

  Prof --> API
  Student --> API
  API --> Auth
  API --> Neon
  API --> Blob
  API --> Redis
  API --> Inngest
  Inngest --> Ingest
  Inngest --> Crawl
  Ingest --> Neon
  Crawl --> Neon
  API --> Groq
  API --> HF
  API --> OR
```

**Request flow (student question):**
1. Student message → embed query (HF/Groq/LiteLLM)
2. pgvector similarity search over indexed chunks
3. Optional rerank + token budget trim
4. Stream LLM answer with `[1]` citations + source metadata
5. Save message to student's private session in Postgres

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| AI | Vercel AI SDK, custom RAG in `lib/ai/rag-context.ts` |
| Database | PostgreSQL (Neon), Drizzle ORM, pgvector |
| Jobs | Inngest (ingest, crawl, analytics, embedding warmup) |
| Auth | NextAuth.js v5 (email/password + Google OAuth) |
| Storage | Vercel Blob |
| Cache / rate limits | Upstash Redis (optional; in-memory fallback) |
| UI | Tailwind CSS, shadcn/ui, Framer Motion |
| Deploy | Vercel (app) + optional Railway (LiteLLM) |

---

## Project structure

```
app/
  (dashboard)/          # Professor dashboard, chatbot builder, admin
  (public)/c/[slug]/    # Public student chat + study mode
  api/public/           # Public chat API (no professor auth)
  api/inngest/          # Inngest webhook
components/
  chatbot-builder/      # Wizard, sources, analytics, embed tabs
  public-chat/          # Student chat UI + citations
  file-manager/         # Upload, folders, indexing status
lib/
  ai/                   # RAG, embeddings, providers, file parsers
  chatbot/              # Student sessions, citation display
  db/                   # Schema, queries, migrations
src/inngest/            # Background job handlers
scripts/                # Deploy, migrate, vector store init
```

---

## Getting started (local)

### Prerequisites

- **Node.js 20+**
- **pnpm 9+**
- **PostgreSQL** with [pgvector](https://github.com/pgvector/pgvector) (Neon free tier works)
- At least one AI key: `GROQ_API_KEY` or `HF_API_KEY` (both free)

### 1. Clone and install

```bash
git clone https://github.com/its-akshay-nayak/Anvesh.git
cd Anvesh
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Minimum required variables:

```env
AUTH_SECRET=          # openssl rand -base64 32
POSTGRES_URL=         # Neon / Supabase connection string
GROQ_API_KEY=         # https://console.groq.com (free)
# or
HF_API_KEY=           # https://huggingface.co/settings/tokens (free)
HF_EMBEDDING_MODEL=BAAI/bge-base-en-v1.5
BLOB_READ_WRITE_TOKEN=  # Vercel Blob (for file uploads)
```

Optional but recommended:

```env
ADMIN_EMAILS=you@university.edu     # auto-admin on login
GOOGLE_CLIENT_ID=                     # Google OAuth
GOOGLE_CLIENT_SECRET=
REDIS_URL=                            # Upstash for rate limits
INNGEST_EVENT_KEY=                    # production Inngest
INNGEST_SIGNING_KEY=
```

### 3. Database setup

Migrations run automatically on `pnpm build`. For local dev:

```bash
pnpm db:migrate
pnpm db:init-vector-store
```

### 4. Run dev servers

**Terminal 1 — Next.js:**
```bash
pnpm dev
```

**Terminal 2 — Inngest (background jobs):**
```bash
pnpm inngest:dev
```

Open [http://localhost:3000](http://localhost:3000), register an account, and create your first chatbot.

> The first registered user becomes platform admin automatically. Additional educators require admin approval unless listed in `ADMIN_EMAILS`.

---

## Production deployment

### Quick deploy (Vercel only)

Uses Groq + HuggingFace directly — no Railway needed.

```bash
pnpm exec vercel login
pnpm deploy:vercel
```

The deploy script syncs env vars from `.env.local` to Vercel and runs migrations on build.

### Full deploy (Vercel + LiteLLM on Railway)

```bash
pnpm deploy:all
# or step by step:
pnpm deploy:litellm   # Railway — AI gateway
pnpm deploy:vercel    # Vercel — Next.js app
```

### Post-deploy checklist

1. **Migrations** — verify build log shows `✅ Migrations OK` and `Migrations completed`
2. **Vector store** — run once locally against production DB:
   ```bash
   pnpm db:init-vector-store
   ```
3. **Inngest** — sync at [app.inngest.com](https://app.inngest.com) → Apps → `https://YOUR_APP.vercel.app/api/inngest`
4. **Google OAuth** — add redirect URI in Google Cloud Console:
   ```
   https://YOUR_APP.vercel.app/api/auth/callback/google
   ```
5. **AUTH_URL** — must match your canonical domain (e.g. `https://anveshai-nine.vercel.app`)

---

## Supported file types

| Type | Extensions |
|---|---|
| PDF | `.pdf` |
| Word | `.docx`, `.doc` |
| PowerPoint | `.pptx` |
| Plain text | `.txt`, `.md`, `.csv`, `.json` |
| Web | Any public URL (crawled via Inngest) |

Large files (>4 MB) use client-side upload to Vercel Blob, then background indexing via Inngest.

---

## Environment variables reference

See [`.env.example`](./.env.example) for the full list with comments. Key groups:

| Group | Variables |
|---|---|
| Auth | `AUTH_SECRET`, `AUTH_URL`, `ADMIN_EMAILS`, `GOOGLE_CLIENT_*` |
| Database | `POSTGRES_URL`, `INDEX_NAME`, `VECTOR_DIMENSION` |
| Storage | `BLOB_READ_WRITE_TOKEN` |
| Chat AI | `GROQ_API_KEY`, `HF_API_KEY`, `OPENROUTER_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY` |
| Embeddings | `HF_EMBEDDING_MODEL`, `JINA_API_KEY`, `VECTOR_DIMENSION` |
| LiteLLM (optional) | `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_*_MODEL` |
| Jobs | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` |
| Cache | `REDIS_URL` |

---

## Admin & user approval

New educator registrations require admin approval before they can create chatbots.

- First user on a fresh install → auto-approved + admin
- `ADMIN_EMAILS=email@domain.com` → always approved + admin
- Pending users see `/pending` until approved
- Admins approve via **System** in the dashboard header

---

## Student privacy

- Students do **not** need accounts
- Each browser **tab** gets a unique session token (`sessionStorage`)
- Chat history is scoped to `(chatbot, session token)` in the database
- Students cannot see each other's conversations
- Professors can review all sessions in the **Conversations** tab
- Footer notice: data is not used to train AI models

---

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start Next.js dev server |
| `pnpm inngest:dev` | Start local Inngest dev server |
| `pnpm build` | Verify migrations → migrate → build |
| `pnpm db:migrate` | Run Drizzle migrations |
| `pnpm db:init-vector-store` | Create pgvector index |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm deploy:vercel` | Deploy app to Vercel production |
| `pnpm deploy:litellm` | Deploy LiteLLM to Railway |
| `pnpm deploy:all` | Full production deploy |
| `pnpm test:backend` | Smoke-test DB + AI providers |

---

## Contributing

Contributions are welcome. Please open an issue before large changes.

1. Fork the repo
2. Create a feature branch
3. Make your changes
4. Run `pnpm lint` and `pnpm build`
5. Open a pull request

---

## Acknowledgments

AnveshAI is built on top of:

- [DocBank](https://github.com/KenjiPcx/DocBank) — document RAG foundation
- [Vercel AI Chatbot](https://github.com/vercel/ai-chatbot) — Next.js + AI SDK template
- [Mastra](https://mastra.ai) — RAG utilities
- [Inngest](https://inngest.com) — background job orchestration

---

## License

Licensed under the [Apache License 2.0](./LICENSE).
