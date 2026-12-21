-- Existing single-size inventory keeps an empty carton composition.
ALTER TABLE "sizes" ADD COLUMN "pairSizes" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
