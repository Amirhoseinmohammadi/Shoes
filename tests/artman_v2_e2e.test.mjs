import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import net from "node:net";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn } from "node:child_process";
import { PrismaClient } from "@prisma/client";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function readLatestOtp(outboxFile, channel, identifier) {
  if (!existsSync(outboxFile)) return null;
  const lines = readFileSync(outboxFile, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const rec = JSON.parse(lines[i]);
    if (rec.channel === channel && rec.identifier === identifier) return rec;
  }
  return null;
}

function extractCookies(res, jar = new Map()) {
  const list =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of list) {
    const pair = header.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) {
      const k = pair.slice(0, eq).trim();
      const v = pair.slice(eq + 1).trim();
      if (!v || /max-age=0/i.test(header)) jar.delete(k);
      else jar.set(k, v);
    }
  }
  return jar;
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function waitForServer(url, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/settings`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become ready at ${url}`);
}

function startMockTelegramServer() {
  const sent = [];
  let msgSeq = 1000;
  let mode = "ok"; // "ok" | "blocked" | "invalid_json" | "server_error" | "timeout"

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const ch of req) chunks.push(ch);
    const raw = Buffer.concat(chunks).toString("utf8");
    const body = raw ? JSON.parse(raw) : {};

    if (req.url?.endsWith("/sendMessage")) {
      if (mode === "timeout") {
        // Hold past app timeout to simulate ambiguous UNKNOWN delivery
        setTimeout(() => {
          try {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, result: { message_id: ++msgSeq } }));
          } catch {}
        }, 4_000);
        return;
      }
      if (mode === "invalid_json") {
        res.writeHead(502, { "Content-Type": "text/html" });
        res.end("<html>Bad Gateway</html>");
        return;
      }
      if (mode === "blocked") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            error_code: 403,
            description: "Forbidden: bot was blocked by the user",
          }),
        );
        return;
      }
      if (mode === "server_error") {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            error_code: 500,
            description: "Internal Server Error",
          }),
        );
        return;
      }

      const id = ++msgSeq;
      sent.push({
        chat_id: String(body.chat_id),
        text: String(body.text || ""),
        message_id: id,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, result: { message_id: id } }));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: false, error_code: 404, description: "Not found" }));
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        sent,
        setMode: (next) => {
          mode = next;
        },
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function loadDbUrl() {
  if (process.env.DATABASE_URL_TEST) {
    return { url: process.env.DATABASE_URL_TEST, stop: async () => {} };
  }
  const candidates = [
    process.env.EMBEDDED_POSTGRES_PATH,
    "embedded-postgres",
    "/tmp/artqa.m2wKX3/node_modules/embedded-postgres/dist/index.js",
    "/tmp/artman-v2-pg/node_modules/embedded-postgres/dist/index.js",
    "/tmp/shoes-auth-db/node_modules/embedded-postgres/dist/index.js",
    "/tmp/shoes-checkout-db/node_modules/embedded-postgres/dist/index.js",
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (c.startsWith("/") && !existsSync(c)) continue;
      const EmbeddedPostgres = (await import(c)).default;
      const port = await getFreePort();
      const tmpDir = mkdtempSync(path.join(os.tmpdir(), "artman-v2-pg-"));
      const pg = new EmbeddedPostgres({
        databaseDir: tmpDir,
        user: "postgres",
        password: "postgres",
        port,
        persistent: false,
      });
      await pg.initialise();
      await pg.start();
      const url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public`;
      return {
        url,
        stop: async () => {
          await pg.stop().catch(() => {});
          rmSync(tmpDir, { recursive: true, force: true });
        },
      };
    } catch {
      // try next
    }
  }
  return null;
}

test("Artman v2 end-to-end: terms snapshot, Telegram operator routing, points & rewards", async (t) => {
  const dbHandle = await loadDbUrl();
  if (!dbHandle) {
    t.skip(
      "No PostgreSQL test runtime available. Set DATABASE_URL_TEST or install embedded-postgres.",
    );
    return;
  }

  const mockTg = await startMockTelegramServer();
  const tmpWork = mkdtempSync(path.join(os.tmpdir(), "artman-v2-run-"));
  const outboxFile = path.join(tmpWork, "otps.jsonl");
  const webhookSecret = "test_webhook_secret_12345";
  const sessionSecret = crypto.randomBytes(24).toString("hex");
  const appPort = await getFreePort();
  const appUrl = `http://127.0.0.1:${appPort}`;

  const env = {
    ...process.env,
    DATABASE_URL: dbHandle.url,
    SESSION_SECRET: sessionSecret,
    SESSION_COOKIE_SECURE: "false",
    NEXT_PUBLIC_APP_URL: appUrl,
    OTP_REAL_SEND_ENABLED: "false",
    OTP_SMS_PROVIDER: "mock",
    OTP_EMAIL_PROVIDER: "mock",
    OTP_ALLOW_TEST_OUTBOX: "1",
    OTP_TEST_OUTBOX_FILE: outboxFile,
    TELEGRAM_BOT_TOKEN: "123456:TEST_MOCK_TOKEN",
    TELEGRAM_BOT_USERNAME: "ArtmanTestBot",
    TELEGRAM_WEBHOOK_SECRET: webhookSecret,
    TELEGRAM_BOT_WEBHOOK_ENABLED: "true",
    TELEGRAM_API_BASE_URL: mockTg.url,
    TELEGRAM_REAL_SEND_ENABLED: "false",
    TELEGRAM_REQUEST_TIMEOUT_MS: "1500",
    NODE_ENV: "production",
  };

  let prisma = null;
  let serverProc = null;

  try {
    // 1. Deploy all migrations cleanly on fresh temp DB
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env,
      stdio: "pipe",
    });

    prisma = new PrismaClient({ datasources: { db: { url: dbHandle.url } } });

    // 2. Seed admin, customer, product with 12-pair carton, and legacy order-count rule
    const admin = await prisma.user.create({
      data: {
        role: "ADMIN",
        authPhone: "09120000001",
        phoneVerifiedAt: new Date(),
        firstName: "مدیر",
        lastName: "آرتمان",
        isVerified: true,
      },
    });
    const customer = await prisma.user.create({
      data: {
        role: "CUSTOMER",
        authPhone: "09120000002",
        phoneVerifiedAt: new Date(),
        firstName: "رضا",
        lastName: "تهرانی",
        isVerified: true,
        creditLimit: 50_000_000,
      },
    });

    const product = await prisma.product.create({
      data: {
        name: "کتانی اسپرت آرتمن مدل تست",
        brand: "Artman",
        price: 500_000,
        category: "مردانه",
        subCategory: "اسپرت",
        isActive: true,
        variants: {
          create: [
            {
              color: "مشکی",
              availabilityStatus: "AVAILABLE",
              sizes: {
                create: {
                  size: "کارتن ۱۲ جفتی (۴۰ تا ۴۴)",
                  pairSizes: [40, 40, 41, 41, 41, 42, 42, 42, 43, 43, 44, 44],
                  stock: 20,
                },
              },
            },
            {
              color: "سفید",
              availabilityStatus: "AVAILABLE",
              sizes: {
                create: {
                  size: "کارتن ۱۰ جفتی (۳۸ تا ۴۲)",
                  pairSizes: [38, 38, 39, 39, 40, 40, 41, 41, 42, 42],
                  stock: 1,
                },
              },
            },
          ],
        },
      },
      include: { variants: { include: { sizes: true } } },
    });
    const blackVariant = product.variants.find((v) => v.color === "مشکی");
    const whiteVariant = product.variants.find((v) => v.color === "سفید");
    const sizeId = blackVariant.sizes[0].id;
    const whiteSizeId = whiteVariant.sizes[0].id;
    const customer2 = await prisma.user.create({
      data: {
        role: "CUSTOMER",
        authPhone: "09120000003",
        phoneVerifiedAt: new Date(),
        firstName: "مریم",
        lastName: "سعیدی",
        isVerified: true,
        creditLimit: 50_000_000,
      },
    });

    // Legacy order-count rule (MUST NOT fire alongside points engine!)
    await prisma.loyaltyDiscountRule.create({
      data: { minOrders: 1, percent: 25, label: "قاعده قدیمی", isActive: true },
    });

    // 3. Start Next.js production server (assumes `next build` already ran or dev fallback)
    const nextBin = path.resolve("node_modules/.bin/next");
    serverProc = spawn(nextBin, ["start", "-p", String(appPort), "-H", "127.0.0.1"], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    await waitForServer(appUrl);

    async function loginPhone(phone) {
      const jar = new Map();
      const reqRes = await fetch(`${appUrl}/api/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "PHONE", identifier: phone, purpose: "LOGIN" }),
      });
      assert.equal(reqRes.status, 200, `OTP request failed for ${phone}`);
      const rec = readLatestOtp(outboxFile, "PHONE", phone);
      assert.ok(rec?.code, `OTP not found in outbox for ${phone}`);
      const verRes = await fetch(`${appUrl}/api/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "PHONE",
          identifier: phone,
          code: rec.code,
          purpose: "LOGIN",
        }),
      });
      assert.equal(verRes.status, 200, `OTP verify failed for ${phone}`);
      extractCookies(verRes, jar);
      return jar;
    }

    const adminJar = await loginPhone("09120000001");
    const customerJar = await loginPhone("09120000002");

    const adminFetch = (p, opts = {}) =>
      fetch(`${appUrl}${p}`, {
        ...opts,
        headers: {
          "Content-Type": "application/json",
          cookie: cookieHeader(adminJar),
          ...(opts.headers || {}),
        },
      });
    const customerFetch = (p, opts = {}) =>
      fetch(`${appUrl}${p}`, {
        ...opts,
        headers: {
          "Content-Type": "application/json",
          cookie: cookieHeader(customerJar),
          ...(opts.headers || {}),
        },
      });

    async function addTwoCartons() {
      await customerFetch("/api/cart/clear", { method: "POST" });
      const res = await customerFetch("/api/cart", {
        method: "POST",
        body: JSON.stringify({
          productId: product.id,
          sizeId,
          color: "مشکی",
          quantity: 2,
        }),
      });
      assert.equal(res.status, 200, "Failed adding 2 cartons to cart");
    }

    // 4. Access control checks: unauthenticated & non-admin MUST be rejected!
    assert.equal((await fetch(`${appUrl}/api/admin/telegram`)).status, 401);
    assert.equal((await customerFetch("/api/admin/telegram")).status, 403);
    assert.equal(
      (
        await customerFetch("/api/admin/telegram/pairing", {
          method: "POST",
          body: JSON.stringify({ type: "PRIVATE" }),
        })
      ).status,
      403,
    );
    assert.equal(
      (await customerFetch("/api/admin/loyalty-point-rules")).status,
      403,
    );

    // 5. Reject webhook with wrong secret
    assert.equal(
      (
        await fetch(`${appUrl}/api/telegram/bot`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-telegram-bot-api-secret-token": "wrong",
          },
          body: JSON.stringify({}),
        })
      ).status,
      401,
    );

    const sendWebhook = (update) =>
      fetch(`${appUrl}/api/telegram/bot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": webhookSecret,
        },
        body: JSON.stringify(update),
      });

    // 6. Test EXPIRED pairing code
    const expPairRes = await adminFetch("/api/admin/telegram/pairing", {
      method: "POST",
      body: JSON.stringify({ type: "PRIVATE" }),
    });
    assert.equal(expPairRes.status, 201);
    const expPair = (await expPairRes.json()).pairing;
    await prisma.telegramPairingCode.update({
      where: { id: expPair.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expWebhook = await (
      await sendWebhook({
        message: {
          chat: { id: 999999, type: "private", first_name: "منقضی" },
          text: expPair.command,
        },
      })
    ).json();
    assert.equal(expWebhook.pairing, "expired");
    assert.equal(
      await prisma.telegramDestination.findUnique({ where: { chatId: "999999" } }),
      null,
    );
    mockTg.sent.length = 0;

    // 7. Test Order with NO active destination -> order succeeds & DEFERRED notification saved!
    await addTwoCartons();
    const order0Res = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "زنجان خیابان محرمانه پلاک ۴۲",
        paymentMethod: "CASH",
      }),
    });
    assert.equal(order0Res.status, 200);
    const order0 = await order0Res.json();
    assert.equal(order0.notificationStatus, "DEFERRED");
    assert.equal(mockTg.sent.length, 0);

    // 8. Connect PRIVATE operator account & verify approval workflow + single-use + non-admin activate blocked
    const privPair = (
      await (
        await adminFetch("/api/admin/telegram/pairing", {
          method: "POST",
          body: JSON.stringify({ type: "PRIVATE" }),
        })
      ).json()
    ).pairing;
    assert.ok(privPair.deepLink.includes("ArtmanTestBot?start=conn_"));

    const privHook = await (
      await sendWebhook({
        message: {
          chat: {
            id: 111222333,
            type: "private",
            first_name: "علی",
            last_name: "اپراتور",
            username: "ali_operator",
          },
          text: privPair.command,
        },
      })
    ).json();
    assert.equal(privHook.pairing, "captured");
    assert.equal(privHook.status, "PENDING_APPROVAL");
    const privDestId = privHook.destinationId;

    // Replay MUST be blocked!
    const replayHook = await (
      await sendWebhook({
        message: {
          chat: { id: 444555666, type: "private", first_name: "نفوذی" },
          text: privPair.command,
        },
      })
    ).json();
    assert.equal(replayHook.pairing, "already_used");

    // Non-admin CANNOT activate destination!
    assert.equal(
      (
        await customerFetch(`/api/admin/telegram/destinations/${privDestId}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "APPROVE", activate: true }),
        })
      ).status,
      403,
    );

    // Admin approves & activates PRIVATE operator
    const approvePriv = await adminFetch(
      `/api/admin/telegram/destinations/${privDestId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action: "APPROVE", activate: true }),
      },
    );
    assert.equal(approvePriv.status, 200);

    // Send test message to PRIVATE
    mockTg.sent.length = 0;
    const testSend = await (
      await adminFetch(`/api/admin/telegram/destinations/${privDestId}/test`, {
        method: "POST",
      })
    ).json();
    assert.equal(testSend.status, "SENT");
    assert.equal(mockTg.sent.length, 1);
    assert.equal(mockTg.sent[0].chat_id, "111222333");

    // 9. Connect GROUP (type mismatch check first!)
    const grpPair = (
      await (
        await adminFetch("/api/admin/telegram/pairing", {
          method: "POST",
          body: JSON.stringify({ type: "GROUP" }),
        })
      ).json()
    ).pairing;

    // Wrong chat type (private instead of group) -> ignored without consuming!
    const mismatch = await (
      await sendWebhook({
        message: {
          chat: { id: 777888, type: "private", first_name: "اشتباه" },
          text: grpPair.command,
        },
      })
    ).json();
    assert.equal(mismatch.pairing, "type_mismatch");

    const grpHook = await (
      await sendWebhook({
        message: {
          chat: { id: -10099887766, type: "supergroup", title: "گروه کاری آرتمان" },
          text: grpPair.command,
        },
      })
    ).json();
    assert.equal(grpHook.pairing, "captured");
    const grpDestId = grpHook.destinationId;

    // Admin approves GROUP (without activating yet!)
    assert.equal(
      (
        await adminFetch(`/api/admin/telegram/destinations/${grpDestId}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "APPROVE", activate: false }),
        })
      ).status,
      200,
    );

    // 10. Configure Cash/Check terms & Points rules (100 points per delivered order, 10% at 100 pts)
    assert.equal(
      (
        await adminFetch("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({
            action: "SAVE_GENERAL",
            cashTermsEnabled: true,
            cashTermsLabel: "نقدی ویژه",
            cashTermsDescription: "تسویه نقدی ظرف ۲۴ ساعت خارج از سایت.",
            checkTermsEnabled: true,
            checkTermsLabel: "چک صیادی",
            checkTermsDescription: "هماهنگی چک پس از تماس اپراتور خارج از سایت.",
            pointsPerDeliveredOrder: 100,
          }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await adminFetch("/api/admin/loyalty-point-rules", {
          method: "POST",
          body: JSON.stringify({
            minPoints: 100,
            rewardType: "PERCENT_COUPON",
            discountPercent: 10,
            label: "جایزه ۱۰۰ امتیازی",
            isActive: true,
          }),
        })
      ).status,
      201,
    );

    // 11. Reject CREDIT checkout!
    await addTwoCartons();
    const creditReject = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "تهران نشانی سری پلاک ۹۹",
        paymentMethod: "CREDIT",
      }),
    });
    assert.equal(creditReject.status, 400);

    // 12. Order #1 (CASH, 2 cartons of 12 pairs = 24 pairs, 12,000,000 toman) -> ONLY to PRIVATE!
    mockTg.sent.length = 0;
    const order1Res = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "تهران نشانی سری پلاک ۹۹",
        paymentMethod: "CASH",
      }),
    });
    assert.equal(order1Res.status, 200);
    const order1 = await order1Res.json();
    assert.equal(order1.total, 12_000_000);
    assert.equal(order1.order.paymentTermLabel, "نقدی ویژه");
    assert.equal(
      order1.order.paymentTermSnapshot,
      "تسویه نقدی ظرف ۲۴ ساعت خارج از سایت.",
    );
    assert.equal(mockTg.sent.length, 1);
    assert.equal(mockTg.sent[0].chat_id, "111222333");
    assert.ok(mockTg.sent[0].text.includes("۲ کارتن، ۲۴ جفت"));
    assert.ok(mockTg.sent[0].text.includes("۱۲٬۰۰۰٬۰۰۰"));
    assert.ok(mockTg.sent[0].text.includes("نقدی ویژه"));
    assert.ok(mockTg.sent[0].text.includes(`/admin/orders?orderId=${order1.orderId}`));
    assert.ok(!mockTg.sent[0].text.includes("نشانی سری"), "Full address MUST NOT leak to Telegram!");

    // Order submission alone awards ZERO points!
    const userAfterSubmit = await prisma.user.findUnique({ where: { id: customer.id } });
    assert.equal(userAfterSubmit.loyaltyPoints, 0);

    // Retrying SENT notification MUST NOT send another Telegram message!
    const notif1 = await prisma.orderNotification.findUnique({
      where: { orderId: order1.orderId },
    });
    const retrySent = await (
      await adminFetch(`/api/admin/telegram/notifications/${notif1.id}/retry`, {
        method: "POST",
      })
    ).json();
    assert.equal(retrySent.alreadySent, true);
    assert.equal(mockTg.sent.length, 1);

    // Editing terms later MUST NOT alter Order #1 snapshot!
    await adminFetch("/api/admin/settings", {
      method: "PATCH",
      body: JSON.stringify({
        action: "SAVE_GENERAL",
        cashTermsLabel: "نقدی جدید",
        cashTermsDescription: "متن جدید شرایط",
      }),
    });
    const order1Db = await prisma.order.findUnique({ where: { id: order1.orderId } });
    assert.equal(order1Db.paymentTermLabel, "نقدی ویژه");
    assert.equal(order1Db.paymentTermSnapshot, "تسویه نقدی ظرف ۲۴ ساعت خارج از سایت.");

    // 13. Switch active destination PRIVATE -> GROUP (only future orders affected!)
    assert.equal(
      (
        await adminFetch(`/api/admin/telegram/destinations/${grpDestId}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "ACTIVATE" }),
        })
      ).status,
      200,
    );
    const activeDests = await prisma.telegramDestination.findMany({
      where: { isActive: true },
    });
    assert.equal(activeDests.length, 1);
    assert.equal(activeDests[0].id, grpDestId);

    // Order #0 (deferred, no dest) MUST STILL have destinationId === null!
    const notif0Before = await prisma.orderNotification.findUnique({
      where: { orderId: order0.orderId },
    });
    assert.equal(notif0Before.destinationId, null);

    // Order #2 (CHECK without bank form!) -> ONLY to GROUP!
    mockTg.sent.length = 0;
    await addTwoCartons();
    const order2Res = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "زنجان نشانی دوم",
        paymentMethod: "CHECK",
      }),
    });
    assert.equal(order2Res.status, 200);
    const order2 = await order2Res.json();
    assert.equal(order2.order.paymentTermLabel, "چک صیادی");
    assert.equal(mockTg.sent.length, 1);
    assert.equal(mockTg.sent[0].chat_id, "-10099887766");
    assert.ok(mockTg.sent[0].text.includes("چک صیادی"));

    // Explicit reassign of deferred Order #0 -> sends to GROUP, without leaking raw chatId!
    const reassignRes = await adminFetch(
      `/api/admin/telegram/notifications/${notif0Before.id}/reassign`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    assert.equal(reassignRes.status, 200);
    const reassignBody = await reassignRes.json();
    assert.equal(
      reassignBody.notification?.destinationChatIdSnapshot,
      undefined,
      "Raw destinationChatIdSnapshot MUST NOT leak in reassign response",
    );
    assert.ok(reassignBody.notification?.destinationChatIdMasked);
    mockTg.sent.length = 0;
    const retry0 = await (
      await adminFetch(`/api/admin/telegram/notifications/${notif0Before.id}/retry`, {
        method: "POST",
      })
    ).json();
    assert.equal(retry0.status, "SENT");
    assert.equal(mockTg.sent.length, 1);
    assert.equal(mockTg.sent[0].chat_id, "-10099887766");

    // 14. Outage (403 blocked) & UNKNOWN outcome (502 invalid JSON)
    mockTg.setMode("blocked");
    await addTwoCartons();
    const order3 = await (
      await customerFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "رضا تهرانی",
          customerPhone: "09120000002",
          address: "نشانی ۳",
          paymentMethod: "CHECK",
        }),
      })
    ).json();
    assert.equal(order3.success, true);
    assert.equal(order3.notificationStatus, "FAILED");

    mockTg.setMode("invalid_json");
    await addTwoCartons();
    const order4 = await (
      await customerFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "رضا تهرانی",
          customerPhone: "09120000002",
          address: "نشانی ۴",
          paymentMethod: "CHECK",
        }),
      })
    ).json();
    assert.equal(order4.success, true);
    assert.equal(order4.notificationStatus, "UNKNOWN");

    // Retrying UNKNOWN without explicit confirmation -> 409!
    const notif4 = await prisma.orderNotification.findUnique({
      where: { orderId: order4.orderId },
    });
    assert.equal(
      (
        await adminFetch(`/api/admin/telegram/notifications/${notif4.id}/retry`, {
          method: "POST",
        })
      ).status,
      409,
    );

    // Telegram recovers -> retry FAILED Order #3 succeeds!
    mockTg.setMode("ok");
    const notif3 = await prisma.orderNotification.findUnique({
      where: { orderId: order3.orderId },
    });
    const retry3 = await (
      await adminFetch(`/api/admin/telegram/notifications/${notif3.id}/retry`, {
        method: "POST",
      })
    ).json();
    assert.equal(retry3.status, "SENT");

    // RBAC on /api/admin/products/[id]: guest 401, customer 403, admin 200
    const adminProdUrl = `/api/admin/products/${product.id}`;
    assert.equal((await fetch(`${appUrl}${adminProdUrl}`)).status, 401);
    assert.equal((await customerFetch(adminProdUrl)).status, 403);
    assert.equal((await adminFetch(adminProdUrl)).status, 200);

    // Shipping workflow: CONFIRMED -> SHIPPED requires carrierName & shipmentCode
    const patchOrderStatus = (orderId, status, extra = {}) =>
      adminFetch("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ orderId, status, ...extra }),
      });
    assert.equal((await patchOrderStatus(order1.orderId, "CONFIRMED")).status, 200);
    assert.equal((await patchOrderStatus(order1.orderId, "SHIPPED")).status, 400);
    assert.equal(
      (
        await patchOrderStatus(order1.orderId, "SHIPPED", {
          shipmentCode: "QA789",
          carrierName: "پست",
        })
      ).status,
      200,
    );
    const tracked = await (
      await customerFetch(`/api/orders/${order1.orderId}`)
    ).json();
    assert.equal(tracked.order.shipmentCode, "QA789");
    assert.equal(tracked.order.status, "SHIPPED");

    // 15. Concurrent/duplicate delivery of Order #1 -> EXACTLY 100 points, 1 ledger row, 1 reward, 0 legacy rewards!
    const [del1, del2] = await Promise.all([
      adminFetch("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ orderId: order1.orderId, status: "DELIVERED" }),
      }),
      adminFetch("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ orderId: order1.orderId, status: "DELIVERED" }),
      }),
    ]);
    assert.ok(del1.status === 200 || del2.status === 200);

    const userAfterDelivery = await prisma.user.findUnique({
      where: { id: customer.id },
      include: { loyaltyCoupons: true, loyaltyPointLedger: true },
    });
    assert.equal(userAfterDelivery.loyaltyPoints, 100);
    assert.equal(userAfterDelivery.loyaltyPointLedger.length, 1);
    const pointsCoupons = userAfterDelivery.loyaltyCoupons.filter(
      (c) => c.source === "POINTS_AUTO",
    );
    const legacyAutoCoupons = userAfterDelivery.loyaltyCoupons.filter(
      (c) => c.source === "AUTO",
    );
    assert.equal(pointsCoupons.length, 1);
    assert.equal(pointsCoupons[0].percent, 10);
    assert.equal(legacyAutoCoupons.length, 0, "Legacy engine MUST NOT issue parallel coupons!");

    // 16. Consume issued reward coupon on next order (with Persian-digit phone + Idempotency-Key), then verify replay & reuse are BLOCKED!
    const rewardCode = pointsCoupons[0].code;
    await addTwoCartons();
    const idemKey = `e2e-idem-${Date.now()}`;
    const order5Res = await customerFetch("/api/orders", {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "۰۹۱۲۰۰۰۰۰۰۲",
        address: "نشانی ۵",
        paymentMethod: "CHECK",
        loyaltyCode: rewardCode,
      }),
    });
    assert.equal(order5Res.status, 200);
    const order5 = await order5Res.json();
    assert.equal(order5.success, true);
    assert.equal(order5.loyaltyDiscount, 1_200_000);
    assert.equal(order5.total, 10_800_000);

    // Duplicate submission with same Idempotency-Key -> 409 Conflict!
    const dupOrderRes = await customerFetch("/api/orders", {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "۰۹۱۲۰۰۰۰۰۰۲",
        address: "نشانی ۵",
        paymentMethod: "CHECK",
      }),
    });
    assert.equal(dupOrderRes.status, 409);

    await addTwoCartons();
    const reuseRes = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "نشانی ۶",
        paymentMethod: "CHECK",
        loyaltyCode: rewardCode,
      }),
    });
    assert.equal(reuseRes.status, 400);

    // 17. Regular & presale cancellation + duplicate cancel + CANCELLED -> DELIVERED blocked
    const getStock = async (id = sizeId) =>
      (await prisma.size.findUnique({ where: { id } })).stock;
    for (const pre of [false, true]) {
      if (pre) {
        await prisma.variant.update({
          where: { id: blackVariant.id },
          data: {
            availabilityStatus: "IN_PRODUCTION",
            allowPresale: true,
            presaleLeadTime: "10 days",
          },
        });
        await prisma.size.update({ where: { id: sizeId }, data: { stock: 0 } });
      }
      const before = await getStock(sizeId);
      await addTwoCartons();
      const placed = await (
        await customerFetch("/api/orders", {
          method: "POST",
          body: JSON.stringify({
            customerName: "رضا تهرانی",
            customerPhone: "09120000002",
            address: "تهران نشانی تست",
            paymentMethod: "CASH",
          }),
        })
      ).json();
      assert.equal(placed.success, true);
      const after = await getStock(sizeId);
      assert.equal(after, pre ? before : before - 2);
      assert.equal((await patchOrderStatus(placed.orderId, "CANCELLED")).status, 200);
      await patchOrderStatus(placed.orderId, "CANCELLED"); // duplicate cancel no-op
      assert.equal(await getStock(sizeId), before);
      assert.equal(
        (await patchOrderStatus(placed.orderId, "DELIVERED")).status,
        400,
        "CANCELLED order MUST NOT transition back to DELIVERED",
      );
    }

    // 18. Restore regular stock & verify concurrency on LAST remaining carton (whiteVariant stock=1)
    const customer2Jar = await loginPhone("09120000003");
    const customer2Fetch = (p, opts = {}) =>
      fetch(`${appUrl}${p}`, {
        ...opts,
        headers: {
          "Content-Type": "application/json",
          cookie: cookieHeader(customer2Jar),
          ...(opts.headers || {}),
        },
      });
    await customerFetch("/api/cart/clear", { method: "POST" });
    await customer2Fetch("/api/cart/clear", { method: "POST" });
    assert.equal(
      (
        await customerFetch("/api/cart", {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            sizeId: whiteSizeId,
            color: "سفید",
            quantity: 1,
          }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await customer2Fetch("/api/cart", {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            sizeId: whiteSizeId,
            color: "سفید",
            quantity: 1,
          }),
        })
      ).status,
      200,
    );
    const [buyA, buyB] = await Promise.all([
      customerFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "رضا تهرانی",
          customerPhone: "09120000002",
          address: "نشانی هم‌زمان ۱",
          paymentMethod: "CASH",
        }),
      }),
      customer2Fetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "مریم سعیدی",
          customerPhone: "09120000003",
          address: "نشانی هم‌زمان ۲",
          paymentMethod: "CASH",
        }),
      }),
    ]);
    const statuses = [buyA.status, buyB.status].sort();
    assert.equal(statuses[0], 200, "Exactly one concurrent buyer must succeed");
    assert.notEqual(statuses[1], 200, "Second concurrent buyer must be rejected");
    assert.equal(await getStock(whiteSizeId), 0, "Stock must NEVER go negative");

    // 19. Rate limiting on POST /api/auth/recovery (per-identifier limit = 3 / 15m)
    const recStatuses = [];
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${appUrl}/api/auth/recovery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09129998877",
          claimedName: "تست محدودیت",
          note: "تست محدودیت درخواست بازیابی",
        }),
      });
      recStatuses.push(r.status);
    }
    assert.ok(
      recStatuses.includes(429),
      `Expected 429 from recovery rate limit, got ${JSON.stringify(recStatuses)}`,
    );

    // 20. Multi-color simultaneous order on same model (restore stock on both colors)
    await prisma.variant.update({
      where: { id: blackVariant.id },
      data: { availabilityStatus: "AVAILABLE", allowPresale: false, presaleLeadTime: null },
    });
    await prisma.size.update({ where: { id: sizeId }, data: { stock: 5 } });
    await prisma.size.update({ where: { id: whiteSizeId }, data: { stock: 4 } });
    await customerFetch("/api/cart/clear", { method: "POST" });
    assert.equal(
      (
        await customerFetch("/api/cart", {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            sizeId,
            color: "مشکی",
            quantity: 1,
          }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await customerFetch("/api/cart", {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            sizeId: whiteSizeId,
            color: "سفید",
            quantity: 2,
          }),
        })
      ).status,
      200,
    );
    const multiColorRes = await customerFetch("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: "رضا تهرانی",
        customerPhone: "09120000002",
        address: "نشانی چندرنگ",
        paymentMethod: "CASH",
      }),
    });
    assert.equal(multiColorRes.status, 200);
    const multiColorBody = await multiColorRes.json();
    // 1x12x500k (6M) + 2x10x500k (10M) = 16M
    assert.equal(multiColorBody.total, 16_000_000);
    assert.equal(await getStock(sizeId), 4, "Black stock deducted independently");
    assert.equal(await getStock(whiteSizeId), 2, "White stock deducted independently");

    // Silence unused var lint
    assert.ok(admin.id > 0 && customer2.id > 0);
  } finally {
    if (serverProc && !serverProc.killed) serverProc.kill("SIGTERM");
    if (prisma) await prisma.$disconnect().catch(() => {});
    await mockTg.close().catch(() => {});
    await dbHandle.stop().catch(() => {});
    rmSync(tmpWork, { recursive: true, force: true });
  }
});
