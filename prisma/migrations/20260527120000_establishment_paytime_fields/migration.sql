-- AlterTable
ALTER TABLE "Establishment"
ADD COLUMN "paytimeId" INTEGER,
ADD COLUMN "paytimeRisk" TEXT,
ADD COLUMN "paytimeStatus" TEXT,
ADD COLUMN "paytimeCategory" TEXT,
ADD COLUMN "paytimeSyncedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Establishment_paytimeId_key" ON "Establishment"("paytimeId");
