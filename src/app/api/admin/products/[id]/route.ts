import { validCartons, cartonRows } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  successResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { PrismaClient } from "@prisma/client";
import { requireAuth } from "@/lib/auth-guard";

const prisma = new PrismaClient();

// ⚠️ تعریف Interface RouteContext حذف شد.

// ⚠️ اصلاح: استفاده از 'any' برای آرگومان دوم برای نادیده گرفتن خطای Type کامپایلر
export async function GET(req: NextRequest, context: any) {
  try {
    // دسترسی به ID از طریق ساختار مورد انتظار { params: { id: string } }
    const id = (await context.params).id as string;
    const numericId = Number(id);

    // اعتبارسنجی اولیه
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

// ⚠️ اصلاح: استفاده از 'any' برای آرگومان دوم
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

    // اعتبارسنجی ID
    if (isNaN(numericId) || numericId <= 0) {
      return NextResponse.json(
        { error: "شناسه محصول نامعتبر است" },
        { status: 400 },
      );
    }

    if (!data.name || !data.brand || !data.price || !data.variants) {
      return NextResponse.json(
        { error: "تمام فیلدهای ضروری را پر کنید" },
        { status: 400 },
      );
    }

    if (!Array.isArray(data.variants) || data.variants.length === 0) {
      return NextResponse.json(
        { error: "حداقل یک واریانت الزامی است" },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(data.variants) ||
      !data.variants.length ||
      data.variants.some(
        (v: any) => !v?.color?.trim() || !validCartons(v.sizes),
      )
    )
      return errorResponse("ترکیب یا موجودی کارتن نامعتبر است", 400);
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
        const variant = previous
          ? await tx.variant.update({
              where: { id: previous.id },
              data: { color },
            })
          : await tx.variant.create({ data: { color, productId: numericId } });
        keptVariants.push(variant.id);
        await tx.variantImage.deleteMany({ where: { variantId: variant.id } });
        await tx.variantImage.createMany({
          data: draft.images.map((image: { url: string }) => ({
            url: image.url,
            variantId: variant.id,
          })),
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
      const product = await tx.product.update({
        where: { id: numericId },
        data: {
          name: data.name.trim(),
          brand: data.brand.trim(),
          description: data.description?.trim() || "",
          price: Number(data.price),
          category: data.category || null,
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

// ⚠️ اصلاح: استفاده از 'any' برای آرگومان دوم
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

    // اعتبارسنجی ID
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
