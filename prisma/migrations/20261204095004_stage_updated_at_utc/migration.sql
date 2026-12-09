-- The column default (CURRENT_TIMESTAMP) is server-local time while Prisma writes UTC;
-- reset existing rows so the live page change marker (max updatedAt) is not stuck in the future.
UPDATE "CompetitionStage" SET "updatedAt" = "createdAt";
