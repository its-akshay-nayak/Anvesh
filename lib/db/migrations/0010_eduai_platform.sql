-- EduAI Platform Migration: Add chatbot multi-tenant tables

CREATE TABLE IF NOT EXISTS "Chatbot" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "slug" varchar(128) NOT NULL UNIQUE,
  "name" varchar(128) NOT NULL,
  "description" text,
  "avatarEmoji" varchar(8) NOT NULL DEFAULT '🤖',
  "welcomeMessage" text NOT NULL DEFAULT 'Hi! How can I help you today?',
  "systemPrompt" text,
  "modelId" varchar(64) NOT NULL DEFAULT 'chat-model',
  "themeColor" varchar(16) NOT NULL DEFAULT '#6366f1',
  "isPublic" boolean NOT NULL DEFAULT true,
  "conversationStarters" json DEFAULT '[]',
  "userId" uuid NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "chatbot_userId_idx" ON "Chatbot" ("userId");
CREATE INDEX IF NOT EXISTS "chatbot_slug_idx" ON "Chatbot" ("slug");

CREATE TABLE IF NOT EXISTS "ChatbotFile" (
  "chatbotId" uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "fileId" uuid NOT NULL REFERENCES "ManagedFile"("id") ON DELETE CASCADE,
  "addedAt" timestamp NOT NULL DEFAULT now(),
  PRIMARY KEY ("chatbotId", "fileId")
);

CREATE TABLE IF NOT EXISTS "StudentSession" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "chatbotId" uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "sessionToken" varchar(128) NOT NULL,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "lastActiveAt" timestamp NOT NULL DEFAULT now(),
  "metadata" json
);

CREATE INDEX IF NOT EXISTS "studentSession_chatbotId_idx" ON "StudentSession" ("chatbotId");
CREATE INDEX IF NOT EXISTS "studentSession_token_idx" ON "StudentSession" ("sessionToken");
CREATE INDEX IF NOT EXISTS "studentSession_chatbotId_token_idx" ON "StudentSession" ("chatbotId", "sessionToken");

CREATE TABLE IF NOT EXISTS "StudentMessage" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "sessionId" uuid NOT NULL REFERENCES "StudentSession"("id") ON DELETE CASCADE,
  "chatbotId" uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "role" varchar NOT NULL,
  "content" text NOT NULL,
  "sources" json,
  "isHelpful" boolean,
  "hadKnowledgeBaseHit" boolean NOT NULL DEFAULT false,
  "createdAt" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "studentMessage_sessionId_idx" ON "StudentMessage" ("sessionId");
CREATE INDEX IF NOT EXISTS "studentMessage_chatbotId_idx" ON "StudentMessage" ("chatbotId");
CREATE INDEX IF NOT EXISTS "studentMessage_createdAt_idx" ON "StudentMessage" ("createdAt");

CREATE TABLE IF NOT EXISTS "ChatbotAnalyticsSummary" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "chatbotId" uuid NOT NULL REFERENCES "Chatbot"("id") ON DELETE CASCADE,
  "date" date NOT NULL,
  "totalMessages" integer NOT NULL DEFAULT 0,
  "uniqueSessions" integer NOT NULL DEFAULT 0,
  "avgResponseRating" real,
  "topQuestions" json DEFAULT '[]',
  "unansweredCount" integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS "analyticsSummary_chatbotId_date_idx" ON "ChatbotAnalyticsSummary" ("chatbotId", "date");
