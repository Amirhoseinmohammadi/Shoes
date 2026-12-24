import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  extractTelegramChatDisplayName,
  hashPairingToken,
  isTelegramWebhookEnabled,
  isValidNumericTelegramChatId,
  parseTelegramPairingCommand,
  sendPairingReplySafe,
  verifyTelegramWebhookSecret,
} from "@/lib/telegram-notifications";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (!isTelegramWebhookEnabled()) {
      return NextResponse.json({ ok: true, disabled: true });
    }

    // Fail-closed: webhook must have a configured secret and matching constant-time token.
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (!expectedSecret) {
      return NextResponse.json(
        { ok: false, error: "WEBHOOK_SECRET_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
    const receivedSecret = request.headers
      .get("x-telegram-bot-api-secret-token")
      ?.trim();
    if (!verifyTelegramWebhookSecret(receivedSecret, expectedSecret)) {
      return NextResponse.json(
        { ok: false, error: "INVALID_WEBHOOK_SECRET" },
        { status: 401 },
      );
    }

    const update = await request.json().catch(() => null);
    const message = update?.message ?? update?.edited_message ?? null;
    const chat = message?.chat ?? null;
    const rawChatId = chat?.id;
    const text =
      typeof message?.text === "string"
        ? message.text.trim().slice(0, 512)
        : "";

    if (!chat || !isValidNumericTelegramChatId(rawChatId)) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const chatId = String(rawChatId).trim();
    const chatType = typeof chat.type === "string" ? chat.type : "";
    const parsed = parseTelegramPairingCommand(text);

    if (parsed) {
      const tokenHash = hashPairingToken(parsed.code);
      const now = new Date();
      const pairing = await prisma.telegramPairingCode.findUnique({
        where: { tokenHash },
      });

      if (!pairing) {
        await sendPairingReplySafe(
          chatId,
          "کد اتصال معتبر نیست. لطفاً از پنل مدیریت کد جدید دریافت کنید.",
        );
        return NextResponse.json({ ok: true, pairing: "not_found" });
      }

      if (pairing.status === "CANCELLED") {
        await sendPairingReplySafe(
          chatId,
          "این کد اتصال لغو شده است. لطفاً کد جدید از پنل مدیریت بسازید.",
        );
        return NextResponse.json({ ok: true, pairing: "cancelled" });
      }

      if (pairing.status === "USED" || pairing.consumedAt) {
        await sendPairingReplySafe(
          chatId,
          "این کد اتصال قبلاً استفاده شده است (یک‌بارمصرف).",
        );
        return NextResponse.json({ ok: true, pairing: "already_used" });
      }

      if (pairing.expiresAt <= now || pairing.status === "EXPIRED") {
        await prisma.telegramPairingCode.updateMany({
          where: { id: pairing.id, status: "PENDING" },
          data: { status: "EXPIRED" },
        });
        await sendPairingReplySafe(
          chatId,
          "مهلت این کد اتصال به پایان رسیده است. لطفاً کد جدید بسازید.",
        );
        return NextResponse.json({ ok: true, pairing: "expired" });
      }

      // Enforce chat type matches pairing type (private vs group/supergroup)
      const isPrivateChat = chatType === "private";
      const isGroupChat = chatType === "group" || chatType === "supergroup";

      if (pairing.type === "PRIVATE" && !isPrivateChat) {
        await sendPairingReplySafe(
          chatId,
          "این کد مخصوص اتصال حساب خصوصی اپراتور است و باید در گفت‌وگوی خصوصی با ربات ارسال شود.",
        );
        return NextResponse.json({ ok: true, pairing: "type_mismatch" });
      }

      if (pairing.type === "GROUP" && !isGroupChat) {
        await sendPairingReplySafe(
          chatId,
          "این کد مخصوص اتصال گروه کاری است. ابتدا ربات را به گروه اضافه کنید و فرمان را در همان گروه بفرستید.",
        );
        return NextResponse.json({ ok: true, pairing: "type_mismatch" });
      }

      const displayName = extractTelegramChatDisplayName(chat);
      const username =
        typeof chat.username === "string" && chat.username.trim()
          ? chat.username.trim().replace(/^@+/, "").slice(0, 80)
          : null;

      const txResult = await prisma.$transaction(async (tx) => {
        const claimed = await tx.telegramPairingCode.updateMany({
          where: {
            id: pairing.id,
            status: "PENDING",
            consumedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            status: "USED",
            consumedAt: now,
          },
        });

        if (claimed.count === 0) {
          return null;
        }

        const existingDest = await tx.telegramDestination.findUnique({
          where: { chatId },
        });

        const destination = existingDest
          ? await tx.telegramDestination.update({
              where: { id: existingDest.id },
              data: {
                type: pairing.type,
                displayName,
                username,
                // Only keep APPROVED if it was already APPROVED; otherwise require admin approval.
                status:
                  existingDest.status === "APPROVED"
                    ? "APPROVED"
                    : "PENDING_APPROVAL",
                isActive:
                  existingDest.status === "APPROVED"
                    ? existingDest.isActive
                    : false,
              },
            })
          : await tx.telegramDestination.create({
              data: {
                type: pairing.type,
                chatId,
                displayName,
                username,
                status: "PENDING_APPROVAL",
                isActive: false,
              },
            });

        await tx.telegramPairingCode.update({
          where: { id: pairing.id },
          data: { resultingDestinationId: destination.id },
        });

        return destination;
      });

      if (!txResult) {
        return NextResponse.json({ ok: true, pairing: "already_used" });
      }

      const replyText =
        txResult.status === "APPROVED"
          ? `اطلاعات مقصد «${txResult.displayName}» در پنل آرتمان شوز به‌روزرسانی شد.`
          : `درخواست اتصال «${txResult.displayName}» ثبت شد و در انتظار تأیید نهایی مدیر در پنل است.`;
      await sendPairingReplySafe(chatId, replyText);

      return NextResponse.json({
        ok: true,
        pairing: "captured",
        destinationId: txResult.id,
        status: txResult.status,
      });
    }

    // Default polite reply for plain /start in private chat (no pairing token)
    if (chatType === "private" && text.startsWith("/start")) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "";
      const replyText = appUrl
        ? `سلام! ربات اعلان سفارش‌های آرتمان شوز فعال است. برای اتصال، از لینک یک‌بارمصرف پنل مدیریت استفاده کنید.\nوب‌سایت: ${appUrl}`
        : "سلام! ربات اعلان سفارش‌های آرتمان شوز فعال است. برای اتصال، از لینک یک‌بارمصرف پنل مدیریت استفاده کنید.";
      await sendPairingReplySafe(chatId, replyText);
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error(
      "❌ Bot handler fatal error:",
      err instanceof Error ? err.message : "unknown",
    );
    return NextResponse.json({ ok: true });
  }
}
