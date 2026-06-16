-- EduAI: Add CrawledSource table for web crawler feature

CREATE TABLE IF NOT EXISTS "CrawledSource" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "chatbotId" uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "userId" uuid NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "url" text NOT NULL,
  "title" text,
  "status" varchar(32) NOT NULL DEFAULT 'pending',
  "errorMessage" text,
  "pageCount" integer NOT NULL DEFAULT 0,
  "crawlDepth" integer NOT NULL DEFAULT 1,
  "submittedAt" timestamp NOT NULL DEFAULT now(),
  "completedAt" timestamp
);

CREATE INDEX IF NOT EXISTS "crawledSource_chatbotId_idx" ON "CrawledSource" ("chatbotId");
CREATE INDEX IF NOT EXISTS "crawledSource_userId_idx" ON "CrawledSource" ("userId");
