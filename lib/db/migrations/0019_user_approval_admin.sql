-- User approval gate + platform admin role
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "isApproved" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "isAdmin" boolean NOT NULL DEFAULT false;

-- Existing registered accounts were already using the platform — keep them active.
UPDATE "User"
SET "isApproved" = true
WHERE email LIKE '%@%';

-- Bootstrap one platform admin when none exists yet (first real user).
UPDATE "User"
SET "isApproved" = true, "isAdmin" = true
WHERE id = (
  SELECT id FROM "User"
  WHERE email LIKE '%@%'
  ORDER BY id ASC
  LIMIT 1
)
AND NOT EXISTS (SELECT 1 FROM "User" WHERE "isAdmin" = true);
