-- Add temperature and maxTokens columns to Chatbot table
-- temperature: integer 0-100 (stored as integer, divide by 100 for LLM API)
-- maxTokens: integer, 0 = use provider default

ALTER TABLE "Chatbot"
  ADD COLUMN IF NOT EXISTS "temperature" integer NOT NULL DEFAULT 70,
  ADD COLUMN IF NOT EXISTS "maxTokens" integer NOT NULL DEFAULT 0;
