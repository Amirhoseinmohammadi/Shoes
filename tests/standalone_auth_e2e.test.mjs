import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn } from "node:child_process";
import { PrismaClient } from "@prisma/client";

async function loadEmbeddedPostgres() {
  const candidates = [
    "embedded-postgres",
    "/tmp/shoes-auth-db/node_modules/embedded-postgres/dist/index.js",
    "/tmp/shoes-checkout-db/node_modules/embedded-postgres/dist/index.js",
  ];
  for (const c of candidates) {
    try {
      if (c.startsWith("/") && !existsSync(c)) continue;
      return (await import(c)).default;
    } catch {
      // try next
    }
  }
  return null;
}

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
    if (rec.channel === channel && rec.identifier === identifier) {
      return rec;
    }
  }
  return null;
}

function extractCookies(res, existingJar = new Map()) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of setCookies) {
    const pair = header.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) {
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (!value || /max-age=0/i.test(header)) existingJar.delete(name);
      else existingJar.set(name, value);
    }
  }
  return existingJar;
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function buildTelegramInitData(userObj, botToken) {
  const authDate = String(Math.floor(Date.now() / 1000));
  const fields = {
    auth_date: authDate,
    query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
    user: JSON.stringify(userObj),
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
  return new URLSearchParams({ ...fields, hash }).toString();
}

async function waitForServer(baseUrl, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/config`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become ready at ${baseUrl}`);
}

