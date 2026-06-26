-- Per-chatbot RAG context token budget (0 = unlimited)
ALTER TABLE "Chatbot"
  ADD COLUMN IF NOT EXISTS "maxContextTokens" integer NOT NULL DEFAULT 0;
