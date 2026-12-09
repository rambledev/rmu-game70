-- CreateEnum
CREATE TYPE "CompetitionFormat" AS ENUM ('KNOCKOUT', 'ROUND_ROBIN', 'GROUP_KNOCKOUT', 'RANKING', 'MANUAL');

-- CreateEnum
CREATE TYPE "StageKind" AS ENUM ('GROUP', 'KNOCKOUT', 'RANKING', 'CUSTOM');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MatchSlot" AS ENUM ('HOME', 'AWAY');

-- AlterTable
ALTER TABLE "Sport" ADD COLUMN     "competitionFormats" "CompetitionFormat"[] DEFAULT ARRAY['MANUAL']::"CompetitionFormat"[];

-- CreateTable
CREATE TABLE "Competition" (
    "id" UUID NOT NULL,
    "sportEventId" UUID NOT NULL,
    "format" "CompetitionFormat" NOT NULL,
    "groupCount" INTEGER,
    "advancePerGroup" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Competition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitionStage" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "kind" "StageKind" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "scheduledAt" TIMESTAMP(3),
    "venue" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitionStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageParticipant" (
    "id" UUID NOT NULL,
    "stageId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "seed" INTEGER NOT NULL,
    "rank" INTEGER,
    "score" VARCHAR(50),

    CONSTRAINT "StageParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "stageId" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "matchNo" INTEGER NOT NULL,
    "homeEntryId" UUID,
    "awayEntryId" UUID,
    "homeLabel" VARCHAR(100),
    "awayLabel" VARCHAR(100),
    "nextMatchId" UUID,
    "nextSlot" "MatchSlot",
    "scheduledAt" TIMESTAMP(3),
    "venue" VARCHAR(200),
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "isBye" BOOLEAN NOT NULL DEFAULT false,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "winnerEntryId" UUID,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Competition_sportEventId_key" ON "Competition"("sportEventId");

-- CreateIndex
CREATE INDEX "CompetitionStage_competitionId_sortOrder_idx" ON "CompetitionStage"("competitionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "StageParticipant_stageId_entryId_key" ON "StageParticipant"("stageId", "entryId");

-- CreateIndex
CREATE INDEX "Match_competitionId_round_idx" ON "Match"("competitionId", "round");

-- CreateIndex
CREATE INDEX "Match_stageId_idx" ON "Match"("stageId");

-- CreateIndex
CREATE INDEX "Match_scheduledAt_idx" ON "Match"("scheduledAt");

-- AddForeignKey
ALTER TABLE "Competition" ADD CONSTRAINT "Competition_sportEventId_fkey" FOREIGN KEY ("sportEventId") REFERENCES "SportEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitionStage" ADD CONSTRAINT "CompetitionStage_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageParticipant" ADD CONSTRAINT "StageParticipant_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CompetitionStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageParticipant" ADD CONSTRAINT "StageParticipant_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "UniversitySportEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CompetitionStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_homeEntryId_fkey" FOREIGN KEY ("homeEntryId") REFERENCES "UniversitySportEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_awayEntryId_fkey" FOREIGN KEY ("awayEntryId") REFERENCES "UniversitySportEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_winnerEntryId_fkey" FOREIGN KEY ("winnerEntryId") REFERENCES "UniversitySportEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_nextMatchId_fkey" FOREIGN KEY ("nextMatchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;
