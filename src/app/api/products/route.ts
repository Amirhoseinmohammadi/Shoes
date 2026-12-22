import { validCartons, cartonRows } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/apiResponse";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const category = url.searchParams.get("category")?.trim() || undefined;
    const subCategory = url.searchParams.get("subCategory")?.trim() || undefined;
    const page = parseInt(url.searchParams.get("page") || "1", 10);
    const limit = parseInt(url.searchParams.get("limit") || "50", 10);
    const skip = (page - 1) * limit;

    if (id) {
      const product = await prisma.product.findUnique({
        where: { id: parseInt(id, 10) },
        include: { variants: { include: { images: true, sizes: true } } },
      });

      if (!product) {
        return NextResponse.json(
          { error: "Product not found" },
          { status: 404 },
        );
      }

      return NextResponse.json(product, {
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=30",
        },
      });
    }

    const where: Record<string, unknown> = { isActive: true };
    if (category && category !== "all" && category !== "همه") {
      where.category = category;
    }
    if (subCategory && subCategory !== "all" && subCategory !== "همه") {
      where.subCategory = subCategory;
    }

    const products = await prisma.product.findMany({
      where,
      skip,
      take: limit,
      include: { variants: { include: { images: true, sizes: true } } },
      orderBy: { id: "desc" },
    });

    const total = await prisma.product.count({ where });

    return NextResponse.json({ data: products, pagination: { page, limit, total } });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    // Admin authentication
    const sessionUserId = await (await import("@/lib/session")).getSession().then(s => s?.userId);
    if (!sessionUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const adminUser = await prisma.user.findUnique({ where: { id: sessionUserId } });
    if (!adminUser || adminUser.telegramId !== process.env.ADMIN_TELEGRAM_ID) {
      return NextResponse.json({ error: "Forbidden - admin only" }, { status: 403 });
    }

    const body = await req.json();
    const { name, brand, price, image, variants } = body;

    if (!name || !brand || !price || !variants) {
      return NextResponse.json({ error: "Data missing" }, { status: 400 });
    }

    if (!Array.isArray(variants) || !variants.length || variants.some((v:any)=>!v?.color?.trim() || !validCartons(v.sizes))) return errorResponse("ترکیب یا موجودی کارتن نامعتبر است",400);
    const product = await prisma.product.create({
      data: {
        name,
        brand,
        price,
        image,
        variants: {
          create: variants.map((v: any) => ({
            color: v.color,
            images: { create: v.images.map((url: string) => ({ url })) },
            sizes: {
              create: cartonRows(v.sizes),
            },
          })),
        },
      },
      include: { variants: { include: { images: true, sizes: true } } },
    });

    return NextResponse.json(product);
  } catch (error) {
    console.error("POST /api/products error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
