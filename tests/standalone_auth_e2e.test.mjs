import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || "";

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

function readLatestOtp(outboxFile, channel, identifier, purpose = null) {
  if (!existsSync(outboxFile)) return null;
  const lines = readFileSync(outboxFile, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const rec = JSON.parse(lines[i]);
    if (
      rec.channel === channel &&
      rec.identifier === identifier &&
      (purpose === null || rec.purpose === purpose)
    ) {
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
    await cdp.setViewport(width, height, width < 640);
    return cdp;
  }

  async setViewport(width, height, mobile = width < 640) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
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
    await new Promise((r) => setTimeout(r, 1100));
  }

  async screenshot(name) {
    if (!SCREENSHOT_DIR) return;
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
    const res = await this.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.join(SCREENSHOT_DIR, `${name}.png`), Buffer.from(res.data, "base64"));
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

  async clearCookies() {
    await this.send("Network.clearBrowserCookies");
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

test("Artman Shoes auth, password change, SMS OTP reset, admin isolation, and responsive UI E2E", async () => {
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
    await prisma.product.create({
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
    });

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

    const clearResetAttempts = async () => {
      await prisma.passwordAttempt.deleteMany({});
    };

    // --- Test A: Config check ---
    const cfg = await api("/api/auth/config");
    assert.equal(cfg.status, 200);
    assert.equal(cfg.json.smsEnabled, true);
    assert.equal(cfg.json.emailEnabled, true);

    // --- Test B: Registration validation (incomplete, invalid email, password mismatch, bcrypt limit) ---
    const incompleteReg = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ action: "register", phone: "09120004321" }),
    });
    assert.equal(incompleteReg.status, 400);
    assert.ok(incompleteReg.json.fieldErrors?.firstName);
    assert.ok(incompleteReg.json.fieldErrors?.lastName);
    assert.ok(incompleteReg.json.fieldErrors?.password);
    assert.ok(incompleteReg.json.fieldErrors?.confirmPassword);

    const badEmailReg = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        action: "register",
        firstName: "علی",
        lastName: "رضایی",
        phone: "09120004321",
        email: "not-an-email",
        password: "Password123",
        confirmPassword: "Password123",
      }),
    });
    assert.equal(badEmailReg.status, 400);
    assert.ok(badEmailReg.json.fieldErrors?.email);

    const mismatchReg = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        action: "register",
        firstName: "علی",
        lastName: "رضایی",
        phone: "09120004321",
        password: "Password123",
        confirmPassword: "Password456",
      }),
    });
    assert.equal(mismatchReg.status, 400);
    assert.ok(mismatchReg.json.fieldErrors?.confirmPassword);

    const tooLongPwd = "a".repeat(73);
    const bcryptLimitReg = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        action: "register",
        firstName: "علی",
        lastName: "رضایی",
        phone: "09120004321",
        password: tooLongPwd,
        confirmPassword: tooLongPwd,
      }),
    });
    assert.equal(bcryptLimitReg.status, 400);
    assert.ok(bcryptLimitReg.json.fieldErrors?.password);

    // --- Test C: Registration WITHOUT email (with Persian digits, role spoof ignored) ---
    const phone1 = "09120004321";
    const pass1 = "ArtmanPass1!";
    const jar1A = new Map();
    const jar1B = new Map();
    const regNoEmail = await api(
      "/api/auth/password",
      {
        method: "POST",
        body: JSON.stringify({
          action: "register",
          firstName: "علی",
          lastName: "محمدی",
          phone: "+۹۸ ۹۱۲ ۰۰۰ ۴۳۲۱",
          password: pass1,
          confirmPassword: pass1,
          role: "ADMIN",
          isAdmin: true,
        }),
      },
      jar1A,
    );
    assert.equal(regNoEmail.status, 200, JSON.stringify(regNoEmail.json));
    assert.equal(regNoEmail.json.user.role, "CUSTOMER");
    assert.equal(regNoEmail.json.user.first_name, "علی");
    assert.equal(regNoEmail.json.user.last_name, "محمدی");
    assert.equal(regNoEmail.json.user.authPhone, phone1);
    assert.equal(regNoEmail.json.user.phoneVerified, false);
    assert.equal(regNoEmail.json.user.authEmail, null);
    assert.ok(!regNoEmail.text.includes("passwordHash") && !regNoEmail.text.includes(pass1));
    const user1Id = regNoEmail.json.user.id;

    // Duplicate mobile rejected (409)
    const dupPhone = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        action: "register",
        firstName: "تست",
        lastName: "تکراری",
        phone: phone1,
        password: "AnotherPassword1!",
        confirmPassword: "AnotherPassword1!",
      }),
    });
    assert.equal(dupPhone.status, 409);
    assert.ok(dupPhone.json.fieldErrors?.phone);

    // --- Test D: Registration WITH email ---
    const phone2 = "09123456789";
    const email2 = "buyer@example.com";
    const pass2 = "BuyerPass2!";
    const jar2 = new Map();
    const regWithEmail = await api(
      "/api/auth/password",
      {
        method: "POST",
        body: JSON.stringify({
          action: "register",
          firstName: "مریم",
          lastName: "کریمی",
          phone: "٠٩١٢٣٤٥٦٧٨٩", // Arabic digits!
          email: "  Buyer@Example.COM  ",
          password: pass2,
          confirmPassword: pass2,
        }),
      },
      jar2,
    );
    assert.equal(regWithEmail.status, 200, JSON.stringify(regWithEmail.json));
    assert.equal(regWithEmail.json.user.first_name, "مریم");
    assert.equal(regWithEmail.json.user.last_name, "کریمی");
    assert.equal(regWithEmail.json.user.authPhone, phone2);
    assert.equal(regWithEmail.json.user.authEmail, email2);
    assert.equal(regWithEmail.json.user.emailVerified, false);
    const user2Id = regWithEmail.json.user.id;

    // --- Test E: OTP MUST NOT bypass mandatory registration or allow unverified phone/email login ---
    const otpNewUserReq = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: "09998887766" }),
    });
    assert.equal(otpNewUserReq.status, 404);
    assert.equal(otpNewUserReq.json.code, "ACCOUNT_NOT_FOUND");

    const otpUnverifiedPhoneReq = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: phone1 }),
    });
    assert.equal(otpUnverifiedPhoneReq.status, 403);
    assert.equal(otpUnverifiedPhoneReq.json.code, "PASSWORD_REQUIRED");

    const otpUnverifiedEmailReq = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "EMAIL", identifier: email2 }),
    });
    assert.equal(otpUnverifiedEmailReq.status, 403);
    assert.equal(otpUnverifiedEmailReq.json.code, "PASSWORD_REQUIRED");

    // --- Test F: Login with right/wrong password + second session ---
    const wrongLogin = await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, password: "WrongPassword!" }),
    });
    assert.equal(wrongLogin.status, 401);

    const goodLogin = await api(
      "/api/auth/password",
      {
        method: "POST",
        body: JSON.stringify({ phone: phone1, password: pass1 }),
      },
      jar1B,
    );
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.json.user.id, user1Id);

    // --- Test G: Password change in /profile (verifies current, forbids reuse, revokes old sessions, keeps current) ---
    const wrongCurrent = await api(
      "/api/auth/password/change",
      {
        method: "POST",
        body: JSON.stringify({
          currentPassword: "WrongCurrentPassword!",
          newPassword: "NewPassword1!",
          confirmPassword: "NewPassword1!",
        }),
      },
      jar1A,
    );
    assert.equal(wrongCurrent.status, 400);
    assert.ok(wrongCurrent.json.fieldErrors?.currentPassword);

    const reuseSame = await api(
      "/api/auth/password/change",
      {
        method: "POST",
        body: JSON.stringify({
          currentPassword: pass1,
          newPassword: pass1,
          confirmPassword: pass1,
        }),
      },
      jar1A,
    );
    assert.equal(reuseSame.status, 400);
    assert.ok(reuseSame.json.fieldErrors?.newPassword);

    const pass1New = "ArtmanNewPass9!";
    const changed = await api(
      "/api/auth/password/change",
      {
        method: "POST",
        body: JSON.stringify({
          currentPassword: pass1,
          newPassword: pass1New,
          confirmPassword: pass1New,
        }),
      },
      jar1A,
    );
    assert.equal(changed.status, 200, JSON.stringify(changed.json));

    // Current session stays valid (new cookie issued)
    assert.equal((await api("/api/auth/session", {}, jar1A)).status, 200);
    // Previous session jar1B is REVOKED!
    assert.equal((await api("/api/auth/session", {}, jar1B)).status, 401);
    // Old password rejected; new password accepted
    assert.equal(
      (
        await api("/api/auth/password", {
          method: "POST",
          body: JSON.stringify({ phone: phone1, password: pass1 }),
        })
      ).status,
      401,
    );
    const jar1AfterChange = new Map();
    assert.equal(
      (
        await api(
          "/api/auth/password",
          {
            method: "POST",
            body: JSON.stringify({ phone: phone1, password: pass1New }),
          },
          jar1AfterChange,
        )
      ).status,
      200,
    );

    // Check /api/profile returns hasPassword=true and NEVER passwordHash
    const profileRes = await api("/api/profile", {}, jar1A);
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.json.profile.hasPassword, true);
    assert.ok(!profileRes.text.includes("passwordHash"));

    // --- Test H: Verify user1 phone via LINK OTP (enabling SMS password reset + OTP login!) ---
    const linkPhoneReq = await api(
      "/api/auth/otp/request",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: phone1,
          purpose: "LINK",
        }),
      },
      jar1A,
    );
    assert.equal(linkPhoneReq.status, 200, JSON.stringify(linkPhoneReq.json));
    const linkOtp = readLatestOtp(outboxFile, "PHONE", phone1, "LINK");
    assert.ok(linkOtp?.code);
    observedOtpCodes.add(linkOtp.code);

    const linkVerify = await api(
      "/api/auth/otp/verify",
      {
        method: "POST",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: phone1,
          code: linkOtp.code,
          purpose: "LINK",
        }),
      },
      jar1A,
    );
    assert.equal(linkVerify.status, 200);
    assert.equal(linkVerify.json.user.phoneVerified, true);

    // --- Test I: Password Reset (SMS OTP, purpose=RESET_PASSWORD) full security matrix ---
    await clearResetAttempts();

    // 1. Invalid phone
    const badResetPhone = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: "12345" }),
    });
    assert.equal(badResetPhone.status, 400);

    // 2. Unregistered phone -> non-enumeration 200, NO user created, NO OTP written
    const unregPhone = "09300001111";
    const unregReset = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: unregPhone }),
    });
    assert.equal(unregReset.status, 200);
    assert.equal(readLatestOtp(outboxFile, "PHONE", unregPhone, "RESET_PASSWORD"), null);
    assert.equal(await prisma.user.findUnique({ where: { authPhone: unregPhone } }), null);

    // 3. Unverified phone (phone2) -> non-enumeration 200, NO OTP written!
    const unverifiedReset = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: phone2 }),
    });
    assert.equal(unverifiedReset.status, 200);
    assert.equal(readLatestOtp(outboxFile, "PHONE", phone2, "RESET_PASSWORD"), null);

    // 4. Verified phone (phone1) -> 200 generic message, REAL OTP written with RESET_PASSWORD purpose
    const resetReq1 = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: "+۹۸۹۱۲۰۰۰۴۳۲۱" }),
    });
    assert.equal(resetReq1.status, 200);
    assert.equal(resetReq1.json.message, unregReset.json.message);
    const resetOtp1 = readLatestOtp(outboxFile, "PHONE", phone1, "RESET_PASSWORD");
    assert.ok(resetOtp1?.code);
    observedOtpCodes.add(resetOtp1.code);
    assert.ok(!resetReq1.text.includes(resetOtp1.code));

    // 5. Cooldown / rate limit check (429)
    const resetCd = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: phone1 }),
    });
    assert.equal(resetCd.status, 429);
    assert.equal(resetCd.json.code, "RATE_LIMITED");

    // 6. Prevent LOGIN OTP from being used for password reset!
    await prisma.authOtp.updateMany({
      where: { identifier: phone1 },
      data: { createdAt: new Date(Date.now() - 2 * 60_000) },
    });
    const loginOtpReq = await api("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ channel: "PHONE", identifier: phone1, purpose: "LOGIN" }),
    });
    assert.equal(loginOtpReq.status, 200);
    const loginOtp = readLatestOtp(outboxFile, "PHONE", phone1, "LOGIN");
    assert.ok(loginOtp?.code);
    observedOtpCodes.add(loginOtp.code);
    if (loginOtp.code !== resetOtp1.code) {
      const crossPurpose = await api("/api/auth/password/reset/verify", {
        method: "POST",
        body: JSON.stringify({ phone: phone1, code: loginOtp.code }),
      });
      assert.equal(crossPurpose.status, 400);
      assert.equal(crossPurpose.json.code, "OTP_WRONG");
    }

    // 7. Wrong reset OTP decrements remaining attempts
    const wrongResetCode = resetOtp1.code === "000000" ? "111111" : "000000";
    const badResetVerify = await api("/api/auth/password/reset/verify", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, code: wrongResetCode }),
    });
    assert.equal(badResetVerify.status, 400);
    assert.equal(badResetVerify.json.code, "OTP_WRONG");

    // 8. Resend invalidates previous reset OTP
    await clearResetAttempts();
    const resetReq2 = await api("/api/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ phone: phone1 }),
    });
    assert.equal(resetReq2.status, 200);
    const resetOtp2 = readLatestOtp(outboxFile, "PHONE", phone1, "RESET_PASSWORD");
    observedOtpCodes.add(resetOtp2.code);
    if (resetOtp2.code !== resetOtp1.code) {
      const oldOtpTry = await api("/api/auth/password/reset/verify", {
        method: "POST",
        body: JSON.stringify({ phone: phone1, code: resetOtp1.code }),
      });
      assert.equal(oldOtpTry.status, 400);
    }

    // 9. Expired reset OTP rejected
    await prisma.authOtp.updateMany({
      where: { identifier: phone1, purpose: "RESET_PASSWORD", consumedAt: null },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });
    const expResetVerify = await api("/api/auth/password/reset/verify", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, code: resetOtp2.code }),
    });
    assert.equal(expResetVerify.status, 400);
    assert.equal(expResetVerify.json.code, "OTP_EXPIRED");

    // 10. Request fresh OTP, verify, test expired reset token, then valid reset token
    await clearResetAttempts();
    assert.equal(
      (
        await api("/api/auth/password/reset/request", {
          method: "POST",
          body: JSON.stringify({ phone: phone1 }),
        })
      ).status,
      200,
    );
    const resetOtp3 = readLatestOtp(outboxFile, "PHONE", phone1, "RESET_PASSWORD");
    observedOtpCodes.add(resetOtp3.code);
    const resetVerify3 = await api("/api/auth/password/reset/verify", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, code: resetOtp3.code }),
    });
    assert.equal(resetVerify3.status, 200, JSON.stringify(resetVerify3.json));
    const expiredToken = resetVerify3.json.resetToken;

    // Replay consumed OTP -> OTP_USED
    const replayResetOtp = await api("/api/auth/password/reset/verify", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, code: resetOtp3.code }),
    });
    assert.equal(replayResetOtp.status, 400);
    assert.equal(replayResetOtp.json.code, "OTP_USED");

    // Change password without valid token rejected
    const noTokenConfirm = await api("/api/auth/password/reset/confirm", {
      method: "POST",
      body: JSON.stringify({
        resetToken: "invalid-short",
        newPassword: "ResetPassword99!",
        confirmPassword: "ResetPassword99!",
      }),
    });
    assert.equal(noTokenConfirm.status, 400);

    // Expire token in DB -> TOKEN_EXPIRED
    await prisma.passwordResetToken.updateMany({
      where: { userId: user1Id, consumedAt: null },
      data: { expiresAt: new Date(Date.now() - 5_000) },
    });
    const expTokenConfirm = await api("/api/auth/password/reset/confirm", {
      method: "POST",
      body: JSON.stringify({
        resetToken: expiredToken,
        newPassword: "ResetPassword99!",
        confirmPassword: "ResetPassword99!",
      }),
    });
    assert.equal(expTokenConfirm.status, 400);
    assert.equal(expTokenConfirm.json.code, "TOKEN_EXPIRED");

    // 11. Full successful reset flow -> revokes all sessions, rejects old password, accepts new!
    await clearResetAttempts();
    assert.equal(
      (
        await api("/api/auth/password/reset/request", {
          method: "POST",
          body: JSON.stringify({ phone: phone1 }),
        })
      ).status,
      200,
    );
    const resetOtp4 = readLatestOtp(outboxFile, "PHONE", phone1, "RESET_PASSWORD");
    observedOtpCodes.add(resetOtp4.code);
    const resetVerify4 = await api("/api/auth/password/reset/verify", {
      method: "POST",
      body: JSON.stringify({ phone: phone1, code: resetOtp4.code }),
    });
    assert.equal(resetVerify4.status, 200);
    const finalPass = "FinalResetPass7!";
    const confirmOk = await api("/api/auth/password/reset/confirm", {
      method: "POST",
      body: JSON.stringify({
        resetToken: resetVerify4.json.resetToken,
        newPassword: finalPass,
        confirmPassword: finalPass,
      }),
    });
    assert.equal(confirmOk.status, 200);

    // All old sessions revoked!
    assert.equal((await api("/api/auth/session", {}, jar1A)).status, 401);
    assert.equal((await api("/api/auth/session", {}, jar1AfterChange)).status, 401);

    // Old password rejected, new password works!
    assert.equal(
      (
        await api("/api/auth/password", {
          method: "POST",
          body: JSON.stringify({ phone: phone1, password: pass1New }),
        })
      ).status,
      401,
    );
    const jar1Fresh = new Map();
    const freshLogin = await api(
      "/api/auth/password",
      {
        method: "POST",
        body: JSON.stringify({ phone: phone1, password: finalPass }),
      },
      jar1Fresh,
    );
    assert.equal(freshLogin.status, 200);
    assert.equal(freshLogin.json.user.id, user1Id);

    // --- Test J: RBAC & Legacy passwordless initial-password protection ---
    assert.equal((await api("/api/admin/users", {}, jar1Fresh)).status, 403);

    const legacyUser = await prisma.user.create({
      data: {
        telegramId: "99887766",
        username: "legacy_vip",
        firstName: "مشتری",
        lastName: "قدیمی",
        phone: "09350009999",
        isVerified: true,
        creditLimit: 50_000_000,
      },
    });
    const legacyJar = new Map();
    const initData = buildTelegramInitData(
      { id: 99887766, first_name: "مشتری", last_name: "قدیمی", username: "legacy_vip" },
      legacyBotToken,
    );
    assert.equal(
      (
        await api(
          "/api/validate-init",
          { method: "POST", body: JSON.stringify({ initData }) },
          legacyJar,
        )
      ).status,
      200,
    );
    // Legacy user without password CANNOT set password without re-auth token!
    const noReauthSet = await api(
      "/api/auth/password/change",
      {
        method: "POST",
        body: JSON.stringify({
          newPassword: "NewLegacyPassword1!",
          confirmPassword: "NewLegacyPassword1!",
        }),
      },
      legacyJar,
    );
    assert.equal(noReauthSet.status, 403);

    // Promote user2 to ADMIN
    execFileSync(
      "node",
      ["scripts/set-admin.mjs", "--email", email2, "--role", "ADMIN"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "pipe",
      },
    );
    const adminJar = new Map();
    assert.equal(
      (
        await api(
          "/api/auth/password",
          { method: "POST", body: JSON.stringify({ phone: phone2, password: pass2 }) },
          adminJar,
        )
      ).status,
      200,
    );
    assert.equal((await api("/api/admin/users", {}, adminJar)).status, 200);
    assert.ok(user2Id && legacyUser.id);

    // --- Test K: Visual & Responsive Browser E2E (360px & 1440px, Light & Dark, Admin isolation) ---
    cdp = await ChromeCDP.launch(360, 780);

    // 1. Login page (light 360px)
    await cdp.goto(`${baseUrl}/login`);
    await cdp.waitFor("document.querySelector('#password-login-phone') !== null");
    await cdp.eval("document.documentElement.setAttribute('data-theme','light'); document.documentElement.classList.remove('dark');");
    await new Promise((r) => setTimeout(r, 200));
    const login360Overflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
    assert.ok(login360Overflow <= 1, `Login 360px overflow: ${login360Overflow}`);
    await cdp.screenshot("login-mobile-light");

    // 2. Register tab (light & dark 360px)
    await cdp.eval("[...document.querySelectorAll('[role=tab]')].find(b => b.innerText.includes('ثبت‌نام')).click()");
    await cdp.waitFor("document.querySelector('#register-first-name') !== null");
    const reg360Overflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
    assert.ok(reg360Overflow <= 1, `Register 360px overflow: ${reg360Overflow}`);
    await cdp.screenshot("register-mobile-light");

    // Dark mode check on Register
    await cdp.eval("document.documentElement.setAttribute('data-theme','dark'); document.documentElement.classList.add('dark');");
    await new Promise((r) => setTimeout(r, 200));
    await cdp.screenshot("register-mobile-dark");

    // 3. Forgot password flow (360px light & dark)
    await cdp.eval("document.documentElement.setAttribute('data-theme','light'); document.documentElement.classList.remove('dark');");
    await cdp.eval("[...document.querySelectorAll('[role=tab]')].find(b => b.innerText.includes('ورود')).click()");
    await cdp.waitFor("[...document.querySelectorAll('button')].some(b => b.innerText.includes('فراموش کرده‌اید'))");
    await cdp.eval("[...document.querySelectorAll('button')].find(b => b.innerText.includes('فراموش کرده‌اید')).click()");
    await cdp.waitFor("document.querySelector('#reset-phone') !== null");
    const forgot360Overflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
    assert.ok(forgot360Overflow <= 1, `Forgot 360px overflow: ${forgot360Overflow}`);
    await cdp.screenshot("forgot-step1-mobile-light");

    // Desktop Login/Register/Forgot
    await cdp.setViewport(1440, 900, false);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.screenshot("forgot-step1-desktop-light");

    // Step 2 UI check with real SMS OTP
    await clearResetAttempts();
    await cdp.eval(`(() => {
      const inp = document.querySelector('#reset-phone');
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, '${phone1}');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.form.requestSubmit();
    })()`);
    await cdp.waitFor("document.querySelector('#reset-otp-0') !== null");
    await cdp.setViewport(360, 780, true);
    await new Promise((r) => setTimeout(r, 200));
    const forgotStep2Overflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
    assert.ok(forgotStep2Overflow <= 1, `Forgot step2 360px overflow: ${forgotStep2Overflow}`);
    await cdp.screenshot("forgot-step2-mobile-light");
    const uiResetOtp = readLatestOtp(outboxFile, "PHONE", phone1, "RESET_PASSWORD");
    observedOtpCodes.add(uiResetOtp.code);

    // 4. Customer Profile page with «امنیت و رمز عبور» (360px light & 1440px dark)
    await cdp.setCookie("app_session", jar1Fresh.get("app_session"), baseUrl);
    await cdp.goto(`${baseUrl}/profile`);
    await cdp.waitFor("document.body.innerText.includes('امنیت و رمز عبور')", 15_000);
    await cdp.eval("document.documentElement.setAttribute('data-theme','light'); document.documentElement.classList.remove('dark');");
    const profile360Overflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
    assert.ok(profile360Overflow <= 1, `Profile 360px overflow: ${profile360Overflow}`);
    await cdp.screenshot("profile-mobile-light");
    await cdp.setViewport(1440, 900, false);
    await cdp.eval("document.documentElement.setAttribute('data-theme','dark'); document.documentElement.classList.add('dark');");
    await new Promise((r) => setTimeout(r, 250));
    await cdp.screenshot("profile-desktop-dark");

    // 5. Public storefront keeps header & footer!
    await cdp.goto(`${baseUrl}/`);
    await cdp.waitFor("document.querySelector('header') !== null && document.querySelector('footer') !== null");
    const hasPublicFooter = await cdp.eval("Boolean(document.querySelector('#contact-footer, footer'))");
    assert.equal(hasPublicFooter, true, "Public home must keep footer");
    const hasPublicHeader = await cdp.eval("Boolean(document.querySelector('header'))");
    assert.equal(hasPublicHeader, true, "Public home must keep header");

    // 6. Admin panel pages: NO public header, NO public footer, NO mobile bottom nav, sticky top=0!
    await cdp.clearCookies();
    await cdp.setCookie("app_session", adminJar.get("app_session"), baseUrl);

    const adminPaths = [
      "/admin",
      "/admin/orders",
      "/admin/users",
      "/admin/products",
      "/admin/checks",
      "/admin/settings",
      "/admin/notifications/telegram",
      "/admin/recovery",
    ];

    for (const adminPath of adminPaths) {
      await cdp.setViewport(1440, 900, false);
      await cdp.goto(`${baseUrl}${adminPath}`);
      await cdp.waitFor("document.querySelector('aside') !== null", 15_000);

      const layoutCheck = await cdp.eval(`(() => {
        const hasPublicFooter = Boolean(document.querySelector('#contact-footer, footer'));
        const hasPublicHeader = Boolean(
          document.querySelector('header nav[aria-label="ناوبری اصلی"], header a[href="/cart"]')
        );
        const aside = document.querySelector('aside');
        const adminHeader = document.querySelector('aside')?.nextElementSibling?.querySelector('header') || document.querySelector('header');
        const asideRect = aside ? aside.getBoundingClientRect() : null;
        const headerRect = adminHeader ? adminHeader.getBoundingClientRect() : null;
        const hasBottomNav = Boolean(document.querySelector('nav.artman-bottom-nav, [class*="artman-bottom-nav"]'));
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        const hasLogout = [...document.querySelectorAll('button')].some(b => (b.innerText || '').includes('خروج') || (b.getAttribute('aria-label') || '').includes('خروج'));
        return {
          hasPublicFooter,
          hasPublicHeader,
          asideTop: asideRect ? Math.round(asideRect.top) : -1,
          headerTop: headerRect ? Math.round(headerRect.top) : -1,
          hasBottomNav,
          overflow,
          hasLogout,
        };
      })()`);

      assert.equal(layoutCheck.hasPublicFooter, false, `${adminPath} must NOT render public footer`);
      assert.equal(layoutCheck.hasPublicHeader, false, `${adminPath} must NOT render public storefront header`);
      assert.equal(layoutCheck.asideTop, 0, `${adminPath} sidebar must start at top:0 (got ${layoutCheck.asideTop})`);
      assert.equal(layoutCheck.headerTop, 0, `${adminPath} admin header must start at top:0 (got ${layoutCheck.headerTop})`);
      assert.equal(layoutCheck.hasBottomNav, false, `${adminPath} must NOT render mobile bottom nav`);
      assert.ok(layoutCheck.overflow <= 1, `${adminPath} 1440px overflow: ${layoutCheck.overflow}`);
      assert.equal(layoutCheck.hasLogout, true, `${adminPath} must have logout button`);

      if (adminPath === "/admin") {
        await cdp.eval(`(() => {
          const btn = document.querySelector('button.artman-theme-btn');
          if (btn && document.documentElement.getAttribute('data-theme') === 'dark') btn.click();
        })()`);
        await new Promise((r) => setTimeout(r, 250));
        await cdp.screenshot("admin-desktop-light");
        await cdp.eval(`(() => {
          const btn = document.querySelector('button.artman-theme-btn');
          if (btn && document.documentElement.getAttribute('data-theme') !== 'dark') btn.click();
        })()`);
        await new Promise((r) => setTimeout(r, 250));
        const isAdminDark = await cdp.eval("document.documentElement.getAttribute('data-theme') === 'dark' && document.querySelector('[data-admin-theme]')?.getAttribute('data-admin-theme') === 'dark'");
        assert.equal(isAdminDark, true, "Admin theme toggle must switch both html and admin container to dark mode");
        await cdp.screenshot("admin-desktop-dark");
      }

      // Check 360px mobile overflow on admin page
      await cdp.setViewport(360, 780, true);
      await new Promise((r) => setTimeout(r, 250));
      const mobOverflow = await cdp.eval("document.documentElement.scrollWidth - window.innerWidth");
      assert.ok(mobOverflow <= 1, `${adminPath} 360px overflow: ${mobOverflow}`);
      if (adminPath === "/admin") {
        await cdp.eval("document.documentElement.setAttribute('data-theme','light'); document.documentElement.classList.remove('dark');");
        await new Promise((r) => setTimeout(r, 200));
        await cdp.screenshot("admin-mobile-light");
      }
    }

    // Confirm zero OTP leakage in server logs!
    for (const code of observedOtpCodes) {
      assert.ok(!serverLogs.includes(code), "OTP code leaked in server logs!");
    }

    console.log("AUTH_AND_ADMIN_COMPLETE_E2E_PASS");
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
