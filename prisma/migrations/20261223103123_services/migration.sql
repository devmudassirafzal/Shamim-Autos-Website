-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "addons" JSONB,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "oilPreference" TEXT,
ADD COLUMN     "products" TEXT,
ADD COLUMN     "reminderSentAt" TIMESTAMP(3),
ADD COLUMN     "serviceItem" TEXT;

-- AlterTable
ALTER TABLE "OilRecommendation" ADD COLUMN     "filterVariantId" TEXT;

-- AlterTable
ALTER TABLE "QuoteRequest" ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "measurements" TEXT,
ADD COLUMN     "preferredDate" DATE;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "bookable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "videoUrl" TEXT;

-- AlterTable
ALTER TABLE "ServicePackage" ADD COLUMN     "isPopular" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "oilBrands" TEXT[];

-- CreateTable
CREATE TABLE "ReferenceCounter" (
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "ReferenceCounter_pkey" PRIMARY KEY ("kind","year")
);

-- CreateTable
CREATE TABLE "ServiceOffering" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ServiceOffering_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceAddon" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pricePaisa" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ServiceAddon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceGalleryItem" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "beforeUrl" TEXT NOT NULL,
    "afterUrl" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ServiceGalleryItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ServiceOffering_serviceId_sortOrder_idx" ON "ServiceOffering"("serviceId", "sortOrder");

-- CreateIndex
CREATE INDEX "ServiceAddon_serviceId_sortOrder_idx" ON "ServiceAddon"("serviceId", "sortOrder");

-- CreateIndex
CREATE INDEX "ServiceGalleryItem_serviceId_sortOrder_idx" ON "ServiceGalleryItem"("serviceId", "sortOrder");

-- AddForeignKey
ALTER TABLE "ServiceOffering" ADD CONSTRAINT "ServiceOffering_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceAddon" ADD CONSTRAINT "ServiceAddon_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceGalleryItem" ADD CONSTRAINT "ServiceGalleryItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OilRecommendation" ADD CONSTRAINT "OilRecommendation_filterVariantId_fkey" FOREIGN KEY ("filterVariantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The service pages live at /services/turning and /services/decoration.
UPDATE "Service" SET "slug" = 'turning', "bookable" = false WHERE "slug" = 'turning-work';
UPDATE "Service" SET "slug" = 'decoration' WHERE "slug" = 'decoration-installation';
