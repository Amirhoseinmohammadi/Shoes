import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import shoesData from "../src/components/Products/shoesData.js";

const prisma = new PrismaClient();

function validMix(sizes) {
  return (
    Array.isArray(sizes) &&
    [10, 12].includes(sizes.length) &&
    sizes.every((size) => Number.isInteger(size) && size > 0 && size <= 60) &&
    new Set(sizes).size >= 2
  );
}

function cartonLabel(sizes) {
  const fa = (value) => value.toLocaleString("fa-IR");
  const counts = new Map();
  for (const size of sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
  const mix = [...counts]
    .sort(([a], [b]) => a - b)
    .map(([size, count]) => fa(size) + "×" + fa(count))
    .join("، ");
  return "کارتن " + fa(sizes.length) + " جفتی (" + mix + ")";
}

function mixKey(sizes) {
  return [...sizes].sort((a, b) => a - b).join(",");
}

async function main() {
  console.log("🌱 Seeding wholesale carton products only (preserving orders/users)...");

  for (const product of shoesData) {
    // Validate carton definitions and image paths before writing
    for (const variant of product.variants) {
      if (!Array.isArray(variant.cartons) || variant.cartons.length === 0) {
        throw new Error(`No cartons defined for ${product.name} / ${variant.color}`);
      }
      const seenKeys = new Set();
      for (const carton of variant.cartons) {
        if (!validMix(carton.pairSizes)) {
          throw new Error(`Invalid carton mix for ${product.name} / ${variant.color}`);
        }
        if (!Number.isSafeInteger(carton.stock) || carton.stock < 0) {
          throw new Error(`Invalid carton stock for ${product.name} / ${variant.color}`);
        }
        const key = mixKey(carton.pairSizes);
        if (seenKeys.has(key)) {
          throw new Error(`Duplicate carton mix for ${product.name} / ${variant.color}`);
        }
        seenKeys.add(key);
      }
      for (const url of variant.images) {
        const diskPath = path.join(process.cwd(), "public", url);
        if (!fs.existsSync(diskPath)) {
          throw new Error(`Missing image file on disk: ${url}`);
        }
      }
    }

    const defaultImage = product.variants[0]?.images[0] || null;

    await prisma.$transaction(async (tx) => {
      const savedProduct = await tx.product.upsert({
        where: { name: product.name },
        update: {
          brand: product.brand,
          category: product.category || null,
          subCategory: product.subCategory || null,
          price: product.price,
          description: product.description || null,
          image: defaultImage,
          isActive: true,
        },
        create: {
          name: product.name,
          brand: product.brand,
          category: product.category || null,
          subCategory: product.subCategory || null,
          price: product.price,
          description: product.description || null,
          image: defaultImage,
          isActive: true,
        },
      });

      const existingVariants = await tx.variant.findMany({
        where: { productId: savedProduct.id },
        include: { images: true, sizes: true },
      });

      for (const vData of product.variants) {
        const existingVariant = existingVariants.find(
          (v) => v.color.trim() === vData.color.trim(),
        );

        const variant = existingVariant
          ? await tx.variant.update({
              where: { id: existingVariant.id },
              data: {
                color: vData.color,
                availabilityStatus: "AVAILABLE",
                allowPresale: false,
                presaleLeadTime: null,
              },
            })
          : await tx.variant.create({
              data: {
                productId: savedProduct.id,
                color: vData.color,
                availabilityStatus: "AVAILABLE",
                allowPresale: false,
                presaleLeadTime: null,
              },
            });

        // Sync images cleanly so broken filenames are fixed
        await tx.variantImage.deleteMany({ where: { variantId: variant.id } });
        await tx.variantImage.createMany({
          data: vData.images.map((url) => ({ variantId: variant.id, url })),
        });

        // Replace legacy empty-mix sizes or update matching carton rows safely
        const currentSizes = await tx.size.findMany({
          where: { variantId: variant.id },
        });
        const targetKeys = new Set(vData.cartons.map((c) => mixKey(c.pairSizes)));

        const toRemove = currentSizes.filter(
          (s) => !validMix(s.pairSizes) || !targetKeys.has(mixKey(s.pairSizes)),
        );
        if (toRemove.length > 0) {
          const removeIds = toRemove.map((s) => s.id);
          const referencedInCart = await tx.cartItem.count({
            where: { sizeId: { in: removeIds } },
          });
          if (referencedInCart === 0) {
            await tx.size.deleteMany({ where: { id: { in: removeIds } } });
          } else {
            await tx.size.updateMany({
              where: { id: { in: removeIds } },
              data: { stock: 0 },
            });
          }
        }

        const remainingSizes = await tx.size.findMany({
          where: { variantId: variant.id },
        });

        for (const carton of vData.cartons) {
          const label = cartonLabel(carton.pairSizes);
          const key = mixKey(carton.pairSizes);
          const match = remainingSizes.find(
            (s) => validMix(s.pairSizes) && mixKey(s.pairSizes) === key,
          );

          if (match) {
            await tx.size.update({
              where: { id: match.id },
              data: { size: label, pairSizes: carton.pairSizes, stock: carton.stock },
            });
          } else {
            await tx.size.create({
              data: {
                variantId: variant.id,
                size: label,
                pairSizes: carton.pairSizes,
                stock: carton.stock,
              },
            });
          }
        }
      }
    }, { timeout: 30000, maxWait: 10000 });

    console.log(`✅ Product seeded with wholesale cartons: ${product.name}`);
  }

  console.log("🎉 Wholesale carton seeding finished.");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
