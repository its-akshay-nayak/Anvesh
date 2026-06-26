-- One session row per (chatbot, browser token) — prevents duplicate session merges
CREATE UNIQUE INDEX IF NOT EXISTS "studentSession_chatbotId_token_uniq"
  ON "StudentSession" ("chatbotId", "sessionToken");