class ChromeCDP {
  constructor(chromeProc, ws, userDataDir) {
    this.chromeProc = chromeProc;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this.nextId = 1;
    this.pending = new Map();
    this.networkUrls = [];
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.method === "Network.requestWillBeSent" && msg.params?.request?.url) {
        this.networkUrls.push(msg.params.request.url);
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  static async launch(width = 360, height = 780) {
    const port = await getFreePort();
    const userDataDir = mkdtempSync(path.join(os.tmpdir(), "shoes-cdp-"));
    const chromeProc = spawn(
      "/usr/bin/google-chrome",
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
        `--window-size=${width},${height}`,
        "about:blank",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );

    let targets = null;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (res.ok) {
          targets = await res.json();
          if (targets.some((t) => t.type === "page" && t.webSocketDebuggerUrl)) break;
        }
      } catch {
        // wait
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    const pageTarget = targets?.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (!pageTarget) {
      chromeProc.kill("SIGKILL");
      throw new Error("Could not connect to Chrome CDP");
    }

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    const cdp = new ChromeCDP(chromeProc, ws, userDataDir);
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: true,
    });
    return cdp;
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async goto(url) {
    await this.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 1200));
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `CDP eval error: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception?.description || "")}`,
      );
    }
    return res.result?.value;
  }

  async waitFor(expression, timeoutMs = 15_000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(expression);
      if (ok) return ok;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  }

  async setCookie(name, value, url) {
    await this.send("Network.setCookie", {
      name,
      value,
      url,
      httpOnly: true,
      sameSite: "Lax",
    });
  }

  async close() {
    try {
      this.ws.close();
    } catch {}
    try {
      this.chromeProc.kill("SIGTERM");
    } catch {}
    try {
      rmSync(this.userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

test("standalone web auth, migration, RBAC, and 360px mobile E2E", async () => {
  const workDir = mkdtempSync(path.join(os.tmpdir(), "shoes-auth-e2e-"));
  const outboxFile = path.join(workDir, "otps.jsonl");
  const pgDir = path.join(workDir, "pgdata");
  writeFileSync(outboxFile, "", { encoding: "utf8", mode: 0o600 });

  let pg = null;
  let dbUrl = process.env.TEST_DATABASE_URL || "";
  if (!dbUrl) {
    const EmbeddedPostgres = await loadEmbeddedPostgres();
    assert.ok(
      EmbeddedPostgres,
      "Neither TEST_DATABASE_URL nor embedded-postgres is available",
    );
    const pgPort = await getFreePort();
    pg = new EmbeddedPostgres({
      databaseDir: pgDir,
      user: "postgres",
      password: "postgres",
      port: pgPort,
      persistent: false,
    });
    await pg.initialise();
    await pg.start();
    await pg.createDatabase("shoes_test");
    dbUrl = `postgresql://postgres:postgres@127.0.0.1:${pgPort}/shoes_test?schema=public`;
  }

  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  let serverProc = null;
  let serverLogs = "";
  let cdp = null;

  try {
    // 1. Apply all migrations on temp DB ONLY
    execFileSync(
      "npx",
      ["prisma", "migrate", "deploy", "--schema=./prisma/schema.prisma"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "pipe",
      },
    );

    // Seed one carton product for browser E2E
    const product = await prisma.product.create({
      data: {
        name: "مدل تستی استقلال وب",
        brand: "Artman",
        price: 500_000,
        category: "مردانه",
        subCategory: "روزمره",
        description: "محصول آزمون پذیرش وب مستقل",
        image: "/images/default-shoe.png",
        isActive: true,
        variants: {
          create: {
            color: "مشکی",
            availabilityStatus: "AVAILABLE",
            images: { create: { url: "/images/default-shoe.png" } },
            sizes: {
              create: {
                size: "کارتن ۱۰ جفتی (۴۰×۳، ۴۱×۳، ۴۲×۴)",
                pairSizes: [40, 40, 40, 41, 41, 41, 42, 42, 42, 42],
                stock: 5,
              },
            },
          },
        },
      },
      include: { variants: { include: { sizes: true } } },
    });
    const testSize = product.variants[0].sizes[0];

    const appPort = await getFreePort();
    const baseUrl = `http://127.0.0.1:${appPort}`;
    const sessionSecret = crypto.randomBytes(24).toString("hex");
    const legacyBotToken = "123456:TEST_LEGACY_BOT_TOKEN_FOR_MIGRATION";

    serverProc = spawn(
      path.join(process.cwd(), "node_modules", ".bin", "next"),
      ["start", "-p", String(appPort), "-H", "127.0.0.1"],
      {
        cwd: process.cwd(),
        detached: true,
        env: {
          ...process.env,
          NODE_ENV: "production",
          DATABASE_URL: dbUrl,
          SESSION_SECRET: sessionSecret,
          SESSION_COOKIE_SECURE: "false",
          NEXT_PUBLIC_APP_URL: baseUrl,
          OTP_SMS_PROVIDER: "mock",
          OTP_EMAIL_PROVIDER: "mock",
          OTP_ALLOW_TEST_OUTBOX: "1",
          OTP_TEST_OUTBOX_FILE: outboxFile,
          OTP_REAL_SEND_ENABLED: "false",
          LEGACY_TELEGRAM_AUTH_ENABLED: "true",
          TELEGRAM_BOT_TOKEN: legacyBotToken,
          ADMIN_TELEGRAM_ID: "",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    serverProc.stdout.on("data", (d) => (serverLogs += String(d)));
    serverProc.stderr.on("data", (d) => (serverLogs += String(d)));

    await waitForServer(baseUrl);

    const observedOtpCodes = new Set();
    const api = async (urlPath, opts = {}, jar = null) => {
      const headers = {
        "Content-Type": "application/json",
        ...(opts.headers || {}),
      };
      if (jar && jar.size) headers.Cookie = cookieHeader(jar);
      const res = await fetch(`${baseUrl}${urlPath}`, { ...opts, headers });
      const text = await res.text();
      for (const code of observedOtpCodes) {
        assert.ok(!text.includes(code), `OTP leaked in API response of ${urlPath}!`);
      }
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {}
      if (jar) extractCookies(res, jar);
      return { res, status: res.status, json, text };
    };

    // --- Test A: Config check ---
    const cfg = await api("/api/auth/config");
    assert.equal(cfg.status, 200);
    assert.equal(cfg.json.smsEnabled, true);
    assert.equal(cfg.json.emailEnabled, true);

    const passwordJar = new Map();
    const password = crypto.randomBytes(16).toString("hex");
    const phone = "09120004321";
    const passwordRequest = (fields, jar) => api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ phone, password, ...fields }),
    }, jar);
    const signup = await passwordRequest({
      action: "register", phone: "+۹۸۹۱۲۰۰۰۴۳۲۱", role: "ADMIN",
    }, passwordJar);
    assert.equal(signup.status, 200);
    assert.equal(signup.json.user.role, "CUSTOMER");
    assert.equal(signup.json.user.phoneVerified, false);
    assert.equal(signup.json.user.authPhone, phone);
    assert.ok(!signup.text.includes(password) && !signup.text.includes("passwordHash"));
    assert.equal((await api("/api/auth/session", {}, passwordJar)).status, 200);
    assert.equal((await passwordRequest({ action: "register", password: "different-password" })).status, 409);
    assert.equal((await passwordRequest({ password: "different-password" })).status, 401);
    assert.equal((await passwordRequest({})).json.user.id, signup.json.user.id);
    for (let attempt = 0; attempt < 6; attempt++) {
      assert.equal((await passwordRequest({ password: "wrong-password" })).status, 401);
    }
    assert.equal((await passwordRequest({ password: "wrong-password" })).status, 429);

    // --- Test B: Phone registration with +98 & Persian digits, re-login with 09 ---
    const phoneJar = new Map();
    const reqPhone = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: "+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹" }),
    });
    assert.equal(reqPhone.status, 200, JSON.stringify(reqPhone.json));
    const phoneOtp = readLatestOtp(outboxFile, "PHONE", "09123456789");
    assert.ok(phoneOtp?.code);
    observedOtpCodes.add(phoneOtp.code);
    assert.ok(!reqPhone.text.includes(phoneOtp.code));

    // Resend cooldown rate limit (429)
    const reqRate = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: "09123456789" }),
    });
    assert.equal(reqRate.status, 429);
    assert.equal(reqRate.json.code, "RATE_LIMITED");
    assert.ok(reqRate.json.retryAfterSeconds > 0);

    // Wrong OTP decrements remainingAttempts
    const wrongOtp = phoneOtp.code === "000000" ? "111111" : "000000";
    const badVerify = await api("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        channel: "PHONE",
        identifier: "09123456789",
        code: wrongOtp,
      }),
    });
    assert.equal(badVerify.status, 400);
    assert.equal(badVerify.json.code, "OTP_WRONG");
    assert.equal(badVerify.json.remainingAttempts, 4);

    // Valid OTP login (public signup must ALWAYS be CUSTOMER even if role=ADMIN passed)
    const okVerify = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "۰۹۱۲۳۴۵۶۷۸۹",
          code: phoneOtp.code,
          role: "ADMIN",
          isAdmin: true,
        }),
      },
      phoneJar,
    );
    assert.equal(okVerify.status, 200, JSON.stringify(okVerify.json));
    assert.equal(okVerify.json.isNewUser, true);
    assert.equal(okVerify.json.user.role, "CUSTOMER");
    assert.equal(okVerify.json.user.isAdmin, false);
    assert.equal(okVerify.json.user.authPhone, "09123456789");
    assert.equal(okVerify.json.user.phoneVerified, true);
    assert.equal(okVerify.json.user.isVerified, false); // commercial credit independent!
    const phoneUserId = okVerify.json.user.id;

    // Replay consumed OTP -> OTP_USED
    const replay = await api("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        channel: "PHONE",
        identifier: "09123456789",
        code: phoneOtp.code,
      }),
    });
    assert.equal(replay.status, 400);
    assert.equal(replay.json.code, "OTP_USED");

    // Backdate cooldown in DB and re-login -> SAME User.id
    await prisma.authOtp.updateMany({
      where: { identifier: "09123456789" },
      data: { createdAt: new Date(Date.now() - 2 * 60_000) },
    });
    const reqPhone2 = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: "09123456789" }),
    });
    assert.equal(reqPhone2.status, 200);
    const phoneOtp2 = readLatestOtp(outboxFile, "PHONE", "09123456789");
    observedOtpCodes.add(phoneOtp2.code);
    const relogin = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "+989123456789",
          code: phoneOtp2.code,
        }),
      },
      new Map(),
    );
    assert.equal(relogin.status, 200);
    assert.equal(relogin.json.isNewUser, false);
    assert.equal(relogin.json.user.id, phoneUserId);

    // Expired OTP test
    await prisma.authOtp.updateMany({
      where: { identifier: "09123456789" },
      data: { createdAt: new Date(Date.now() - 5 * 60_000) },
    });
    const reqExp = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: "09123456789" }),
    });
    assert.equal(reqExp.status, 200);
    const expOtp = readLatestOtp(outboxFile, "PHONE", "09123456789");
    observedOtpCodes.add(expOtp.code);
    await prisma.authOtp.updateMany({
      where: { identifier: "09123456789", consumedAt: null },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });
    const expVerify = await api("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        channel: "PHONE",
        identifier: "09123456789",
        code: expOtp.code,
      }),
    });
    assert.equal(expVerify.status, 400);
    assert.equal(expVerify.json.code, "OTP_EXPIRED");

    // --- Test C: Email OTP registration & re-login ---
    const emailJar = new Map();
    const reqEmail = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "EMAIL", identifier: " Buyer@Example.COM " }),
    });
    assert.equal(reqEmail.status, 200);
    const emailOtp = readLatestOtp(outboxFile, "EMAIL", "buyer@example.com");
    assert.ok(emailOtp?.code);
    observedOtpCodes.add(emailOtp.code);
    const okEmail = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "EMAIL",
          identifier: "buyer@example.com",
          code: emailOtp.code,
        }),
      },
      emailJar,
    );
    assert.equal(okEmail.status, 200);
    assert.equal(okEmail.json.user.authEmail, "buyer@example.com");
    assert.equal(okEmail.json.user.emailVerified, true);
    assert.notEqual(okEmail.json.user.id, phoneUserId);
    const emailUserId = okEmail.json.user.id;

    // Customer denied admin panel APIs (403)
    const custAdminUsers = await api("/api/admin/users", {}, phoneJar);
    assert.equal(custAdminUsers.status, 403);
    const custAdminRec = await api("/api/admin/recovery", {}, phoneJar);
    assert.equal(custAdminRec.status, 403);
    const custAdminProd = await api(
      "/api/products",
      { method: "POST", body: JSON.stringify({}) },
      phoneJar,
    );
    assert.equal(custAdminProd.status, 403);

    // --- Test D: No auto-merge on matching legacy profile phone + legacy migration ---
    const legacyUser = await prisma.user.create({
      data: {
        telegramId: "99887766",
        username: "legacy_vip",
        firstName: "مشتری",
        lastName: "قدیمی",
        phone: "09123456789", // matches phoneUserId's verified authPhone! Must NOT auto-merge!
        isVerified: true, // commercial credit verified
        creditLimit: 50_000_000,
        creditUsed: 0,
        successfulOrdersCount: 3,
      },
    });
    const legacyOrder = await prisma.order.create({
      data: {
        userId: legacyUser.id,
        status: "DELIVERED",
        total: 12_000_000,
        customerName: "مشتری قدیمی",
        customerPhone: "09123456789",
        address: "تهران، بازار بزرگ",
        trackingCode: "LEG-1001",
      },
    });
    const legacyCoupon = await prisma.loyaltyCoupon.create({
      data: {
        userId: legacyUser.id,
        code: "SH-LEGACY01",
        minOrders: 3,
        percent: 10,
      },
    });

    // Confirm phoneUserId did NOT auto-merge with legacyUser
    assert.notEqual(phoneUserId, legacyUser.id);
    const legacyOrdersBefore = await prisma.order.count({
      where: { userId: legacyUser.id },
    });
    assert.equal(legacyOrdersBefore, 1);

    // Authenticate legacy user via legacy Telegram bridge
    const legacyJar = new Map();
    const initData = buildTelegramInitData(
      { id: 99887766, first_name: "مشتری", last_name: "قدیمی", username: "legacy_vip" },
      legacyBotToken,
    );
    const legAuth = await api(
      "/api/validate-init",
      { method: "POST", body: JSON.stringify({ initData }) },
      legacyJar,
    );
    assert.equal(legAuth.status, 200);
    assert.equal(legAuth.json.user.id, legacyUser.id);

    // Legacy tries linking phone already owned by phoneUserId -> 409 IDENTIFIER_CONFLICT!
    const conflictReq = await api(
      "/api/auth/otp/request",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09123456789",
          purpose: "LINK",
        }),
      },
      legacyJar,
    );
    assert.equal(conflictReq.status, 409);
    assert.equal(conflictReq.json.code, "IDENTIFIER_CONFLICT");

    // Legacy links a new verified phone (09350001122) -> keeps same User.id, orders, credit, coupon!
    const legLinkReq = await api(
      "/api/auth/otp/request",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09350001122",
          purpose: "LINK",
        }),
      },
      legacyJar,
    );
    assert.equal(legLinkReq.status, 200);
    const legLinkOtp = readLatestOtp(outboxFile, "PHONE", "09350001122");
    observedOtpCodes.add(legLinkOtp.code);

    // Cross-user OTP reuse prevention: emailUser cannot consume legacyUser's LINK OTP
    const crossVerify = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09350001122",
          code: legLinkOtp.code,
          purpose: "LINK",
        }),
      },
      emailJar,
    );
    assert.equal(crossVerify.status, 400);

    // Valid LINK by legacyUser succeeds
    const legLinkVerify = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09350001122",
          code: legLinkOtp.code,
          purpose: "LINK",
        }),
      },
      legacyJar,
    );
    assert.equal(legLinkVerify.status, 200);
    assert.equal(legLinkVerify.json.user.id, legacyUser.id);
    assert.equal(legLinkVerify.json.user.authPhone, "09350001122");
    assert.equal(legLinkVerify.json.user.phoneVerified, true);
    assert.equal(legLinkVerify.json.user.isVerified, true);
    assert.ok(legLinkVerify.json.user.legacyMigratedAt);

    // Verify orders, credit & coupon stayed attached to legacyUser.id
    const legacyProfile = await api("/api/profile", {}, legacyJar);
    assert.equal(legacyProfile.json.profile.id, legacyUser.id);
    assert.equal(legacyProfile.json.profile.creditLimit, 50_000_000);
    assert.equal(
      legacyProfile.json.loyaltyCoupons.some((c) => c.id === legacyCoupon.id),
      true,
    );
    const legacyOrders = await api("/api/orders", {}, legacyJar);
    assert.equal(
      legacyOrders.json.orders.some((o) => o.id === legacyOrder.id),
      true,
    );

    // --- Test E: Recovery & Conflict Resolution by Server-Side Admin ---
    const recCreate = await api(
      "/api/auth/recovery",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: "09123456789",
          claimedName: "مشتری قدیمی",
          claimedTelegram: "@legacy_vip",
          lastOrderRef: "LEG-1001",
          note: "تعارض شماره هنگام مهاجرت",
        }),
      },
      legacyJar,
    );
    assert.equal(recCreate.status, 201);
    const recId = recCreate.json.request.id;

    // Promote emailUser to ADMIN via scripts/set-admin.mjs (independent of Telegram!)
    execFileSync(
      "node",
      ["scripts/set-admin.mjs", "--email", "buyer@example.com", "--role", "ADMIN"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "pipe",
      },
    );

    // Old emailJar session is invalidated immediately because sessionVersion incremented!
    const staleAdmin = await api("/api/admin/users", {}, emailJar);
    assert.equal(staleAdmin.status, 401);

    // Re-login admin via email OTP
    await prisma.authOtp.updateMany({
      where: { identifier: "buyer@example.com" },
      data: { createdAt: new Date(Date.now() - 5 * 60_000) },
    });
    const adminOtpReq = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "EMAIL", identifier: "buyer@example.com" }),
    });
    assert.equal(adminOtpReq.status, 200);
    const adminOtp = readLatestOtp(outboxFile, "EMAIL", "buyer@example.com");
    observedOtpCodes.add(adminOtp.code);
    const adminJar = new Map();
    const adminLogin = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "EMAIL",
          identifier: "buyer@example.com",
          code: adminOtp.code,
        }),
      },
      adminJar,
    );
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.json.user.id, emailUserId);
    assert.equal(adminLogin.json.user.role, "ADMIN");
    assert.equal(adminLogin.json.user.isAdmin, true);

    // Admin views users & migration statuses
    const adminUsersRes = await api(
      "/api/admin/users?migrationStatus=MIGRATED",
      {},
      adminJar,
    );
    assert.equal(adminUsersRes.status, 200);
    assert.ok(adminUsersRes.json.users.some((u) => u.id === legacyUser.id));

    // Admin views recovery queue & sees conflictOwner = phoneUserId
    const adminRecList = await api("/api/admin/recovery?status=PENDING", {}, adminJar);
    assert.equal(adminRecList.status, 200);
    const recRow = adminRecList.json.requests.find((r) => r.id === recId);
    assert.ok(recRow);
    assert.equal(recRow.conflictOwner?.id, phoneUserId);

    // Admin resolves conflict transferring 09123456789 from phoneUserId to legacyUser
    const resolveRes = await api(
      "/api/admin/recovery",
      {
        method: "PATCH",
        body: JSON.stringify({
          requestId: recId,
          action: "RESOLVE_CONFLICT",
          targetUserId: legacyUser.id,
          releaseFromUserId: phoneUserId,
          resolutionNote: "تأیید مالکیت با فاکتور LEG-1001",
        }),
      },
      adminJar,
    );
    assert.equal(resolveRes.status, 200, JSON.stringify(resolveRes.json));
    assert.equal(resolveRes.json.request.status, "RESOLVED");

    // Previous owner's session is revoked!
    const oldOwnerSession = await api("/api/auth/session", {}, phoneJar);
    assert.equal(oldOwnerSession.status, 401);

    // --- Test F: 360px Mobile Browser E2E (Zero Telegram SDK!) ---
    cdp = await ChromeCDP.launch(360, 780);
    await cdp.goto(`${baseUrl}/`);
    await cdp.waitFor("document.readyState === 'complete'");

    // Confirm zero Telegram SDK loaded or requested
    const hasTg = await cdp.eval("Boolean(window.Telegram)");
    assert.equal(hasTg, false, "window.Telegram should not exist on standalone web");
    assert.ok(
      !cdp.networkUrls.some((u) => u.includes("telegram.org")),
      `Unexpected telegram.org network request: ${cdp.networkUrls.filter((u) => u.includes("telegram.org")).join(",")}`,
    );

    const homeOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(homeOverflow <= 1, `Home 360px overflow: ${homeOverflow}`);

    // Guest adds carton to localStorage cart & visits /cart
    const guestCartItem = [
      {
        id: Date.now(),
        productId: product.id,
        name: product.name,
        brand: product.brand,
        price: 500_000 * testSize.pairSizes.length,
        originalPrice: 500_000 * testSize.pairSizes.length,
        image: "/images/default-shoe.png",
        quantity: 1,
        color: "مشکی",
        size: testSize.size,
        pairSizes: testSize.pairSizes,
        sizeId: testSize.id,
        stock: testSize.stock,
      },
    ];
    await cdp.eval(
      `localStorage.setItem("guest_cart_cartons_v1", JSON.stringify(${JSON.stringify(guestCartItem)}))`,
    );
    await cdp.goto(`${baseUrl}/cart`);
    await cdp.waitFor("document.body.innerText.includes('مدل تستی استقلال وب')");
    const cartText = await cdp.eval("document.body.innerText");
    assert.ok(!cartText.includes("تلگرام"), "Cart page must not ask for Telegram");

    // Navigate to login preserving checkout step
    await cdp.goto(`${baseUrl}/login?next=${encodeURIComponent("/cart?checkout=1")}`);
    await cdp.waitFor("[...document.querySelectorAll('button')].some(b => b.innerText.includes('ورود با کد'))");
    await cdp.eval("[...document.querySelectorAll('button')].find(b => b.innerText.includes('ورود با کد')).click()");
    await cdp.waitFor("!document.querySelector('#password-login-phone')");
    await cdp.waitFor("document.querySelector('input[type=\"tel\"]') !== null");
    const loginOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(loginOverflow <= 1, `Login 360px overflow: ${loginOverflow}`);

    // Request OTP for fresh buyer mobile via UI
    const buyerPhone = "09198765432";
    await cdp.eval(`(() => {
      const inp = document.querySelector('input[type="tel"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '${buyerPhone}');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.form.requestSubmit();
    })()`);
    await cdp.waitFor("document.querySelector('input[inputmode=\"numeric\"]') !== null");

    const buyerOtp = readLatestOtp(outboxFile, "PHONE", buyerPhone);
    assert.ok(buyerOtp?.code);
    observedOtpCodes.add(buyerOtp.code);

    // Verify OTP via UI -> redirects to /cart?checkout=1 with preserved cart and open CheckoutModal!
    await cdp.eval(`(() => {
      const inp = document.querySelector('input[inputmode="numeric"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '${buyerOtp.code}');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.form.requestSubmit();
    })()`);

    await cdp.waitFor(
      "window.location.pathname === '/cart' && document.querySelector('[role=\"dialog\"]') !== null",
      20_000,
    );
    const modalText = await cdp.eval(
      "document.querySelector('[role=\"dialog\"]')?.innerText || ''",
    );
    assert.ok(modalText.includes("مدل تستی استقلال وب"), "Guest cart item lost after login!");
    assert.ok(!modalText.includes("تلگرام"), "CheckoutModal must not ask for Telegram");

    // Fill receiver details and submit carton order
    await cdp.waitFor(`document.querySelector('[autocomplete=tel]')?.value === '${buyerPhone}'`);
    await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const nameInp = dialog.querySelector('input[autoComplete="name"], input[type="text"]');
      const addrInp = dialog.querySelector('textarea[name="address"]');
      const phoneInp = dialog.querySelector('input[type="tel"]');
      const setVal = (el, val) => {
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setVal(nameInp, 'خریدار وب موبایل');
      setVal(phoneInp, '${buyerPhone}');
      setVal(addrInp, 'تهران، خیابان ولیعصر، پلاک ۱۲');
    })()`);
    await cdp.waitFor("document.querySelector('[role=dialog] button[type=submit]')?.disabled === false");
    await cdp.eval("document.querySelector('[role=dialog] form').requestSubmit()");
    await cdp.waitFor("document.body.innerText.includes('سفارش شما ثبت شد')", 15_000);

    // Go to /orders and verify order appears & no horizontal overflow at 360px
    await cdp.goto(`${baseUrl}/orders`);
    await cdp.waitFor("document.body.innerText.includes('مدل تستی استقلال وب')", 15_000);
    const ordersOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(ordersOverflow <= 1, `Orders 360px overflow: ${ordersOverflow}`);

    // Verify /profile at 360px
    await cdp.goto(`${baseUrl}/profile`);
    await cdp.waitFor("document.body.innerText.includes('09198765432')", 15_000);
    const profileOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(profileOverflow <= 1, `Profile 360px overflow: ${profileOverflow}`);

    // Verify Admin pages at 360px
    const adminCookie = adminJar.get("app_session");
    assert.ok(adminCookie);
    await cdp.setCookie("app_session", adminCookie, baseUrl);
    await cdp.goto(`${baseUrl}/admin/users`);
    await cdp.waitFor("document.body.innerText.includes('مشتری قدیمی')", 15_000);
    const adminUsersOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(adminUsersOverflow <= 1, `Admin users 360px overflow: ${adminUsersOverflow}`);

    await cdp.goto(`${baseUrl}/admin/recovery`);
    await cdp.waitFor("document.body.innerText.includes('LEG-1001')", 15_000);
    const adminRecOverflow = await cdp.eval(
      "document.documentElement.scrollWidth - window.innerWidth",
    );
    assert.ok(adminRecOverflow <= 1, `Admin recovery 360px overflow: ${adminRecOverflow}`);

    // Check server logs never contain any OTP code!
    for (const code of observedOtpCodes) {
      assert.ok(!serverLogs.includes(code), "OTP code leaked in server logs!");
    }

    console.log("STANDALONE_AUTH_E2E_PASS");
  } finally {
    await cdp?.close();
    if (serverProc) {
      try {
        process.kill(-serverProc.pid, "SIGTERM");
      } catch {
        serverProc.kill("SIGTERM");
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    await prisma.$disconnect().catch(() => {});
    if (pg) {
      await pg.stop().catch(() => {});
    }
    rmSync(workDir, { recursive: true, force: true });
  }
});
