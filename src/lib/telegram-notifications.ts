import crypto from "node:crypto";
import type {
  Prisma,
  TelegramDestinationType,
  TelegramNotificationStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DEFAULT_TELEGRAM_API_BASE = "https://api.telegram.org";
const DEFAULT_PAIRING_TTL_MINUTES = 15;
const DEFAULT_TIMEOUT_MS = 5_000;

export function getTelegramBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token ? token : null;
}

export function getTelegramBotUsername(): string | null {
  const raw = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!raw) return null;
  return raw.replace(/^@+/, "") || null;
}

export function isTelegramWebhookEnabled(): boolean {
  return process.env.TELEGRAM_BOT_WEBHOOK_ENABLED === "true";
}

export function getTelegramApiBaseUrl(): string {
  const raw = process.env.TELEGRAM_API_BASE_URL?.trim();
  if (!raw) return DEFAULT_TELEGRAM_API_BASE;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return DEFAULT_TELEGRAM_API_BASE;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return DEFAULT_TELEGRAM_API_BASE;
  }
}

export function isCustomTelegramApiBase(): boolean {
  return getTelegramApiBaseUrl() !== DEFAULT_TELEGRAM_API_BASE;
}

export function canSendTelegramMessages(): {
  allowed: boolean;
  reason?: string;
  code?: string;
} {
  if (!getTelegramBotToken()) {
    return {
      allowed: false,
      code: "BOT_TOKEN_MISSING",
      reason: "توکن ربات تلگرام (TELEGRAM_BOT_TOKEN) روی سرور تنظیم نشده است",
    };
  }

  // Safety gate: never call the real api.telegram.org unless explicitly enabled.
  if (
    !isCustomTelegramApiBase() &&
    process.env.TELEGRAM_REAL_SEND_ENABLED !== "true"
  ) {
    return {
      allowed: false,
      code: "REAL_SEND_DISABLED",
      reason:
        "ارسال واقعی به تلگرام غیرفعال است (برای فعال‌سازی، TELEGRAM_REAL_SEND_ENABLED=true تنظیم شود)",
    };
  }

  return { allowed: true };
}

export function getTelegramBotConfigStatus(botHandleFallback?: string | null) {
  const botUsername =
    getTelegramBotUsername() ||
    (botHandleFallback ? botHandleFallback.replace(/^@+/, "").trim() || null : null);
  return {
    tokenConfigured: Boolean(getTelegramBotToken()),
    webhookEnabled: isTelegramWebhookEnabled(),
    webhookSecretConfigured: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
    realSendEnabled: process.env.TELEGRAM_REAL_SEND_ENABLED === "true",
    usingCustomApiBase: isCustomTelegramApiBase(),
    botUsername,
  };
}

export function hashPairingToken(rawToken: string): string {
  const configured = (
    process.env.OTP_HASH_SECRET ||
    process.env.SESSION_SECRET ||
    ""
  ).trim();
  if (configured.length < 16 && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET or OTP_HASH_SECRET must be set (>= 16 chars)");
  }
  const pepper = configured || "dev-only-artman-pairing-pepper";
  return crypto
    .createHmac("sha256", pepper)
    .update(rawToken.trim())
    .digest("hex");
}

