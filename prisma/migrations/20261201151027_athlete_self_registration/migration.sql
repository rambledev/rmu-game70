-- AlterEnum
ALTER TYPE "DocumentType" ADD VALUE 'PERSONNEL_PROOF';

-- AlterEnum
ALTER TYPE "ReviewStatus" ADD VALUE 'APPLIED';

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "consentAt" TIMESTAMP(3),
ADD COLUMN     "consentVersion" VARCHAR(32);

-- AlterTable
ALTER TABLE "University" ADD COLUMN     "registrationLinkOpen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "registrationToken" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "University_registrationToken_key" ON "University"("registrationToken");
