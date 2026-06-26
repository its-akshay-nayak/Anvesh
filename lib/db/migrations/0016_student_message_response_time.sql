-- Add responseTimeMs column to StudentMessage for latency analytics
ALTER TABLE "StudentMessage"
  ADD COLUMN IF NOT EXISTS "responseTimeMs" integer;