export function verifyTelegramWebhookSecret(
  received: string | null | undefined,
  expected: string,
): boolean {
  if (!received || !expected) return false;
  const a = crypto.createHash("sha256").update(received).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function maskTelegramChatId(chatId: string | null | undefined): string | null {
  if (!chatId) return null;
  return chatId.length > 4
    ? `${"•".repeat(Math.min(6, chatId.length - 4))}${chatId.slice(-4)}`
    : "••••";
}

export function sanitizeOrderNotification<
  T extends { destinationChatIdSnapshot?: string | null },
>(notification: T) {
  const { destinationChatIdSnapshot, ...rest } = notification;
  return {
    ...rest,
    destinationChatIdMasked: maskTelegramChatId(destinationChatIdSnapshot),
  };
}

export function generatePairingToken(type: TelegramDestinationType): {
  rawCode: string;
  tokenHash: string;
  codePrefix: string;
  expiresAt: Date;
} {
  const prefix = type === "PRIVATE" ? "conn" : "grp";
  const secret = crypto.randomBytes(8).toString("hex");
  const rawCode = `${prefix}_${secret}`;
  const ttlMinutes = Number(process.env.TELEGRAM_PAIRING_TTL_MINUTES || DEFAULT_PAIRING_TTL_MINUTES);
  const safeTtl =
    Number.isFinite(ttlMinutes) && ttlMinutes >= 1 && ttlMinutes <= 120
      ? ttlMinutes
      : DEFAULT_PAIRING_TTL_MINUTES;

  return {
    rawCode,
    tokenHash: hashPairingToken(rawCode),
    codePrefix: `${rawCode.slice(0, 9)}…`,
    expiresAt: new Date(Date.now() + safeTtl * 60_000),
  };
}

export function buildPairingInstructions(
  type: TelegramDestinationType,
  rawCode: string,
  botUsername: string | null,
) {
  if (type === "PRIVATE") {
    const cleanBot = botUsername?.replace(/^@+/, "").trim() || null;
    return {
      code: rawCode,
      command: `/start ${rawCode}`,
      deepLink: cleanBot ? `https://t.me/${cleanBot}?start=${rawCode}` : null,
    };
  }
  return {
    code: rawCode,
    command: `/connect ${rawCode}`,
    deepLink: null,
  };
}

export function parseTelegramPairingCommand(
  text: string | null | undefined,
): { kind: "PRIVATE" | "GROUP" | "ANY"; code: string } | null {
  if (!text || typeof text !== "string") return null;
  const trimmed = text.trim();

  // Private: /start conn_xxx or /start@BotName conn_xxx
  const startMatch = trimmed.match(/^\/start(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]{6,64})$/);
  if (startMatch) {
    const code = startMatch[1];
    if (code.startsWith("conn_")) return { kind: "PRIVATE", code };
    if (code.startsWith("grp_")) return { kind: "GROUP", code };
    return { kind: "ANY", code };
  }

  // Group: /connect grp_xxx or /connect@BotName grp_xxx
  const connectMatch = trimmed.match(/^\/connect(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]{6,64})$/);
  if (connectMatch) {
    const code = connectMatch[1];
    if (code.startsWith("grp_")) return { kind: "GROUP", code };
    if (code.startsWith("conn_")) return { kind: "PRIVATE", code };
    return { kind: "GROUP", code };
  }

  // Compact group: /connect_grp_xxx or /connect_grp_xxx@BotName
  const compactMatch = trimmed.match(/^\/connect_([A-Za-z0-9_-]{6,64})(?:@[A-Za-z0-9_]+)?$/);
  if (compactMatch) {
    const code = compactMatch[1];
    if (code.startsWith("grp_")) return { kind: "GROUP", code };
    if (code.startsWith("conn_")) return { kind: "PRIVATE", code };
    return { kind: "GROUP", code };
  }

  return null;
}

export function isValidNumericTelegramChatId(value: unknown): value is string | number {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value !== 0;
  }
  if (typeof value === "string") {
    return /^-?\d+$/.test(value.trim()) && value.trim() !== "0";
  }
  return false;
}

export function extractTelegramChatDisplayName(chat: {
  id?: string | number;
  type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}): string {
  const title = typeof chat.title === "string" ? chat.title.trim() : "";
  if (title) return title.slice(0, 120);

  const fullName = [chat.first_name, chat.last_name]
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim())
    .join(" ");
  if (fullName) return fullName.slice(0, 120);

  const username = typeof chat.username === "string" ? chat.username.trim() : "";
  if (username) return `@${username.replace(/^@+/, "")}`.slice(0, 120);

  return chat.type === "private" ? "حساب خصوصی تلگرام" : "گروه تلگرام";
}

