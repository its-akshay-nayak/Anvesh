-- Migration: Add FileFolder table and folderId to ManagedFile

CREATE TABLE IF NOT EXISTS "FileFolder" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(128) NOT NULL,
  "color" varchar(16) NOT NULL DEFAULT '#6366f1',
  "userId" uuid NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "createdAt" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "fileFolder_userId_idx" ON "FileFolder" ("userId");

ALTER TABLE "ManagedFile"
  ADD COLUMN IF NOT EXISTS "folderId" uuid REFERENCES "FileFolder"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "managedFile_folderId_idx" ON "ManagedFile" ("folderId");
