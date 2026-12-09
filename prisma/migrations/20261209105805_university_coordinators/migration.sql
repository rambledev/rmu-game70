-- CreateTable
CREATE TABLE "UniversityCoordinator" (
    "id" UUID NOT NULL,
    "universityId" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UniversityCoordinator_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UniversityCoordinator_email_key" ON "UniversityCoordinator"("email");

-- CreateIndex
CREATE INDEX "UniversityCoordinator_universityId_idx" ON "UniversityCoordinator"("universityId");

-- AddForeignKey
ALTER TABLE "UniversityCoordinator" ADD CONSTRAINT "UniversityCoordinator_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;
