-- F-12 Transaction editing and voiding (docs/sprints/sprint-3/F-12-edit-void.md §4).

-- AlterTable: null = active (BR-17). Every existing transaction stays active.
ALTER TABLE "Transaction" ADD COLUMN "voidedAt" TIMESTAMP(3);

-- AlterTable: last change time, kept by Prisma (@updatedAt). Existing rows were never edited, so it starts at createdAt.
ALTER TABLE "Transaction" ADD COLUMN "updatedAt" TIMESTAMP(3);
UPDATE "Transaction" SET "updatedAt" = "createdAt";
ALTER TABLE "Transaction" ALTER COLUMN "updatedAt" SET NOT NULL;
