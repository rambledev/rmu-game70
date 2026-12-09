-- CreateTable
CREATE TABLE "CompetitionSeed" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CompetitionSeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompetitionSeed_competitionId_entryId_key" ON "CompetitionSeed"("competitionId", "entryId");

-- AddForeignKey
ALTER TABLE "CompetitionSeed" ADD CONSTRAINT "CompetitionSeed_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitionSeed" ADD CONSTRAINT "CompetitionSeed_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "UniversitySportEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
