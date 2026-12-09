-- CreateEnum
CREATE TYPE "ScoringType" AS ENUM ('GOALS', 'SETS', 'POINTS', 'HALF_POINTS', 'RANK_LOW', 'RANK_HIGH');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'LIVESCORE';

-- AlterTable
ALTER TABLE "CompetitionStage" ADD COLUMN     "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "scoreDetail" JSONB;

-- AlterTable
ALTER TABLE "SportEvent" ADD COLUMN     "scoringType" "ScoringType" NOT NULL DEFAULT 'POINTS';

-- CreateTable
CREATE TABLE "LivescoreAssignment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sportEventId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LivescoreAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LivescoreAssignment_sportEventId_idx" ON "LivescoreAssignment"("sportEventId");

-- CreateIndex
CREATE UNIQUE INDEX "LivescoreAssignment_userId_sportEventId_key" ON "LivescoreAssignment"("userId", "sportEventId");

-- AddForeignKey
ALTER TABLE "LivescoreAssignment" ADD CONSTRAINT "LivescoreAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LivescoreAssignment" ADD CONSTRAINT "LivescoreAssignment_sportEventId_fkey" FOREIGN KEY ("sportEventId") REFERENCES "SportEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: scoring type per sport (mirrors SPORT_SCORING_TYPES in prisma/seed-data.ts)
UPDATE "SportEvent" e SET "scoringType" = CASE
  WHEN s.code IN ('SP001','SP002','SP007','SP018') THEN 'GOALS'::"ScoringType"
  WHEN s.code IN ('SP003','SP005','SP006','SP008','SP009','SP013','SP015') THEN 'SETS'::"ScoringType"
  WHEN s.code IN ('SP011','SP012') THEN 'HALF_POINTS'::"ScoringType"
  WHEN s.code = 'SP014' THEN 'RANK_LOW'::"ScoringType"
  WHEN s.code IN ('SP016','SP019','SP020','SP021') THEN 'RANK_HIGH'::"ScoringType"
  WHEN s.code = 'SP017' AND e."nameTh" LIKE '%วิ่ง%' THEN 'RANK_LOW'::"ScoringType"
  WHEN s.code = 'SP017' THEN 'SETS'::"ScoringType"
  ELSE 'POINTS'::"ScoringType" END
FROM "Sport" s WHERE s.id = e."sportId";
