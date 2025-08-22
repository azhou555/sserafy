/*
  Warnings:

  - You are about to drop the column `darkMode` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `defaultNotation` on the `users` table. All the data in the column will be lost.
  - You are about to drop the `refresh_tokens` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."refresh_tokens" DROP CONSTRAINT "refresh_tokens_userId_fkey";

-- AlterTable
ALTER TABLE "public"."users" DROP COLUMN "darkMode",
DROP COLUMN "defaultNotation",
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "plan" TEXT,
ADD COLUMN     "preferences" JSONB NOT NULL DEFAULT '{"darkMode": false, "defaultNotation": "both"}',
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "subscriptionStatus" TEXT,
ALTER COLUMN "provider" DROP NOT NULL,
ALTER COLUMN "provider" DROP DEFAULT;

-- DropTable
DROP TABLE "public"."refresh_tokens";
