-- Typo-tolerant search needs trigram matching.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "ProductCondition" AS ENUM ('NEW', 'USED');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "seoText" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "condition" "ProductCondition" NOT NULL DEFAULT 'NEW',
ADD COLUMN     "searchText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "soldCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "videoUrl" TEXT;

-- CreateTable
CREATE TABLE "ReviewImage" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ReviewImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewVote" (
    "reviewId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReviewVote_pkey" PRIMARY KEY ("reviewId","visitorId")
);

-- CreateIndex
CREATE INDEX "ReviewImage_reviewId_sortOrder_idx" ON "ReviewImage"("reviewId", "sortOrder");

-- CreateIndex
CREATE INDEX "Product_searchText_idx" ON "Product" USING GIN ("searchText" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "ReviewImage" ADD CONSTRAINT "ReviewImage_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewVote" ADD CONSTRAINT "ReviewVote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Search text ------------------------------------------------------------------
-- "searchText" holds everything a customer might type: name, brand, category,
-- SKUs and part numbers (also without dashes) and the cars it fits.
-- Triggers keep it current whoever writes the data, so the app never sets it.

CREATE FUNCTION product_search_text(pid TEXT) RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT lower(concat_ws(' ',
    p."name", b."name", c."name",
    (SELECT string_agg(concat_ws(' ', v."sku", v."partNumber",
        regexp_replace(coalesce(v."partNumber", ''), '[^[:alnum:]]', '', 'g')), ' ')
       FROM "ProductVariant" v WHERE v."productId" = p."id"),
    (SELECT string_agg(DISTINCT mk."name" || ' ' || m."name", ' ')
       FROM "ProductCompatibility" pc
       JOIN "VehicleModel" m ON m."id" = pc."modelId"
       JOIN "VehicleMake" mk ON mk."id" = m."makeId"
      WHERE pc."productId" = p."id")))
  FROM "Product" p
  JOIN "Category" c ON c."id" = p."categoryId"
  LEFT JOIN "Brand" b ON b."id" = p."brandId"
  WHERE p."id" = pid
$$;

CREATE FUNCTION refresh_product_search(pid TEXT) RETURNS void LANGUAGE sql AS $$
  UPDATE "Product" SET "searchText" = coalesce(product_search_text(pid), '') WHERE "id" = pid
$$;

-- Fires only on the columns that feed the text, so its own update never loops.
CREATE FUNCTION product_search_on_product() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM refresh_product_search(NEW."id"); RETURN NULL; END $$;
CREATE TRIGGER product_search_insert AFTER INSERT ON "Product"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_product();
CREATE TRIGGER product_search_update AFTER UPDATE OF "name", "brandId", "categoryId" ON "Product"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_product();

-- Variants and compatibility rows each belong to one product.
CREATE FUNCTION product_search_on_child() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM refresh_product_search(OLD."productId"); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM refresh_product_search(NEW."productId"); END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER product_search_variant AFTER INSERT OR UPDATE OR DELETE ON "ProductVariant"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_child();
CREATE TRIGGER product_search_compatibility AFTER INSERT OR UPDATE OR DELETE ON "ProductCompatibility"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_child();

-- Renaming a brand, category or car updates every product that uses it.
CREATE FUNCTION product_search_on_rename() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'Brand' THEN
    PERFORM refresh_product_search(p."id") FROM "Product" p WHERE p."brandId" = NEW."id";
  ELSIF TG_TABLE_NAME = 'Category' THEN
    PERFORM refresh_product_search(p."id") FROM "Product" p WHERE p."categoryId" = NEW."id";
  ELSIF TG_TABLE_NAME = 'VehicleModel' THEN
    PERFORM refresh_product_search(x.pid) FROM (SELECT DISTINCT "productId" AS pid
      FROM "ProductCompatibility" WHERE "modelId" = NEW."id") x;
  ELSE
    PERFORM refresh_product_search(x.pid) FROM (SELECT DISTINCT pc."productId" AS pid
      FROM "ProductCompatibility" pc JOIN "VehicleModel" m ON m."id" = pc."modelId"
      WHERE m."makeId" = NEW."id") x;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER product_search_brand AFTER UPDATE OF "name" ON "Brand"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_rename();
CREATE TRIGGER product_search_category AFTER UPDATE OF "name" ON "Category"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_rename();
CREATE TRIGGER product_search_model AFTER UPDATE OF "name" ON "VehicleModel"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_rename();
CREATE TRIGGER product_search_make AFTER UPDATE OF "name" ON "VehicleMake"
  FOR EACH ROW EXECUTE FUNCTION product_search_on_rename();

-- Fill it for products that already exist.
SELECT refresh_product_search("id") FROM "Product";

-- Word search ("pads" also finds "pad"). Prisma cannot describe expression indexes.
CREATE INDEX "Product_searchText_fts_idx" ON "Product" USING GIN (to_tsvector('english', "searchText"));

ALTER TABLE "Product" ADD CONSTRAINT "Product_soldCount_not_negative" CHECK ("soldCount" >= 0);
ALTER TABLE "ReviewImage" ADD CONSTRAINT "ReviewImage_size_positive" CHECK ("width" > 0 AND "height" > 0);
