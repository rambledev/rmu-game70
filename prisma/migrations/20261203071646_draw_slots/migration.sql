-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "awaySlotId" UUID,
ADD COLUMN     "homeSlotId" UUID;

-- AlterTable (code added nullable first so existing rows can be backfilled)
ALTER TABLE "StageParticipant" ADD COLUMN     "code" VARCHAR(8),
ADD COLUMN     "drawnAt" TIMESTAMP(3),
ALTER COLUMN "entryId" DROP NOT NULL;

-- Backfill: group stages named "สาย X" get codes X1, X2…; other stages use the seed number.
UPDATE "StageParticipant" p
SET "code" = CASE WHEN s."name" ~ '^สาย [A-P]$' THEN right(s."name", 1) || p."seed"::text ELSE p."seed"::text END,
    "drawnAt" = CASE WHEN p."entryId" IS NOT NULL THEN CURRENT_TIMESTAMP ELSE NULL END
FROM "CompetitionStage" s
WHERE s."id" = p."stageId";

ALTER TABLE "StageParticipant" ALTER COLUMN "code" SET NOT NULL;

-- Link existing fixtures to the slots of their own stage.
UPDATE "Match" m SET "homeSlotId" = p."id" FROM "StageParticipant" p WHERE p."stageId" = m."stageId" AND p."entryId" = m."homeEntryId";
UPDATE "Match" m SET "awaySlotId" = p."id" FROM "StageParticipant" p WHERE p."stageId" = m."stageId" AND p."entryId" = m."awayEntryId";

-- Knockout placeholders "ที่ 1 สาย A" → "A1".
UPDATE "Match" SET "homeLabel" = substring("homeLabel" from 'สาย ([A-P])$') || substring("homeLabel" from '^ที่ ([0-9]+)') WHERE "homeLabel" ~ '^ที่ [0-9]+ สาย [A-P]$';
UPDATE "Match" SET "awayLabel" = substring("awayLabel" from 'สาย ([A-P])$') || substring("awayLabel" from '^ที่ ([0-9]+)') WHERE "awayLabel" ~ '^ที่ [0-9]+ สาย [A-P]$';

-- CreateIndex
CREATE UNIQUE INDEX "StageParticipant_stageId_code_key" ON "StageParticipant"("stageId", "code");

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_homeSlotId_fkey" FOREIGN KEY ("homeSlotId") REFERENCES "StageParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_awaySlotId_fkey" FOREIGN KEY ("awaySlotId") REFERENCES "StageParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
