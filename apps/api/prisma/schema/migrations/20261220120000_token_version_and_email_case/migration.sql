-- AlterTable
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Emails are now compared in lower case. An address that would clash with another account is left
-- as it is, for someone to sort out by hand.
UPDATE "User" AS u SET "email" = lower(u."email")
WHERE u."email" <> lower(u."email")
  AND NOT EXISTS (
    SELECT 1 FROM "User" AS o WHERE o."id" <> u."id" AND lower(o."email") = lower(u."email")
  );