export interface OrderMessageInput {
  id: number;
  trackingCode: string | null;
  customerName: string;
  total: number;
  paymentMethod: string;
  paymentTermLabel?: string | null;
  paymentTermSnapshot?: string | null;
  items: Array<{
    quantity: number;
    color?: string | null;
    size?: string | null;
    pairCountPerCarton?: number | null;
    product: { name: string };
  }>;
}

export function countOrderCartonsAndPairs(
  items: Array<{ quantity: number; pairCountPerCarton?: number | null; size?: string | null }>,
): { totalCartons: number; totalPairs: number } {
  let totalCartons = 0;
  let totalPairs = 0;
  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    totalCartons += qty;
    if (
      typeof item.pairCountPerCarton === "number" &&
      Number.isFinite(item.pairCountPerCarton) &&
      item.pairCountPerCarton > 0
    ) {
      totalPairs += qty * item.pairCountPerCarton;
    } else if (item.size) {
      const m = item.size.match(/(\d+)/);
      const inferred = m ? Number(m[1]) : 0;
      totalPairs += qty * (inferred > 0 ? inferred : 0);
    }
  }
  return { totalCartons, totalPairs };
}

function getAppBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return "";
  return raw.replace(/\/+$/, "");
}

function faNum(n: number): string {
  return Math.round(n).toLocaleString("fa-IR");
}

/**
 * Formats order notification message WITHOUT customer full address or sensitive bank details.
 * Full customer address stays strictly inside the protected admin panel.
 */
export function formatOrderTelegramMessage(order: OrderMessageInput): {
  text: string;
  totalCartons: number;
  totalPairs: number;
} {
  const { totalCartons, totalPairs } = countOrderCartonsAndPairs(order.items);
  const orderRef = order.trackingCode || `#${order.id}`;
  const termsLabel =
    order.paymentTermLabel?.trim() ||
    (order.paymentMethod === "CHECK"
      ? "چکی"
      : order.paymentMethod === "CREDIT"
        ? "اعتباری"
        : "نقدی");

  const lines: string[] = [
    "سفارش جدید آرتمان شوز",
    `شماره سفارش: ${orderRef} (#${faNum(order.id)})`,
    `مشتری: ${order.customerName}`,
    "",
    "اقلام سفارش:",
  ];

  for (const item of order.items) {
    const colorPart = item.color ? ` — رنگ ${item.color}` : "";
    const pairsPart =
      item.pairCountPerCarton && item.pairCountPerCarton > 0
        ? ` (${faNum(item.quantity * item.pairCountPerCarton)} جفت)`
        : "";
    lines.push(
      `• ${item.product.name}${colorPart} | ${faNum(item.quantity)} کارتن${pairsPart}`,
    );
  }

  lines.push("");
  lines.push(
    totalPairs > 0
      ? `جمع تعداد: ${faNum(totalCartons)} کارتن، ${faNum(totalPairs)} جفت`
      : `جمع تعداد: ${faNum(totalCartons)} کارتن`,
  );
  lines.push(`مبلغ نهایی: ${faNum(order.total)} تومان`);
  lines.push(`شرایط تسویه: ${termsLabel}`);
  if (order.paymentTermSnapshot?.trim()) {
    lines.push(`توضیح شرایط: ${order.paymentTermSnapshot.trim().slice(0, 140)}`);
  }

  const baseUrl = getAppBaseUrl();
  const detailPath = `/admin/orders?orderId=${order.id}`;
  lines.push("");
  lines.push(
    baseUrl
      ? `جزئیات و نشانی کامل در پنل:\n${baseUrl}${detailPath}`
      : `جزئیات و نشانی کامل در پنل: ${detailPath}`,
  );

  return { text: lines.join("\n"), totalCartons, totalPairs };
}

export type TelegramSendResult = {
  status: "SENT" | "FAILED" | "UNKNOWN";
  messageId: string | null;
  errorCode: string | null;
  error: string | null;
};

