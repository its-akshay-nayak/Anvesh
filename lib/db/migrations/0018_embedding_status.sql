ALTER TABLE "ManagedFile" ADD COLUMN IF NOT EXISTS "embeddingStatus" varchar(20) NOT NULL DEFAULT 'pending';
ALTER TABLE "ManagedFile" ADD COLUMN IF NOT EXISTS "embeddingError" text;

UPDATE "ManagedFile" SET "embeddingStatus" = 'ready' WHERE "isEmbedded" = true;
UPDATE "ManagedFile" SET "embeddingStatus" = 'pending' WHERE "isEmbedded" = false AND "embeddingStatus" = 'pending';
