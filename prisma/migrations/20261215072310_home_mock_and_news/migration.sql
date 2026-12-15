-- CreateEnum
CREATE TYPE "NewsCategory" AS ENUM ('PRESS', 'HIGHLIGHT', 'ANNOUNCEMENT');

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "isMock" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "isMock" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "isMock" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "News" (
    "id" UUID NOT NULL,
    "category" "NewsCategory" NOT NULL DEFAULT 'PRESS',
    "titleTh" VARCHAR(300) NOT NULL,
    "titleEn" VARCHAR(300),
    "leadTh" VARCHAR(1000) NOT NULL,
    "leadEn" VARCHAR(1000),
    "bodyTh" TEXT NOT NULL,
    "bodyEn" TEXT,
    "imageKey" VARCHAR(255),
    "imageMime" VARCHAR(64),
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isMock" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "News_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "News_publishedAt_idx" ON "News"("publishedAt");
