import { NextRequest, NextResponse } from "next/server";
import axios from "axios";

export async function POST(request: NextRequest) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken || process.env.TELEGRAM_BOT_WEBHOOK_ENABLED !== "true") {
      return NextResponse.json({ ok: true, disabled: true });
    }

    const update = await request.json().catch(() => null);
    const response = NextResponse.json({ ok: true });

    const chatId = update?.message?.chat?.id;
    const text = update?.message?.text;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";

    if (chatId) {
      const replyText =
        text === "/start"
          ? appUrl
            ? `سلام! فروشگاه Artmanshoes به‌صورت وب‌اپ مستقل فعال است:\n${appUrl}`
            : "سلام! فروشگاه Artmanshoes به‌صورت وب‌اپ مستقل فعال است."
          : "برای ورود به فروشگاه از لینک مستقیم وب‌سایت استفاده کنید.";

      axios
        .post(
          `https://api.telegram.org/bot${botToken}/sendMessage`,
          {
            chat_id: chatId,
            text: replyText,
          },
          { timeout: 5_000 },
        )
        .catch(() => {});
    }

    return response;
  } catch (err: unknown) {
    console.error(
      "❌ Bot handler fatal error:",
      err instanceof Error ? err.message : "unknown",
    );
    return NextResponse.json({ ok: true });
  }
}

export const dynamic = "force-dynamic";
