-- CreateEnum
CREATE TYPE "MedalType" AS ENUM ('GOLD', 'SILVER', 'BRONZE');

-- CreateTable
CREATE TABLE "EventMedal" (
    "id" UUID NOT NULL,
    "sportEventId" UUID NOT NULL,
    "medal" "MedalType" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "universityId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventMedal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventMedal_universityId_idx" ON "EventMedal"("universityId");

-- CreateIndex
CREATE UNIQUE INDEX "EventMedal_sportEventId_medal_position_key" ON "EventMedal"("sportEventId", "medal", "position");

-- AddForeignKey
ALTER TABLE "EventMedal" ADD CONSTRAINT "EventMedal_sportEventId_fkey" FOREIGN KEY ("sportEventId") REFERENCES "SportEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventMedal" ADD CONSTRAINT "EventMedal_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
