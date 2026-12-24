import { NextRequest, NextResponse } from "next/server";
import { successResponse } from "@/lib/apiResponse";
import { requireAuth } from "@/lib/auth-guard";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB raw (~2.67MB base64, safely under Vercel 4.5MB limit)

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function matchesImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/png":
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case "image/gif": {
      const header = buf.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp": {
      const riff = buf.subarray(0, 4).toString("ascii");
      const webp = buf.subarray(8, 12).toString("ascii");
      return riff === "RIFF" && webp === "WEBP";
    }
    default:
      return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const authReq = await requireAuth(request, true);
    if (!authReq) {
      console.warn("❌ Unauthorized upload attempt");
      return NextResponse.json(
        { success: false, error: "دسترسی غیرمجاز - فقط مدیر می‌تواند تصویر بارگذاری کند" },
        { status: 401 },
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get("image");

    if (!(rawFile instanceof File) || rawFile.size === 0) {
      return NextResponse.json(
        { success: false, error: "هیچ فایلی ارسال نشده است" },
        { status: 400 },
      );
    }

    const mimeType = rawFile.type.toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          success: false,
          error: "فقط تصاویر JPEG، PNG، WebP یا GIF مجاز هستند",
        },
        { status: 400 },
      );
    }

    if (rawFile.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "حجم فایل نباید بیشتر از ۲ مگابایت باشد",
        },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    if (!matchesImageMagicBytes(buffer, mimeType)) {
      return NextResponse.json(
        {
          success: false,
          error: "محتوای فایل با فرمت تصویر انتخاب‌شده مطابقت ندارد",
        },
        { status: 400 },
      );
    }

    const base64 = buffer.toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64}`;

    return successResponse({
      imageUrl: dataUrl,
      message: "تصویر با موفقیت بارگذاری شد",
    });
  } catch (error: unknown) {
    console.error("❌ Upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "خطا در بارگذاری فایل",
        message: error instanceof Error ? error.message : "خطای نامشخص",
      },
      { status: 500 },
    );
  }
}
