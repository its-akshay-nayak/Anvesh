-- Add profile fields to User table
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "name" varchar(128),
  ADD COLUMN IF NOT EXISTS "institution" varchar(128),
  ADD COLUMN IF NOT EXISTS "role" varchar(32) DEFAULT 'professor';
