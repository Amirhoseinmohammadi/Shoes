import { validCartons, cartonRows } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import { DiscountType, VariantAvailability } from "@prisma/client";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";

function parseDiscountFields(data: any) {
  const discountType = data.discountType
    ? (String(data.discountType) as DiscountType)
    : null;
  if (discountType && !Object.values(DiscountType).includes(discountType)) {
    return { error: "نوع تخفیف نامعتبر است" };
  }

  const discountValue =
    data.discountValue !== undefined &&
    data.discountValue !== null &&
    data.discountValue !== ""
      ? Number(data.discountValue)
      : null;

  if (discountValue !== null && (!Number.isFinite(discountValue) || discountValue < 0)) {
    return { error: "مقدار تخفیف نمی‌تواند منفی باشد" };
  }
  if (discountType === "PERCENT" && discountValue !== null && discountValue > 100) {
    return { error: "تخفیف درصدی نمی‌تواند بیشتر از ۱۰۰ باشد" };
  }

  const discountStartsAt = data.discountStartsAt
    ? new Date(data.discountStartsAt)
    : null;
  const discountEndsAt = data.discountEndsAt ? new Date(data.discountEndsAt) : null;

  if (discountStartsAt && Number.isNaN(discountStartsAt.getTime())) {
    return { error: "تاریخ شروع تخفیف نامعتبر است" };
  }
  if (discountEndsAt && Number.isNaN(discountEndsAt.getTime())) {
    return { error: "تاریخ پایان تخفیف نامعتبر است" };
  }
  if (discountStartsAt && discountEndsAt && discountEndsAt < discountStartsAt) {
    return { error: "تاریخ پایان تخفیف باید بعد از تاریخ شروع باشد" };
  }

  return {
    discountType: discountValue && discountValue > 0 ? discountType : null,
    discountValue: discountValue && discountValue > 0 ? discountValue : null,
    discountStartsAt,
    discountEndsAt,
  };
}

