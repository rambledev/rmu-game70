-- CreateTable
CREATE TABLE "ShortNote" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "content" VARCHAR(5000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShortNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShortNote_userId_updatedAt_idx" ON "ShortNote"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "ShortNote" ADD CONSTRAINT "ShortNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
