-- Add avgResponseTimeMs column to ChatbotAnalyticsSummary
ALTER TABLE "ChatbotAnalyticsSummary"
  ADD COLUMN IF NOT EXISTS "avgResponseTimeMs" real;