export async function GET(req: NextRequest, context: any) {
  try {
    const authReq = await requireAuth(req, true);
    if (!authReq) {
      return NextResponse.json(
        { error: "Unauthorized - admin access required" },
        { status: 401 },
      );
    }

    const id = (await context.params).id as string;
    const numericId = Number(id);

    if (isNaN(numericId) || numericId <= 0) {
      return NextResponse.json(
        { error: "شناسه محصول نامعتبر است" },
        { status: 400 },
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: numericId },
      include: {
        variants: {
          include: {
            images: true,
            sizes: true,
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "محصول یافت نشد" }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("❌ خطا در دریافت محصول:", error);
    return NextResponse.json({ error: "خطا در دریافت محصول" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: any) {
  try {
    const authReq = await requireAuth(req, true);
    if (!authReq) {
      return NextResponse.json(
        { error: "Unauthorized - admin access required" },
        { status: 401 },
      );
    }

    const id = (await context.params).id as string;
    const numericId = Number(id);
    const data = await req.json();

    if (isNaN(numericId) || numericId <= 0) {
      return NextResponse.json(
        { error: "شناسه محصول نامعتبر است" },
        { status: 400 },
      );
    }

    if (!data.name || !data.brand || data.price === undefined || !data.variants) {
      return NextResponse.json(
        { error: "تمام فیلدهای ضروری را پر کنید" },
        { status: 400 },
      );
    }

    const numericPrice = Number(data.price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return errorResponse("قیمت باید بیشتر از صفر باشد", 400);
    }

    const discount = parseDiscountFields(data);
    if ("error" in discount && discount.error) {
      return errorResponse(discount.error, 400);
    }

    if (!Array.isArray(data.variants) || data.variants.length === 0) {
      return errorResponse("حداقل یک واریانت الزامی است", 400);
    }

    const seenColors = new Set<string>();
    for (const v of data.variants) {
      const color = typeof v?.color === "string" ? v.color.trim() : "";
      if (!color || !validCartons(v.sizes)) {
        return errorResponse("ترکیب یا موجودی کارتن نامعتبر است", 400);
      }
      const key = color.toLowerCase();
      if (seenColors.has(key)) {
        return errorResponse(`رنگ تکراری «${color}» مجاز نیست`, 400);
      }
      seenColors.add(key);

      const validImages = Array.isArray(v.images)
        ? v.images.filter(
            (img: any) => typeof img?.url === "string" && img.url.trim().length > 0,
          )
        : [];
      if (validImages.length === 0) {
        return errorResponse("هر واریانت باید نام رنگ و حداقل یک تصویر داشته باشد", 400);
      }

      const status = (v.availabilityStatus ?? "AVAILABLE") as VariantAvailability;
      if (!Object.values(VariantAvailability).includes(status)) {
        return errorResponse("وضعیت موجودی تنوع نامعتبر است", 400);
      }

      if (v.allowPresale === true && !String(v.presaleLeadTime ?? "").trim()) {
        return errorResponse("برای فعال‌سازی پیش‌فروش، زمان تحویل الزامی است", 400);
      }
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id: numericId },
    });

    if (!existingProduct) {
      return NextResponse.json({ error: "محصول یافت نشد" }, { status: 404 });
    }

    const updatedProduct = await prisma.$transaction(async (tx) => {
      const existing = await tx.variant.findMany({
        where: { productId: numericId },
        include: { sizes: true },
      });
      const keptVariants: number[] = [];
      for (const draft of data.variants) {
        const previous = existing.find((v) => v.id === draft.id);
        const color = draft.color.trim();
        const availabilityStatus =
          (draft.availabilityStatus as VariantAvailability) ||
          VariantAvailability.AVAILABLE;
        const allowPresale = Boolean(draft.allowPresale);
        const presaleLeadTime =
          typeof draft.presaleLeadTime === "string" &&
          draft.presaleLeadTime.trim()
            ? draft.presaleLeadTime.trim()
            : null;

        const variant = previous
          ? await tx.variant.update({
              where: { id: previous.id },
              data: {
                color,
                availabilityStatus,
                allowPresale,
                presaleLeadTime,
              },
            })
          : await tx.variant.create({
              data: {
                color,
                availabilityStatus,
                allowPresale,
                presaleLeadTime,
                productId: numericId,
              },
            });
        keptVariants.push(variant.id);
        await tx.variantImage.deleteMany({ where: { variantId: variant.id } });
        const validImages = (Array.isArray(draft.images) ? draft.images : [])
          .filter(
            (image: { url?: string }) =>
              typeof image?.url === "string" && image.url.trim().length > 0,
          )
          .map((image: { url: string }) => ({
            url: image.url.trim(),
            variantId: variant.id,
          }));
        await tx.variantImage.createMany({
          data: validImages,
        });
        const keptSizes: number[] = [];
        for (const row of cartonRows(draft.sizes)) {
          const old = previous?.sizes.find((size) => size.size === row.size);
          const saved = old
            ? await tx.size.update({ where: { id: old.id }, data: row })
            : await tx.size.create({ data: { ...row, variantId: variant.id } });
          keptSizes.push(saved.id);
        }
        await tx.cartItem.updateMany({
          where: { sizeId: { in: keptSizes } },
          data: { color },
        });
        await tx.size.deleteMany({
          where: { variantId: variant.id, id: { notIn: keptSizes } },
        });
      }
      await tx.variant.deleteMany({
        where: { productId: numericId, id: { notIn: keptVariants } },
      });
      const firstVariantImage =
        data.variants
          .flatMap((v: any) => (Array.isArray(v.images) ? v.images : []))
          .find((img: any) => typeof img?.url === "string" && img.url.trim())
          ?.url?.trim() || "";
      const product = await tx.product.update({
        where: { id: numericId },
        data: {
          name: data.name.trim(),
          brand: data.brand.trim(),
          description: data.description?.trim() || "",
          price: numericPrice,
          image: firstVariantImage || existingProduct.image,
          discountType: discount.discountType,
          discountValue: discount.discountValue,
          discountStartsAt: discount.discountStartsAt,
          discountEndsAt: discount.discountEndsAt,
          category: data.category?.trim() || null,
          subCategory: data.subCategory?.trim() || null,
          isActive:
            typeof data.isActive === "boolean"
              ? data.isActive
              : existingProduct.isActive,
        },
        include: {
          variants: {
            include: {
              images: true,
              sizes: true,
            },
          },
        },
      });

      return product;
    });

    return successResponse({
      message: "محصول با موفقیت بروزرسانی شد",
      product: updatedProduct,
    });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return errorResponse("محصولی با این نام قبلاً وجود دارد", 400);
    }
    console.error("❌ خطا در ویرایش محصول:", error);
    return NextResponse.json(
      {
        error: "خطا در ویرایش محصول",
        message: error.message || "خطای نامشخص",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest, context: any) {
  try {
    const authReq = await requireAuth(req, true);
    if (!authReq) {
      return NextResponse.json(
        { error: "Unauthorized - admin access required" },
        { status: 401 },
      );
    }

    const id = (await context.params).id as string;
    const numericId = Number(id);

    if (isNaN(numericId) || numericId <= 0) {
      return NextResponse.json(
        { error: "شناسه محصول نامعتبر است" },
        { status: 400 },
      );
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id: numericId },
    });

    if (!existingProduct) {
      return NextResponse.json({ error: "محصول یافت نشد" }, { status: 404 });
    }

    await prisma.product.delete({
      where: { id: numericId },
    });

    return successResponse({ message: "محصول با موفقیت حذف شد" });
  } catch (error: any) {
    if (error?.code === "P2003") {
      return NextResponse.json(
        {
          error:
            "این محصول در سفارش‌های ثبت‌شده استفاده شده و قابل حذف نیست؛ می‌توانید آن را غیرفعال کنید.",
        },
        { status: 409 },
      );
    }
    console.error("❌ خطا در حذف محصول:", error);
    return NextResponse.json(
      {
        error: "خطا در حذف محصول",
        message: error.message || "خطای نامشخص",
      },
      { status: 500 },
    );
  }
}
