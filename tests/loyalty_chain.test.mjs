import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

async function loadEmbeddedPostgres() {
  try {
    return (await import("embedded-postgres")).default;
  } catch {
    const fallback = "/tmp/shoes-checkout-db/node_modules/embedded-postgres/dist/index.js";
    if (existsSync(fallback)) {
      return (await import(fallback)).default;
    }
    return null;
  }
}

function readLatestOtp(outboxFile, channel, identifier) {
  if (!existsSync(outboxFile)) return null;
  const lines = readFileSync(outboxFile, "utf8").trim().split("\n").filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const rec = JSON.parse(lines[i]);
    if (rec.channel === channel && rec.identifier === identifier) return rec;
  }
  return null;
}

function extractSessionCookie(res) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of setCookies) {
    const m = header.match(/app_session=([^;]+)/);
    if (m && m[1]) return `app_session=${m[1]}`;
  }
  throw new Error("Missing app_session Set-Cookie header");
}

test("end-to-end standalone OTP -> delivery count -> credit rule -> 10% loyalty coupon -> order", async (t) => {
  const Pg = await loadEmbeddedPostgres();
  if (!Pg && !process.env.TEST_DATABASE_URL) {
    t.skip("embedded-postgres and TEST_DATABASE_URL are unavailable");
    return;
  }

  let pg;
  let tempDir;
  let server;
  let prisma;

  const pgPort = 55489;
  const appPort = 34389;
  const sessionSecret = crypto.randomBytes(24).toString("hex");
  const outboxDir = mkdtempSync("/tmp/shoes-loyalty-otp-");
  const outboxFile = path.join(outboxDir, "otps.jsonl");
  writeFileSync(outboxFile, "", { encoding: "utf8", mode: 0o600 });

  try {
    let dbUrl = process.env.TEST_DATABASE_URL;
    if (!dbUrl) {
      tempDir = mkdtempSync("/tmp/shoes-loyalty-chain-");
      pg = new Pg({
        databaseDir: tempDir,
        port: pgPort,
        user: "tester",
        password: "local",
        persistent: false,
        onLog: () => {},
        onError: () => {},
      });
      await pg.initialise();
      await pg.start();
      dbUrl = `postgres://tester:local@127.0.0.1:${pgPort}/postgres`;
    }

    const appEnv = {
      ...process.env,
      DATABASE_URL: dbUrl,
      SESSION_SECRET: sessionSecret,
      SESSION_COOKIE_SECURE: "false",
      NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${appPort}`,
      OTP_SMS_PROVIDER: "mock",
      OTP_EMAIL_PROVIDER: "mock",
      OTP_ALLOW_TEST_OUTBOX: "1",
      OTP_TEST_OUTBOX_FILE: outboxFile,
      OTP_REAL_SEND_ENABLED: "false",
      LEGACY_TELEGRAM_AUTH_ENABLED: "false",
      NODE_ENV: "production",
    };

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: appEnv,
      stdio: "pipe",
    });

    const { PrismaClient } = require("@prisma/client");
    prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

    // Seed standalone ADMIN account (no Telegram dependency)
    await prisma.user.create({
      data: {
        authPhone: "09120000099",
        phoneVerifiedAt: new Date(),
        firstName: "مدیر",
        lastName: "آرتمان",
        role: "ADMIN",
      },
    });

    server = spawn(
      "node",
      ["node_modules/next/dist/bin/next", "start", "-p", String(appPort), "-H", "127.0.0.1"],
      { env: appEnv, stdio: "ignore" },
    );

    const base = `http://127.0.0.1:${appPort}/api`;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`${base}/auth/config`);
        if (res.ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }

    // Legacy Telegram endpoint must remain disabled (410)
    const legacyDisabled = await fetch(`${base}/validate-init`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: "test" }),
    });
    assert.equal(legacyDisabled.status, 410);

    async function otpLogin(phone) {
      const reqRes = await fetch(`${base}/auth/otp/request`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel: "PHONE", identifier: phone, purpose: "LOGIN" }),
      });
      assert.equal(reqRes.status, 200, `OTP request failed for ${phone}`);
      let rec = null;
      for (let i = 0; i < 20; i++) {
        rec = readLatestOtp(outboxFile, "PHONE", phone);
        if (rec?.code) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.ok(rec?.code, `OTP missing in outbox for ${phone}`);
      const verRes = await fetch(`${base}/auth/otp/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel: "PHONE", identifier: phone, purpose: "LOGIN", code: rec.code }),
      });
      assert.equal(verRes.status, 200, `OTP verify failed for ${phone}`);
      const json = await verRes.json();
      const user = json.user ?? json.data?.user;
      return { user, cookie: extractSessionCookie(verRes) };
    }

    // 1. Standalone OTP login for admin, customer 1, and customer 2
    const adminLogin = await otpLogin("09120000099");
    assert.equal(adminLogin.user.isAdmin, true);
    const adminCookie = adminLogin.cookie;

    const cust1Login = await otpLogin("09123456789");
    assert.equal(cust1Login.user.isAdmin, false);
    const cust1Id = cust1Login.user.id;
    const cust1Cookie = cust1Login.cookie;

    const cust2Login = await otpLogin("09121112233");
    const cust2Cookie = cust2Login.cookie;

    const adminHeaders = { "content-type": "application/json", cookie: adminCookie };
    const cust1Headers = { "content-type": "application/json", cookie: cust1Cookie };
    const cust2Headers = { "content-type": "application/json", cookie: cust2Cookie };

    // Non-admin customer cannot issue loyalty coupon (403)
    const nonAdminIssue = await fetch(`${base}/admin/loyalty-coupons`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({ userId: cust1Id, minOrders: 1, percent: 10 }),
    });
    assert.equal(nonAdminIssue.status, 403);

    // 2. Setup product, verified customer 1 one order below threshold (threshold = 2, current = 1), and deliver an order
    const mix12 = [38, 38, 39, 39, 40, 40, 41, 41, 42, 42, 43, 43];
    const prodRes = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        name: "کتونی عمده آزمون وفاداری",
        brand: "ایران استپس",
        price: 500000,
        category: "مردانه",
        subCategory: "کتونی",
        variants: [
          {
            color: "سفید",
            availabilityStatus: "AVAILABLE",
            images: [{ url: "/images/default-shoe.png" }],
            sizes: [{ pairSizes: mix12, stock: 10 }],
          },
        ],
      }),
    });
    assert.equal(prodRes.status, 200);
    const prod = (await prodRes.json()).product;
    const sizeId = prod.variants[0].sizes[0].id;

    // Configure credit threshold rule: 2 successful orders -> 50,000,000 limit
    const ruleRes = await fetch(`${base}/admin/credit-rules`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        minSuccessfulOrders: 2,
        creditLimit: 50000000,
        label: "آستانه آزمایشی ۲",
      }),
    });
    assert.equal(ruleRes.status, 200);

    // Verify customer and place 1 order below threshold (successfulOrdersCount = 1)
    await prisma.user.update({
      where: { id: cust1Id },
      data: { isVerified: true, successfulOrdersCount: 1, creditLimit: 0 },
    });

    const addCart1 = await fetch(`${base}/cart`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({ productId: prod.id, quantity: 1, color: "سفید", sizeId }),
    });
    assert.equal(addCart1.status, 200);

    const firstOrderRes = await fetch(`${base}/orders`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({
        customerName: "سارا احمدی",
        customerPhone: "09123456789",
        address: "تهران، خیابان انقلاب، پلاک ۱۰",
      }),
    });
    assert.equal(firstOrderRes.status, 200);
    const firstOrderId = (await firstOrderRes.json()).order.id;

    // Deliver order via real admin API -> count increments 1 -> 2, creditLimit -> 50,000,000
    const deliver1 = await fetch(`${base}/admin/orders`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ orderId: firstOrderId, status: "DELIVERED" }),
    });
    assert.equal(deliver1.status, 200);

    // Repeat DELIVERED -> idempotent, must NOT increment counter a second time
    const deliver2 = await fetch(`${base}/admin/orders`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ orderId: firstOrderId, status: "DELIVERED" }),
    });
    assert.equal(deliver2.status, 200);

    const profileJson = await (
      await fetch(`${base}/profile`, { headers: cust1Headers })
    ).json();
    assert.equal(profileJson.profile.successfulOrdersCount, 2);
    assert.equal(profileJson.profile.creditLimit, 50000000);

    // 3. Admin issues 10% loyalty coupon for cust1; cust1 orders 2 cartons of 12 pairs @ 500,000/pair
    const couponRes = await fetch(`${base}/admin/loyalty-coupons`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ userId: cust1Id, minOrders: 2, percent: 10 }),
    });
    assert.equal(couponRes.status, 201);
    const couponCode = (await couponRes.json()).coupon.code;
    assert.ok(couponCode.startsWith("SH-"));

    const addCart2 = await fetch(`${base}/cart`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({ productId: prod.id, quantity: 2, color: "سفید", sizeId }),
    });
    assert.equal(addCart2.status, 200);
    const cart2Json = await addCart2.json();
    assert.equal(cart2Json.cartItems[0].size.pairSizes.length, 12);
    assert.equal(cart2Json.cartItems[0].quantity, 2);

    const discountedOrderRes = await fetch(`${base}/orders`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({
        customerName: "سارا احمدی",
        customerPhone: "09123456789",
        address: "تهران، خیابان انقلاب، پلاک ۱۰",
        loyaltyCode: couponCode,
      }),
    });
    assert.equal(discountedOrderRes.status, 200);
    const discountedOrder = (await discountedOrderRes.json()).order;
    assert.equal(discountedOrder.items[0].quantity, 2);
    assert.equal(discountedOrder.items[0].price, 6000000);
    assert.equal(discountedOrder.loyaltyDiscount, 1200000);
    assert.equal(discountedOrder.total, 10800000);

    // Reuse by same customer must be rejected
    await fetch(`${base}/cart`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({ productId: prod.id, quantity: 1, color: "سفید", sizeId }),
    });
    const reuseRes = await fetch(`${base}/orders`, {
      method: "POST",
      headers: cust1Headers,
      body: JSON.stringify({
        customerName: "سارا احمدی",
        customerPhone: "09123456789",
        address: "تهران، خیابان انقلاب، پلاک ۱۰",
        loyaltyCode: couponCode,
      }),
    });
    assert.equal(reuseRes.status, 400);

    // Use by another customer must be rejected
    await fetch(`${base}/cart`, {
      method: "POST",
      headers: cust2Headers,
      body: JSON.stringify({ productId: prod.id, quantity: 1, color: "سفید", sizeId }),
    });
    const otherUserRes = await fetch(`${base}/orders`, {
      method: "POST",
      headers: cust2Headers,
      body: JSON.stringify({
        customerName: "علی رضایی",
        customerPhone: "09121112233",
        address: "کرج، خیابان بهار",
        loyaltyCode: couponCode,
      }),
    });
    assert.equal(otherUserRes.status, 400);
  } finally {
    server?.kill("SIGKILL");
    await prisma?.$disconnect().catch(() => {});
    await pg?.stop().catch(() => {});
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
    if (outboxDir) rmSync(outboxDir, { recursive: true, force: true });
  }
});
