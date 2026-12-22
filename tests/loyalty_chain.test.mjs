import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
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

function buildTelegramInitData(userObj, botToken) {
  const authDate = String(Math.floor(Date.now() / 1000));
  const userJson = JSON.stringify(userObj);
  const fields = {
    auth_date: authDate,
    query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
    user: userJson,
  };
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  const secretKey = crypto
    .createHmac("sha256", Buffer.from("WebAppData"))
    .update(botToken)
    .digest();
  const hash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString, "utf8")
    .digest("hex");

  const params = new URLSearchParams({ ...fields, hash });
  return params.toString();
}

function extractSessionCookie(res) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of setCookies) {
    const m = header.match(/telegram_session=([^;]+)/);
    if (m && m[1]) return `telegram_session=${m[1]}`;
  }
  throw new Error("Missing telegram_session Set-Cookie header");
}

test("end-to-end validate-init -> delivery count -> credit rule -> 10% loyalty coupon -> order", async (t) => {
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
  const botToken = "test-bot-token-for-hmac-verification";
  const sessionSecret = "test-session-secret-loyalty-chain";
  const adminTelegramId = "999888777";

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
      TELEGRAM_BOT_TOKEN: botToken,
      SESSION_SECRET: sessionSecret,
      ADMIN_TELEGRAM_ID: adminTelegramId,
      NEXT_PUBLIC_ADMIN_USER_ID: adminTelegramId,
      NODE_ENV: "production",
    };

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: appEnv,
      stdio: "pipe",
    });

    const { PrismaClient } = require("@prisma/client");
    prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

    server = spawn(
      "node",
      ["node_modules/next/dist/bin/next", "start", "-p", String(appPort), "-H", "127.0.0.1"],
      { env: appEnv, stdio: "ignore" },
    );

    const base = `http://127.0.0.1:${appPort}/api`;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`${base}/products`);
        if (res.ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }

    // 1. Validate initData for configured admin, customer 1, and customer 2
    const adminInit = buildTelegramInitData(
      { id: Number(adminTelegramId), first_name: "مدیر", username: "shop_admin" },
      botToken,
    );
    const cust1Init = buildTelegramInitData(
      { id: 111222333, first_name: "سارا", last_name: "احمدی", username: "sara_test" },
      botToken,
    );
    const cust2Init = buildTelegramInitData(
      { id: 444555666, first_name: "علی", last_name: "رضایی", username: "ali_test" },
      botToken,
    );

    const adminLoginRes = await fetch(`${base}/validate-init`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: adminInit }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminLoginJson = await adminLoginRes.json();
    assert.equal(adminLoginJson.user.isAdmin, true);
    const adminCookie = extractSessionCookie(adminLoginRes);

    const cust1LoginRes = await fetch(`${base}/validate-init`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: cust1Init }),
    });
    assert.equal(cust1LoginRes.status, 200);
    const cust1LoginJson = await cust1LoginRes.json();
    assert.equal(cust1LoginJson.user.isAdmin, false);
    const cust1Id = cust1LoginJson.user.id;
    const cust1Cookie = extractSessionCookie(cust1LoginRes);

    const cust2LoginRes = await fetch(`${base}/validate-init`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: cust2Init }),
    });
    assert.equal(cust2LoginRes.status, 200);
    const cust2Cookie = extractSessionCookie(cust2LoginRes);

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
  }
});