function mapTelegramApiError(errorCode: number | undefined, description: string): string {
  const lower = description.toLowerCase();
  if (errorCode === 403 || lower.includes("blocked") || lower.includes("kicked")) {
    return "ربات توسط کاربر مسدود شده یا از گروه حذف شده است";
  }
  if (errorCode === 401 || lower.includes("unauthorized")) {
    return "توکن ربات تلگرام نامعتبر است";
  }
  if (lower.includes("chat not found")) {
    return "مقصد تلگرام یافت نشد (ممکن است چت یا گروه حذف شده باشد)";
  }
  if (lower.includes("upgraded to a supergroup")) {
    return "گروه به سوپرگروه ارتقا یافته است؛ لطفاً گروه را دوباره متصل کنید";
  }
  if (errorCode === 429) {
    return "محدودیت نرخ ارسال تلگرام؛ لطفاً کمی بعد دوباره تلاش کنید";
  }
  return description || `خطای تلگرام (${errorCode ?? "نامشخص"})`;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
): Promise<TelegramSendResult> {
  const gate = canSendTelegramMessages();
  if (!gate.allowed) {
    return {
      status: "FAILED",
      messageId: null,
      errorCode: gate.code ?? "GATE_BLOCKED",
      error: gate.reason ?? "امکان ارسال پیام تلگرام فراهم نیست",
    };
  }

  const botToken = getTelegramBotToken()!;
  const baseUrl = getTelegramApiBaseUrl();
  const timeoutMs = Number(process.env.TELEGRAM_REQUEST_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  const safeTimeout =
    Number.isFinite(timeoutMs) && timeoutMs >= 500 && timeoutMs <= 15_000
      ? timeoutMs
      : DEFAULT_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(safeTimeout),
    });
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : "";
    const causeCode =
      err && typeof err === "object" && "cause" in err
        ? String((err as { cause?: { code?: unknown } }).cause?.code ?? "")
        : "";
    const message = err instanceof Error ? err.message : "network error";

    // Connection refused before sending HTTP body -> definitely not delivered
    if (
      causeCode === "ECONNREFUSED" ||
      causeCode === "ENOTFOUND" ||
      causeCode === "EHOSTUNREACH" ||
      message.includes("ECONNREFUSED")
    ) {
      return {
        status: "FAILED",
        messageId: null,
        errorCode: causeCode || "CONNECTION_REFUSED",
        error: "ارتباط با سرویس تلگرام برقرار نشد",
      };
    }

    // Timeout / abort / socket reset -> ambiguous whether Telegram received & delivered!
    if (
      errName === "TimeoutError" ||
      errName === "AbortError" ||
      causeCode === "ECONNRESET" ||
      causeCode === "UND_ERR_SOCKET" ||
      message.toLowerCase().includes("timeout") ||
      message.toLowerCase().includes("abort")
    ) {
      return {
        status: "UNKNOWN",
        messageId: null,
        errorCode: errName || causeCode || "TIMEOUT_UNKNOWN",
        error:
          "زمان انتظار پاسخ تلگرام به پایان رسید یا ارتباط قطع شد؛ نتیجه ارسال نامعلوم است",
      };
    }

    return {
      status: "UNKNOWN",
      messageId: null,
      errorCode: causeCode || "NETWORK_UNKNOWN",
      error: "خطای شبکه هنگام ارسال به تلگرام؛ نتیجه ارسال نامعلوم است",
    };
  }

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    return {
      status: "UNKNOWN",
      messageId: null,
      errorCode: `HTTP_${response.status}_INVALID_JSON`,
      error: "پاسخ تلگرام قابل خواندن نبود؛ نتیجه ارسال نامعلوم است",
    };
  }

  if (response.ok && payload?.ok === true) {
    const result = payload.result as { message_id?: number | string } | undefined;
    if (result && (typeof result.message_id === "number" || typeof result.message_id === "string")) {
      return {
        status: "SENT",
        messageId: String(result.message_id),
        errorCode: null,
        error: null,
      };
    }
    return {
      status: "UNKNOWN",
      messageId: null,
      errorCode: "MISSING_MESSAGE_ID",
      error: "پاسخ تأیید تلگرام شناسه پیام نداشت؛ نتیجه ارسال نامعلوم است",
    };
  }

  if (payload && payload.ok === false) {
    const errorCode =
      typeof payload.error_code === "number" ? payload.error_code : response.status;
    const desc =
      typeof payload.description === "string" ? payload.description : "";
    return {
      status: "FAILED",
      messageId: null,
      errorCode: String(errorCode),
      error: mapTelegramApiError(errorCode, desc),
    };
  }

  // Non-JSON / unexpected 502 / 504 or ambiguous payload
  return {
    status: "UNKNOWN",
    messageId: null,
    errorCode: `HTTP_${response.status}`,
    error: "پاسخ نامعتبر از تلگرام؛ نتیجه ارسال نامعلوم است",
  };
}

