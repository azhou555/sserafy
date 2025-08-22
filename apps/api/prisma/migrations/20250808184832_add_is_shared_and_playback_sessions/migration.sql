-- AlterTable
ALTER TABLE "public"."files" ADD COLUMN     "isShared" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "public"."favorite_tabs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "difficulty" INTEGER,
    "tabType" TEXT NOT NULL,
    "previewUrl" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "favorite_tabs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."playback_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fileId" TEXT,
    "externalTabId" TEXT,
    "provider" TEXT,
    "tabTitle" TEXT NOT NULL,
    "tabArtist" TEXT NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL,
    "timingCategory" TEXT NOT NULL,
    "avgTimingOffset" DOUBLE PRECISION NOT NULL,
    "totalNotesPlayed" INTEGER NOT NULL,
    "correctNotes" INTEGER NOT NULL,
    "incorrectNotes" INTEGER NOT NULL,
    "missedNotes" INTEGER NOT NULL,
    "mistakeTimestamps" JSONB NOT NULL DEFAULT '[]',
    "sessionDuration" INTEGER NOT NULL,
    "bpm" INTEGER,
    "practiceMode" TEXT NOT NULL,
    "difficulty" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "playback_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "favorite_tabs_userId_externalId_provider_key" ON "public"."favorite_tabs"("userId", "externalId", "provider");

-- AddForeignKey
ALTER TABLE "public"."favorite_tabs" ADD CONSTRAINT "favorite_tabs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."playback_sessions" ADD CONSTRAINT "playback_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
