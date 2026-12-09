-- CreateEnum
CREATE TYPE "MatchResultStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'REVISION_REQUIRED', 'APPROVED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MatchResultMediaKind" AS ENUM ('PHOTO', 'GRAPHIC');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'RESULT_EDITOR';

-- CreateTable
CREATE TABLE "MatchResult" (
    "id" UUID NOT NULL,
    "matchId" UUID,
    "stageId" UUID,
    "status" "MatchResultStatus" NOT NULL DEFAULT 'DRAFT',
    "headline" VARCHAR(120),
    "caption" VARCHAR(1000),
    "scoreSnapshot" JSONB NOT NULL,
    "scoreChanged" BOOLEAN NOT NULL DEFAULT false,
    "reviewNote" VARCHAR(1000),
    "createdById" UUID,
    "approvedById" UUID,
    "approvedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchResultMedia" (
    "id" UUID NOT NULL,
    "resultId" UUID NOT NULL,
    "kind" "MatchResultMediaKind" NOT NULL,
    "variant" VARCHAR(20) NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "storageKey" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchResultMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MatchResult_matchId_key" ON "MatchResult"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchResult_stageId_key" ON "MatchResult"("stageId");

-- CreateIndex
CREATE INDEX "MatchResult_status_updatedAt_idx" ON "MatchResult"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "MatchResultMedia_storageKey_key" ON "MatchResultMedia"("storageKey");

-- CreateIndex
CREATE INDEX "MatchResultMedia_resultId_kind_idx" ON "MatchResultMedia"("resultId", "kind");

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CompetitionStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResultMedia" ADD CONSTRAINT "MatchResultMedia_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "MatchResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;
