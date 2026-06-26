-- Add per-page crawl tracking with content hashing for deduplication

CREATE TABLE IF NOT EXISTS "CrawledPage" (
  "id"              uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "crawledSourceId" uuid NOT NULL REFERENCES "CrawledSource"("id") ON DELETE CASCADE,
  "chatbotId"       uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "url"             text NOT NULL,
  "title"           text,
  "contentHash"     varchar(64),
  "status"          varchar(16) NOT NULL DEFAULT 'pending',
  "errorMessage"    text,
  "crawledAt"       timestamp NOT NULL DEFAULT now(),
  "embeddedAt"      timestamp
);

CREATE INDEX IF NOT EXISTS "crawledPage_sourceId_idx"  ON "CrawledPage" ("crawledSourceId");
CREATE INDEX IF NOT EXISTS "crawledPage_chatbotId_idx" ON "CrawledPage" ("chatbotId");
-- Unique constraint enables efficient ON CONFLICT DO UPDATE for re-crawl dedup
CREATE UNIQUE INDEX IF NOT EXISTS "crawledPage_source_url_uniq" ON "CrawledPage" ("crawledSourceId", "url");
