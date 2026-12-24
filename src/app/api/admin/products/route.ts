import { validCartons, cartonRows } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import { DiscountType, VariantAvailability } from "@prisma/client";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { requireAuth } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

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

function validateVariantsPayload(variants: any[]) {
  if (!Array.isArray(variants) || variants.length === 0) {
    return "حداقل یک واریانت الزامی است";
  }

  const seenColors = new Set<string>();
  for (const v of variants) {
    const color = typeof v?.color === "string" ? v.color.trim() : "";
    if (!color || !validCartons(v.sizes)) {
      return "ترکیب یا موجودی کارتن نامعتبر است";
    }
    const key = color.toLowerCase();
    if (seenColors.has(key)) {
      return `رنگ تکراری «${color}» مجاز نیست`;
    }
    seenColors.add(key);

    const validImages = Array.isArray(v.images)
      ? v.images.filter(
          (img: any) => typeof img?.url === "string" && img.url.trim().length > 0,
        )
      : [];
    if (validImages.length === 0) {
      return "هر واریانت باید نام رنگ و حداقل یک تصویر داشته باشد";
    }

    const status = (v.availabilityStatus ?? "AVAILABLE") as VariantAvailability;
    if (!Object.values(VariantAvailability).includes(status)) {
      return "وضعیت موجودی تنوع نامعتبر است";
    }

    if (v.allowPresale === true && !String(v.presaleLeadTime ?? "").trim()) {
      return "برای فعال‌سازی پیش‌فروش، ثبت زمان تحویل الزامی است";
    }
  }

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const authReq = await requireAuth(request, true);
    if (!authReq) {
      return NextResponse.json(
        { error: "Unauthorized - admin access required" },
        { status: 401 },
      );
    }

    const products = await prisma.product.findMany({
      include: {
        variants: {
          include: {
            images: true,
            sizes: true,
          },
        },
      },
      orderBy: { id: "desc" },
    });

    const enrichedProducts = products.map((product) => {
      const firstVariantImage =
        product.variants
          .flatMap((v) => v.images)
          .find((img) => Boolean(img?.url?.trim()))?.url || "";
      const totalStock = product.variants.reduce(
        (sum, v) =>
          sum +
          v.sizes.reduce(
            (s, sz) => s + (Number.isFinite(sz.stock) ? sz.stock : 0),
            0,
          ),
        0,
      );
      return {
        ...product,
        image: product.image?.trim() || firstVariantImage,
        stock: totalStock,
      };
    });

    return NextResponse.json(enrichedProducts);
  } catch (error) {
    console.error("❌ Error fetching products:", error);
    return NextResponse.json(
      { error: "خطا در دریافت محصولات" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authReq = await requireAuth(request, true);
    if (!authReq) {
      return NextResponse.json(
        { error: "Unauthorized - admin access required" },
        { status: 401 },
      );
    }

    const data = await request.json();

    if (!data.name || !data.brand || data.price === undefined || !data.variants) {
      return NextResponse.json(
        {
          error: "تمام فیلدهای ضروری را پر کنید",
          required: ["name", "brand", "price", "variants"],
        },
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

    const variantErr = validateVariantsPayload(data.variants);
    if (variantErr) {
      return errorResponse(variantErr, 400);
    }

    const existingProduct = await prisma.product.findUnique({
      where: { name: data.name.trim() },
    });

    if (existingProduct) {
      return NextResponse.json(
        { error: "محصولی با این نام قبلاً وجود دارد" },
        { status: 400 },
      );
    }

    const product = await prisma.product.create({
      data: {
        name: data.name.trim(),
        brand: data.brand.trim(),
        description: data.description?.trim() || "",
        price: numericPrice,
        discountType: discount.discountType,
        discountValue: discount.discountValue,
        discountStartsAt: discount.discountStartsAt,
        discountEndsAt: discount.discountEndsAt,
        category: data.category?.trim() || null,
        subCategory: data.subCategory?.trim() || null,
        isActive: typeof data.isActive === "boolean" ? data.isActive : true,
        image:
          data.image?.trim() ||
          data.variants
            ?.flatMap((v: any) => (Array.isArray(v.images) ? v.images : []))
            ?.find((img: any) => typeof img?.url === "string" && img.url.trim())
            ?.url ||
          "",
        variants: {
          create: data.variants.map((variant: any) => ({
            color: variant.color.trim(),
            availabilityStatus:
              (variant.availabilityStatus as VariantAvailability) ||
              VariantAvailability.AVAILABLE,
            allowPresale: Boolean(variant.allowPresale),
            presaleLeadTime:
              typeof variant.presaleLeadTime === "string" &&
              variant.presaleLeadTime.trim()
                ? variant.presaleLeadTime.trim()
                : null,
            images: {
              create: variant.images
                .filter((img: any) => img.url)
                .map((image: any) => ({ url: image.url })),
            },
            sizes: {
              create: cartonRows(variant.sizes),
            },
          })),
        },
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

    return successResponse({ message: "محصول با موفقیت ایجاد شد", product });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "محصولی با این نام قبلاً وجود دارد" },
        { status: 400 },
      );
    }
    console.error("❌ Error creating product:", error);
    return NextResponse.json(
      {
        error: "خطا در ایجاد محصول",
        message: error.message || "خطای نامشخص",
      },
      { status: 500 },
    );
  }
}