/**
 * Creates the OrderNotification row inside the SAME DB transaction as the Order.
 * Captures the single active destination snapshot AT ORDER CREATION TIME.
 */
export async function createOrderNotificationInTx(
  tx: Prisma.TransactionClient,
  order: OrderMessageInput,
) {
  const setting = await tx.storeSetting.findUnique({
    where: { id: 1 },
    select: { orderNotifications: true },
  });

  const activeDestination = await tx.telegramDestination.findFirst({
    where: { status: "APPROVED", isActive: true },
    select: {
      id: true,
      displayName: true,
      type: true,
      chatId: true,
    },
  });

  const { text, totalCartons, totalPairs } = formatOrderTelegramMessage(order);
  const notificationsDisabled = setting ? !setting.orderNotifications : false;

  let initialStatus: TelegramNotificationStatus = "PENDING";
  let initialError: string | null = null;
  let initialErrorCode: string | null = null;

  if (notificationsDisabled) {
    initialStatus = "DEFERRED";
    initialErrorCode = "NOTIFICATIONS_DISABLED";
    initialError = "ارسال اعلان سفارش‌ها در تنظیمات غیرفعال است";
  } else if (!activeDestination) {
    initialStatus = "DEFERRED";
    initialErrorCode = "NO_ACTIVE_DESTINATION";
    initialError = "مقصد فعال تلگرام انتخاب نشده است";
  }

  return tx.orderNotification.create({
    data: {
      orderId: order.id,
      idempotencyKey: `order:${order.id}`,
      destinationId: activeDestination?.id ?? null,
      destinationNameSnapshot: activeDestination?.displayName ?? null,
      destinationTypeSnapshot: activeDestination?.type ?? null,
      destinationChatIdSnapshot: activeDestination?.chatId ?? null,
      status: initialStatus,
      messageText: text,
      totalCartons,
      totalPairs,
      lastErrorCode: initialErrorCode,
      lastError: initialError,
    },
  });
}

export interface DispatchOutcome {
  attempted: boolean;
  alreadySent: boolean;
  blockedUnknown: boolean;
  status: TelegramNotificationStatus;
  notification: Awaited<ReturnType<typeof prisma.orderNotification.findUnique>>;
}

/**
 * Dispatches an existing OrderNotification idempotently.
 * - SENT notifications NEVER send again (returns alreadySent=true).
 * - UNKNOWN notifications refuse automatic/silent retry unless confirmUnknownRetry=true.
 * - Uses atomic conditional UPDATE to prevent concurrent duplicate sends.
 */
