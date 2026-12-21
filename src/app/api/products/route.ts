import { validCartons, cartonRows } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse, successResponse, unauthorizedResponse } from "@/lib/apiResponse";
import { PrismaClient } from "@prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

const prisma = global.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") global.prisma = prisma;

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const page = parseInt(url.searchParams.get("page") || "1", 10);
    const limit = parseInt(url.searchParams.get("limit") || "20", 10);
    const skip = (page - 1) * limit;

    if (id) {
      const product = await prisma.product.findUnique({
        where: { id: parseInt(id) },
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

    const products = await prisma.product.findMany({
      skip,
      take: limit,
      include: { variants: { include: { images: true, sizes: true } } },
    });

    const total = await prisma.product.count();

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
