-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'PAYMENT_VERIFIED';

-- DropIndex
DROP INDEX "Customer_phone_key";

-- AlterTable
ALTER TABLE "Address" DROP COLUMN "area",
ADD COLUMN     "landmark" TEXT;

-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN     "perCustomerLimit" INTEGER;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "codFeePaisa" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "couponCode" TEXT,
ADD COLUMN     "maxDays" INTEGER,
ADD COLUMN     "minDays" INTEGER;

-- AlterTable
ALTER TABLE "OrderStatusHistory" ADD COLUMN     "actor" TEXT NOT NULL DEFAULT 'System';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ShippingRate" ADD COLUMN     "extraKgPaisa" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;

-- CreateTable
CREATE TABLE "OrderCounter" (
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "OrderCounter_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");


-- Rules Prisma's schema language cannot express.
-- The cash-on-delivery fee is now part of the total.
ALTER TABLE "Order" DROP CONSTRAINT "Order_total_adds_up";
ALTER TABLE "Order" ADD CONSTRAINT "Order_total_adds_up" CHECK (
  "subtotalPaisa" >= 0 AND "discountPaisa" >= 0 AND "discountPaisa" <= "subtotalPaisa"
  AND "shippingPaisa" >= 0 AND "codFeePaisa" >= 0
  AND "totalPaisa" = "subtotalPaisa" - "discountPaisa" + "shippingPaisa" + "codFeePaisa"
);
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_valid" CHECK (
  "value" >= 0 AND "usedCount" >= 0 AND ("type" <> 'PERCENT' OR "value" BETWEEN 1 AND 100)
);
ALTER TABLE "ShippingRate" ADD CONSTRAINT "ShippingRate_valid" CHECK (
  "pricePaisa" >= 0 AND "extraKgPaisa" >= 0 AND "minDays" >= 0 AND "maxDays" >= "minDays"
);

-- One guest record per phone number. People with an account have their own record.
CREATE UNIQUE INDEX "Customer_guest_phone" ON "Customer" ("phone") WHERE "userId" IS NULL;