export async function dispatchOrderNotification(
  notificationId: number,
  options?: { confirmUnknownRetry?: boolean; forceEvenIfDisabled?: boolean },
): Promise<DispatchOutcome> {
  const existing = await prisma.orderNotification.findUnique({
    where: { id: notificationId },
  });

  if (!existing) {
    return {
      attempted: false,
      alreadySent: false,
      blockedUnknown: false,
      status: "FAILED",
      notification: null,
    };
  }

  // Hard guard: Telegram already confirmed delivery -> NEVER send again!
  if (existing.status === "SENT" || existing.telegramMessageId) {
    return {
      attempted: false,
      alreadySent: true,
      blockedUnknown: false,
      status: "SENT",
      notification: existing,
    };
  }

  // Hard guard: ambiguous previous outcome -> requires explicit manager acknowledgement!
  if (existing.status === "UNKNOWN" && !options?.confirmUnknownRetry) {
    return {
      attempted: false,
      alreadySent: false,
      blockedUnknown: true,
      status: "UNKNOWN",
      notification: existing,
    };
  }

  if (existing.status === "SENDING") {
    return {
      attempted: false,
      alreadySent: false,
      blockedUnknown: false,
      status: "SENDING",
      notification: existing,
    };
  }

  // Respect global notifications toggle for initial automatic dispatch
  if (!options?.forceEvenIfDisabled) {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: { orderNotifications: true },
    });
    if (setting && !setting.orderNotifications) {
      return {
        attempted: false,
        alreadySent: false,
        blockedUnknown: false,
        status: existing.status,
        notification: existing,
      };
    }
  }

  if (!existing.destinationChatIdSnapshot) {
    const updated = await prisma.orderNotification.update({
      where: { id: notificationId },
      data: {
        status: "DEFERRED",
        lastErrorCode: "NO_ACTIVE_DESTINATION",
        lastError: "مقصد فعال تلگرام روی این اعلان ثبت نشده است",
      },
    });
    return {
      attempted: false,
      alreadySent: false,
      blockedUnknown: false,
      status: "DEFERRED",
      notification: updated,
    };
  }

  const gate = canSendTelegramMessages();
  if (!gate.allowed) {
    const updated = await prisma.orderNotification.update({
      where: { id: notificationId },
      data: {
        status: "DEFERRED",
        lastErrorCode: gate.code ?? "GATE_BLOCKED",
        lastError: gate.reason ?? "ارسال تلگرام غیرفعال است",
      },
    });
    return {
      attempted: false,
      alreadySent: false,
      blockedUnknown: false,
      status: "DEFERRED",
      notification: updated,
    };
  }

  const allowedFromStatuses: TelegramNotificationStatus[] = options?.confirmUnknownRetry
    ? ["PENDING", "DEFERRED", "FAILED", "UNKNOWN"]
    : ["PENDING", "DEFERRED", "FAILED"];

  const claim = await prisma.orderNotification.updateMany({
    where: {
      id: notificationId,
      status: { in: allowedFromStatuses },
      telegramMessageId: null,
    },
    data: {
      status: "SENDING",
      attemptCount: { increment: 1 },
      lastAttemptAt: new Date(),
    },
  });

  if (claim.count === 0) {
    const latest = await prisma.orderNotification.findUnique({
      where: { id: notificationId },
    });
    return {
      attempted: false,
      alreadySent: Boolean(latest?.status === "SENT" || latest?.telegramMessageId),
      blockedUnknown: latest?.status === "UNKNOWN",
      status: latest?.status ?? existing.status,
      notification: latest,
    };
  }

  const sendResult = await sendTelegramMessage(
    existing.destinationChatIdSnapshot,
    existing.messageText,
  );

  const finalized = await prisma.orderNotification.update({
    where: { id: notificationId },
    data:
      sendResult.status === "SENT"
        ? {
            status: "SENT",
            telegramMessageId: sendResult.messageId,
            sentAt: new Date(),
            lastErrorCode: null,
            lastError: null,
          }
        : {
            status: sendResult.status,
            lastErrorCode: sendResult.errorCode,
            lastError: sendResult.error,
          },
  });

  return {
    attempted: true,
    alreadySent: false,
    blockedUnknown: false,
    status: finalized.status,
    notification: finalized,
  };
}

/**
 * Sends a polite confirmation message back to the Telegram chat during pairing.
 * Never throws and respects the real-send safety gate.
 */
export async function sendPairingReplySafe(chatId: string, text: string) {
  try {
    await sendTelegramMessage(chatId, text);
  } catch {
    // Non-fatal
  }
}
