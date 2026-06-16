# EduAI: Open-Source Educational AI Platform

**Let professors build custom AI course assistants. Let students learn without barriers.**

EduAI is a fully open-source, production-ready platform where educators create private, knowledge-grounded AI chatbots from their course materials — and share them publicly with students via a simple link. No student login required. No data used to train AI models. Multilingual by default.

Built on [DocBank](https://github.com/KenjiPcx/DocBank) (Next.js · Vercel AI SDK · Mastra RAG · Inngest · pgvector), extended with an educator-first UX, open-source LLM support, web crawling, student study mode, and a zero-cost production stack.

> **License: [Apache 2.0](./LICENSE)** — free to use, self-host, and modify.

Upload your documents here

![image](https://github.com/user-attachments/assets/531a91b7-f103-4a63-95dc-2e4c7484450e)

Chat with them here + do all the things you can do with the Vercel AI chatbot

![research assistant](https://github.com/user-attachments/assets/be1af794-28d7-47dd-a8b0-b84939acb25d)


[![Star on GitHub](https://img.shields.io/github/stars/KenjiPcx/DocBank?style=social)](https://github.com/KenjiPcx/DocBank)

---

## Platform Highlights

| Feature | Status |
|---|---|
| Shareable chatbot links — no student login | ✅ |
| Professors write system prompts | ✅ |
| Choice of open-source LLMs (Groq, Together AI, OpenRouter) | ✅ |
| Files & web sources (with RAG crawling) stay private | ✅ |
| Student Study Mode — personalized learning session | ✅ |
| Multilingual — auto-detects student message language | ✅ |
| Privacy notice + training opt-out on all AI calls | ✅ |
| Self-hostable with $0/month free-tier stack | ✅ |
| Apache 2.0 license — fully open source | ✅ |

---

## Features

*   **Educator Dashboard**: Build and manage course chatbots, upload documents, crawl web pages, configure system prompts and model choices.
*   **Student Study Mode**: Students visit `/c/[slug]/study` to configure their own focus area, difficulty, response style, and preferred language before starting a session — no login needed.
*   **Privacy-First**: Student conversations are never used to train AI models. A clear privacy notice is shown in every chat. Supports `store: false` for OpenAI API calls.
*   **Multilingual**: The AI auto-detects the language of each student message and responds in that language — no browser header required.
*   **Open-Source LLM Stack**: Supports Groq (LLaMA 3, Mixtral), Together AI (LLaMA 3.1, Qwen2, DeepSeek), OpenRouter, Google Gemini, Anthropic Claude, and xAI Grok — all selectable per chatbot. Self-host via [LiteLLM](https://github.com/BerriAI/litellm) for a truly zero-cost stack.
*   **Open-Source Embeddings**: HuggingFace Inference API (Qwen3-Embedding-0.6B, EmbeddingGemma-300m, BGE) with optional MRL dimension control.
*   **Web Crawling**: Submit URLs to crawl and embed live web content into any chatbot's knowledge base.
*   **Background Job Processing**: Inngest for document embedding, web crawling, and analytics rollups.
*   **Modern Tech Stack**: Next.js (App Router) · Vercel AI SDK · Mastra RAG · pgvector · Inngest · Drizzle ORM · Tailwind CSS · shadcn/ui

### Special Thanks To

[Vercel's AI Chatbot](https://github.com/vercel/ai-chatbot) and [DocBank](https://github.com/KenjiPcx/DocBank) for the foundation this platform was built on.

## How It Works

1.  **Upload Documents**: Add your private documents (e.g., PDFs, TXT, DOCX - *please specify exact supported types*) to your knowledge base.
2.  **Automated Processing**: Inngest triggers background jobs to parse, chunk, generate embeddings, and store them (e.g., in Supabase pgvector, Pinecone - *please specify*).
3.  **Ask Questions**: Interact with the AI assistant.
4.  **Intelligent Retrieval**: Mastra performs semantic search for relevant document chunks.
5.  **Augmented Generation**: Retrieved context is passed to an LLM via the Vercel AI SDK for answers.

<!-- ## Deploy Your Own

Deploy your own version of DocBank to Vercel. You'll need to configure environment variables for your LLM, Inngest, Mastra, and database providers during setup. -->

<!-- [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR_USERNAME%2FYOUR_REPOSITORY&env=OPENAI_API_KEY,INNGEST_EVENT_KEY,INNGEST_SIGNING_KEY,MASTRA_API_KEY,DATABASE_URL,NEXTAUTH_SECRET&envDescription=Required%20environment%20variables%20for%20Synapse%20AI.&project-name=synapse-ai-rag&repository-name=synapse-ai-rag&demo-title=Synapse%20AI%20RAG%20Service&demo-url=https%3A%2F%2Fyour-demo-url.vercel.app) -->

## Getting Started

### Prerequisites

*   Node.js (e.g., v18.x or v20.x)
*   npm/yarn/pnpm
*   Vercel Account (for deployment)
*   Inngest Account & relevant keys (Event Key, Signing Key for Cloud)
*   Mastra setup (API key, specific configuration for your chosen backend/vector store)
*   LLM Provider API Key (e.g., OpenAI)
*   Database connection string (e.g., Supabase, Neon)
*   Auth.js secret (`NEXTAUTH_SECRET`)

### Running Locally

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
    cd YOUR_REPOSITORY
    ```
2.  **Install Dependencies**:
    ```bash
    pnpm install # Recommended
    # or npm install / yarn install
    ```
3.  **Set Up Environment Variables**:
    Copy `.env.example` to `.env.local` and fill in your credentials. **Do not commit `.env.local`!**
4.  **Set Up DB**:
    You can get most of the variables from Vercel, once you have your postgres url, uncomment the script in `scripts/init-vector-store` and run it to create a PG Vector Store, also run the drizzle migration scripts:
    ```
    pnpm db:generate
    pnpm db:push
    pnpm db:init-vector-store (you have to uncomment the code first, then comment it back when you're done)
    ```
4.  **Run Inngest Dev Server** (for local development with Inngest functions):
    Open a new terminal and run:
    ```bash
    npx inngest-cli dev -u http://localhost:3000/api/inngest
    ```
5.  **Run the Next.js Development Server**:
    ```bash
    pnpm dev
    ```
    Your app should now be running on [http://localhost:3000](http://localhost:3000).

## Customization

*   **LLMs**: Switch models via Vercel AI SDK configurations.
*   **Embeddings**: Configure embedding models in your Mastra setup / document processing pipeline.
*   **Vector Store**: Mastra is flexible; adapt its backend to your chosen vector database.
*   **UI**: Modify components in `components/` and styles (Tailwind CSS).

## Contributing

Contributions are welcome! Please follow standard fork, branch, commit, and PR practices.

## License

Licensed under the MIT License. See `LICENSE.txt`.

---
