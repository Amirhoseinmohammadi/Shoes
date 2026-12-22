import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

async function loadEmbeddedPostgres() {
  try {
    return (await import("embedded-postgres")).default;
  } catch {
    const fallback =
      "/tmp/shoes-checkout-db/node_modules/embedded-postgres/dist/index.js";
    if (existsSync(fallback)) {
      return (await import(fallback)).default;
    }
    return null;
  }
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
  const lines = readFileSync(outboxFile, "utf8").trim().split("\n").filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const rec = JSON.parse(lines[i]);
    if (rec.channel === channel && rec.identifier === identifier) return rec;
  }
  return null;
}

function extractSessionToken(res) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of setCookies) {
    const m = header.match(/app_session=([^;]+)/);
    if (m && m[1]) return m[1];
  }
  throw new Error("Missing app_session Set-Cookie header");
}

class ChromeCDP {
  constructor(chromeProc, ws, userDataDir) {
    this.chromeProc = chromeProc;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this.nextId = 1;
    this.pending = new Map();
    this.waiters = new Map();

    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (typeof msg.id === "number") {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.error) {
          entry.reject(
            new Error(`CDP ${entry.method} failed: ${msg.error.message}`),
          );
        } else {
          entry.resolve(msg.result);
        }
      } else if (msg.method) {
        const list = this.waiters.get(msg.method);
        if (list && list.length > 0) {
          this.waiters.delete(msg.method);
          for (const resolve of list) resolve(msg.params);
        }
      }
    });
  }

  static async launch({
    chromePath = "/usr/bin/google-chrome",
    width = 360,
    height = 800,
  } = {}) {
    if (!existsSync(chromePath)) {
      throw new Error(`Chrome binary not found at ${chromePath}`);
    }
    const cdpPort = await getFreePort();
    const userDataDir = mkdtempSync("/tmp/shoes-chrome-cdp-");
    const chromeProc = spawn(
      chromePath,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--no-first-run",
        "--no-default-browser-check",
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        `--window-size=${width},${height}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );

    let wsUrl = null;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        if (res.ok) {
          const targets = await res.json();
          const page = targets.find((t) => t.type === "page");
          if (page?.webSocketDebuggerUrl) {
            wsUrl = page.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }

    if (!wsUrl) {
      chromeProc.kill("SIGKILL");
      rmSync(userDataDir, { recursive: true, force: true });
      throw new Error("Timed out waiting for Chrome CDP endpoint");
    }

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("WebSocket connect timeout")),
        10000,
      );
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener("error", (err) => {
        clearTimeout(timer);
        reject(new Error(`WebSocket error: ${err?.message ?? "unknown"}`));
      });
    });

    const client = new ChromeCDP(chromeProc, ws, userDataDir);
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Network.enable");
    await client.send("DOM.enable");
    await client.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: true,
    });
    // Block external CDNs / Telegram script so offline test environment never stalls
    await client.send("Network.setBlockedURLs", {
      urls: [
        "https://telegram.org/*",
        "https://cdn.jsdelivr.net/*",
        "https://api.telegram.org/*",
      ],
    });
    return client;
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  waitForEvent(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);
      const list = this.waiters.get(method) ?? [];
      list.push((params) => {
        clearTimeout(timer);
        resolve(params);
      });
      this.waiters.set(method, list);
    });
  }

  async evalJS(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const detail =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        "JS evaluation error";
      throw new Error(`Browser JS exception: ${detail}`);
    }
    return res.result?.value;
  }

  async setSessionCookie(tokenValue) {
    await this.send("Network.clearBrowserCookies");
    const res = await this.send("Network.setCookie", {
      name: "app_session",
      value: tokenValue,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    });
    assert.equal(res.success, true, "Failed to set app_session cookie");
  }

  async goto(url) {
    const loadPromise = this.waitForEvent("Page.loadEventFired", 15000).catch(
      () => null,
    );
    await this.send("Page.navigate", { url });
    await loadPromise;
    await this.waitFor(
      `document.readyState === "interactive" || document.readyState === "complete"`,
      { label: `document ready for ${url}` },
    );
  }

  async waitFor(expr, { timeoutMs = 15000, intervalMs = 100, label = expr } = {}) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await this.evalJS(`Boolean(${expr})`);
      if (val) return;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    const bodySnippet = await this.evalJS(
      `(document.body?.innerText || "").slice(0, 800)`,
    ).catch(() => "");
    throw new Error(`Timed out waiting for [${label}]. Body: ${bodySnippet}`);
  }

  async assertNoHorizontalOverflow(pageLabel) {
    const metrics = await this.evalJS(`(() => {
      const doc = document.documentElement;
      const body = document.body;
      return {
        clientWidth: doc.clientWidth,
        scrollWidth: doc.scrollWidth,
        bodyScrollWidth: body ? body.scrollWidth : 0,
        overflow: Math.max(0, doc.scrollWidth - doc.clientWidth),
      };
    })()`);
    assert.ok(
      metrics.clientWidth <= 360,
      `${pageLabel}: expected viewport clientWidth <= 360, got ${metrics.clientWidth}`,
    );
    assert.equal(
      metrics.overflow,
      0,
      `${pageLabel}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth})`,
    );
    assert.ok(
      metrics.scrollWidth <= metrics.clientWidth,
      `${pageLabel}: scrollWidth (${metrics.scrollWidth}) > clientWidth (${metrics.clientWidth})`,
    );
    return metrics;
  }

  async close() {
    try {
      this.ws?.close();
    } catch {}
    try {
      this.chromeProc?.kill("SIGKILL");
    } catch {}
    if (this.userDataDir) {
      rmSync(this.userDataDir, { recursive: true, force: true });
    }
  }
}

test("auto loyalty discount rules & coupons E2E (API + DB + Chrome CDP 360px)", async (t) => {
  const Pg = await loadEmbeddedPostgres();
  if (!Pg && !process.env.TEST_DATABASE_URL) {
    t.skip("embedded-postgres and TEST_DATABASE_URL are unavailable");
    return;
  }

  let pg;
  let tempDbDir;
  let server;
  let prisma;
  let browser;

  const pgPort = await getFreePort();
  const appPort = await getFreePort();
  const sessionSecret = crypto.randomBytes(24).toString("hex");
  const outboxDir = mkdtempSync("/tmp/shoes-auto-loyalty-otp-");
  const outboxFile = path.join(outboxDir, "otps.jsonl");
  writeFileSync(outboxFile, "", { encoding: "utf8", mode: 0o600 });

  try {
    let dbUrl = process.env.TEST_DATABASE_URL;
    if (!dbUrl) {
      tempDbDir = mkdtempSync("/tmp/shoes-auto-loyalty-");
      pg = new Pg({
        databaseDir: tempDbDir,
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
        lastName: "اصلی",
        role: "ADMIN",
      },
    });

    server = spawn(
      "node",
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-p",
        String(appPort),
        "-H",
        "127.0.0.1",
      ],
      { env: appEnv, stdio: "ignore" },
    );

    const origin = `http://127.0.0.1:${appPort}`;
    const base = `${origin}/api`;
    let serverReady = false;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`${base}/auth/config`);
        if (res.ok) {
          serverReady = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.equal(serverReady, true, "Next production server failed to start");

    browser = await ChromeCDP.launch({ width: 360, height: 800 });

    const phoneMap = new Map([
      [999888777, "09120000099"],
      [111222333, "09123456789"],
      [444555666, "09121112233"],
      [777888111, "09122223344"],
      [222333444, "09123334455"],
      [555666777, "09124445566"],
    ]);

    async function loginUser(tgUser) {
      const phone = phoneMap.get(Number(tgUser.id));
      assert.ok(phone, `No mapped phone for test user ${tgUser.id}`);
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
      assert.ok(rec?.code, `OTP not found in outbox for ${phone}`);
      const res = await fetch(`${base}/auth/otp/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          channel: "PHONE",
          identifier: phone,
          purpose: "LOGIN",
          code: rec.code,
        }),
      });
      assert.equal(res.status, 200, `OTP verify failed for ${phone}`);
      const json = await res.json();
      const user = json.user ?? json.data?.user;
      const token = extractSessionToken(res);
      return {
        user,
        token,
        cookieHeader: `app_session=${token}`,
        headers: {
          "content-type": "application/json",
          cookie: `app_session=${token}`,
        },
      };
    }

    const admin = await loginUser({
      id: 999888777,
      first_name: "مدیر",
      last_name: "اصلی",
      username: "shop_admin",
    });
    assert.equal(admin.user.isAdmin, true);

    const cust1 = await loginUser({
      id: 111222333,
      first_name: "سارا",
      last_name: "احمدی",
      username: "sara_test",
    });
    assert.equal(cust1.user.isAdmin, false);

    const cust2 = await loginUser({
      id: 444555666,
      first_name: "علی",
      last_name: "رضایی",
      username: "ali_test",
    });
    const cust3 = await loginUser({
      id: 777888111,
      first_name: "مریم",
      last_name: "کریمی",
      username: "maryam_test",
    });
    const cust4 = await loginUser({
      id: 222333444,
      first_name: "حسین",
      last_name: "محمدی",
      username: "hosein_test",
    });
    const cust5 = await loginUser({
      id: 555666777,
      first_name: "نگار",
      last_name: "کاظمی",
      username: "negar_test",
    });

    // Helper: create a 12-pair carton product @ 500,000/pair = 6,000,000/carton
    const mix12 = [38, 38, 39, 39, 40, 40, 41, 41, 42, 42, 43, 43];
    const prodRes = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: admin.headers,
      body: JSON.stringify({
        name: "کتونی عمده آزمون خودکار",
        brand: "ایران استپس",
        price: 500000,
        category: "مردانه",
        subCategory: "کتونی",
        variants: [
          {
            color: "سفید",
            availabilityStatus: "AVAILABLE",
            images: [{ url: "/images/default-shoe.png" }],
            sizes: [{ pairSizes: mix12, stock: 50 }],
          },
        ],
      }),
    });
    assert.equal(prodRes.status, 200);
    const prod = (await prodRes.json()).product;
    const sizeId = prod.variants[0].sizes[0].id;

    async function placeOrder(customer, quantity = 1, loyaltyCode = undefined) {
      const cartRes = await fetch(`${base}/cart`, {
        method: "POST",
        headers: customer.headers,
        body: JSON.stringify({
          productId: prod.id,
          quantity,
          color: "سفید",
          sizeId,
        }),
      });
      assert.equal(cartRes.status, 200);
      const orderRes = await fetch(`${base}/orders`, {
        method: "POST",
        headers: customer.headers,
        body: JSON.stringify({
          customerName: `${customer.user.first_name} ${customer.user.last_name}`,
          customerPhone: "09123456789",
          address: "تهران، خیابان انقلاب، پلاک ۱۰",
          ...(loyaltyCode !== undefined ? { loyaltyCode } : {}),
        }),
      });
      return orderRes;
    }

    async function deliverOrder(orderId) {
      return fetch(`${base}/admin/orders`, {
        method: "PATCH",
        headers: admin.headers,
        body: JSON.stringify({ orderId, status: "DELIVERED" }),
      });
    }

    // ------------------------------------------------------------
    // Scenario 1: Fresh DB has zero default loyalty rules
    // ------------------------------------------------------------
    await t.test("1. Fresh DB starts with empty loyalty rules []", async () => {
      const res = await fetch(`${base}/admin/loyalty-rules`, {
        headers: admin.headers,
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.deepEqual(json.rules, []);
      assert.deepEqual(json.data.rules, []);

      // Also check no-active-rules profile state (API + Chrome 360px)
      const profRes = await fetch(`${base}/profile`, { headers: cust1.headers });
      assert.equal(profRes.status, 200);
      const profJson = await profRes.json();
      assert.equal(profJson.loyalty.hasActiveRules, false);
      assert.equal(profJson.loyalty.ordersRemaining, null);
      assert.equal(profJson.loyalty.reachedHighestTier, false);
      assert.deepEqual(profJson.loyaltyCoupons, []);

      await browser.setSessionCookie(cust1.token);
      await browser.goto(`${origin}/profile`);
      await browser.waitFor(
        `document.body.innerText.includes("برنامهٔ تخفیف خودکار فعالی تعریف نشده")`,
        { label: "no active rules profile state" },
      );
      await browser.assertNoHorizontalOverflow("/profile (no active rules)");
    });

    // ------------------------------------------------------------
    // Scenario 2: Security & validation for /api/admin/loyalty-rules
    // ------------------------------------------------------------
    await t.test(
      "2. Auth (401/403), input validation (400), and active threshold uniqueness (409)",
      async () => {
        // Unauthenticated -> 401
        for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
          const r = await fetch(`${base}/admin/loyalty-rules`, { method });
          assert.equal(r.status, 401, `Unauthenticated ${method} should be 401`);
        }

        // Non-admin customer -> 403
        for (const [method, body] of [
          ["GET", undefined],
          ["POST", JSON.stringify({ minOrders: 2, percent: 10 })],
          ["PATCH", JSON.stringify({ id: 1, percent: 15 })],
          ["DELETE", undefined],
        ]) {
          const r = await fetch(
            `${base}/admin/loyalty-rules${method === "DELETE" ? "?id=1" : ""}`,
            {
              method,
              headers: cust1.headers,
              ...(body ? { body } : {}),
            },
          );
          assert.equal(r.status, 403, `Customer ${method} should be 403`);
        }

        // Invalid minOrders -> 400
        for (const badMin of [0, -2, 1.5, "abc", 2147483648]) {
          const r = await fetch(`${base}/admin/loyalty-rules`, {
            method: "POST",
            headers: admin.headers,
            body: JSON.stringify({ minOrders: badMin, percent: 10 }),
          });
          assert.equal(
            r.status,
            400,
            `minOrders=${String(badMin)} should be rejected with 400`,
          );
        }

        // Invalid percent (outside 1..99 or non-int) -> 400
        for (const badPct of [0, -5, 100, 150, 10.5, "xyz"]) {
          const r = await fetch(`${base}/admin/loyalty-rules`, {
            method: "POST",
            headers: admin.headers,
            body: JSON.stringify({ minOrders: 2, percent: badPct }),
          });
          assert.equal(
            r.status,
            400,
            `percent=${String(badPct)} should be rejected with 400`,
          );
        }

        // Duplicate active threshold -> 409; deactivating allows creating same minOrders
        const create1 = await fetch(`${base}/admin/loyalty-rules`, {
          method: "POST",
          headers: admin.headers,
          body: JSON.stringify({
            minOrders: 8,
            percent: 5,
            label: "آستانه آزمایشی ۸",
            isActive: true,
          }),
        });
        assert.equal(create1.status, 201);
        const ruleA = (await create1.json()).rule;

        const dupActive = await fetch(`${base}/admin/loyalty-rules`, {
          method: "POST",
          headers: admin.headers,
          body: JSON.stringify({
            minOrders: 8,
            percent: 12,
            isActive: true,
          }),
        });
        assert.equal(dupActive.status, 409);

        // Deactivate ruleA
        const deactivateRes = await fetch(`${base}/admin/loyalty-rules`, {
          method: "PATCH",
          headers: admin.headers,
          body: JSON.stringify({ id: ruleA.id, isActive: false }),
        });
        assert.equal(deactivateRes.status, 200);
        assert.equal((await deactivateRes.json()).rule.isActive, false);

        // Now creating active rule with minOrders=8 is allowed
        const create2 = await fetch(`${base}/admin/loyalty-rules`, {
          method: "POST",
          headers: admin.headers,
          body: JSON.stringify({
            minOrders: 8,
            percent: 12,
            isActive: true,
          }),
        });
        assert.equal(create2.status, 201);
        const ruleB = (await create2.json()).rule;

        // Re-activating ruleA while ruleB is active -> 409
        const reactivateConflict = await fetch(`${base}/admin/loyalty-rules`, {
          method: "PATCH",
          headers: admin.headers,
          body: JSON.stringify({ id: ruleA.id, isActive: true }),
        });
        assert.equal(reactivateConflict.status, 409);

        // Cleanup temporary rules so Scenario 3 starts clean
        await fetch(`${base}/admin/loyalty-rules?id=${ruleA.id}`, {
          method: "DELETE",
          headers: admin.headers,
        });
        await fetch(`${base}/admin/loyalty-rules?id=${ruleB.id}`, {
          method: "DELETE",
          headers: admin.headers,
        });
      },
    );

    // ------------------------------------------------------------
    // Scenario 3: Main E2E flow (Admin UI -> Profile -> Delivery -> Cart/Checkout UI -> DB -> Profile)
    // ------------------------------------------------------------
    let rule3Id;
    let autoCouponCode;
    let autoCouponId;
    let order3Id;
    let discountedOrderId;

    await t.test(
      "3a. Admin creates minOrders=3, percent=10 rule via /admin/users UI (360px)",
      async () => {
        await browser.setSessionCookie(admin.token);
        await browser.goto(`${origin}/admin/users`);
        await browser.waitFor(
          `document.body.innerText.includes("قواعد تخفیف خودکار (پله‌های وفاداری)") && !document.body.innerText.includes("دسترسی مجاز نیست")`,
          { timeoutMs: 20000, label: "/admin/users loaded for admin" },
        );
        await browser.assertNoHorizontalOverflow("/admin/users (initial)");

        // Verify credit rule form and loyalty discount rule form are completely separate <form> elements
        const formSeparation = await browser.evalJS(`(() => {
          const loyaltyHeading = Array.from(document.querySelectorAll("h2")).find((el) =>
            el.textContent.includes("قواعد تخفیف خودکار")
          );
          const creditHeading = Array.from(document.querySelectorAll("h2")).find((el) =>
            el.textContent.includes("قواعد سقف اعتبار")
          );
          const loyaltySection = loyaltyHeading?.closest("section");
          const creditSection = creditHeading?.closest("section");
          const loyaltyForm = loyaltySection?.querySelector("form");
          const creditForm = creditSection?.querySelector("form");
          return {
            hasLoyaltySection: Boolean(loyaltySection),
            hasCreditSection: Boolean(creditSection),
            distinctSections: Boolean(loyaltySection && creditSection && loyaltySection !== creditSection),
            distinctForms: Boolean(loyaltyForm && creditForm && loyaltyForm !== creditForm),
            hasMinOrdersInput: Boolean(loyaltyForm?.querySelector('input[name="minOrders"]')),
            hasPercentInput: Boolean(loyaltyForm?.querySelector('input[name="percent"]')),
          };
        })()`);
        assert.equal(formSeparation.hasLoyaltySection, true);
        assert.equal(formSeparation.hasCreditSection, true);
        assert.equal(formSeparation.distinctSections, true);
        assert.equal(formSeparation.distinctForms, true);
        assert.equal(formSeparation.hasMinOrdersInput, true);
        assert.equal(formSeparation.hasPercentInput, true);

        // Interact with the form inputs (clear first, then set 3 / 10 / label) and inspect live Persian preview
        await browser.evalJS(`(() => {
          const loyaltySection = Array.from(document.querySelectorAll("h2"))
            .find((el) => el.textContent.includes("قواعد تخفیف خودکار"))
            .closest("section");
          const form = loyaltySection.querySelector("form");
          const setVal = (el, val) => {
            const proto = Object.getPrototypeOf(el);
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            desc.set.call(el, val);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          };
          const minEl = form.querySelector('input[name="minOrders"]');
          const pctEl = form.querySelector('input[name="percent"]');
          const lblEl = form.querySelector('input[name="label"]');
          setVal(minEl, "5");
          setVal(pctEl, "20");
          setVal(minEl, "3");
          setVal(pctEl, "10");
          setVal(lblEl, "پاداش خرید سوم");
        })()`);

        await browser.waitFor(
          `document.body.innerText.includes("پس از ۳ سفارش موفق، کد تخفیف ۱۰٪ به‌صورت خودکار صادر می‌شود")`,
          { label: "live Persian preview text" },
        );

        // Submit the form via real button click
        await browser.evalJS(`(() => {
          const loyaltySection = Array.from(document.querySelectorAll("h2"))
            .find((el) => el.textContent.includes("قواعد تخفیف خودکار"))
            .closest("section");
          const btn = loyaltySection.querySelector('form button[type="submit"]');
          btn.scrollIntoView({ block: "center" });
          btn.click();
        })()`);

        await browser.waitFor(
          `(() => {
            const loyaltySection = Array.from(document.querySelectorAll("h2"))
              .find((el) => el.textContent.includes("قواعد تخفیف خودکار"))
              .closest("section");
            const listItems = loyaltySection.querySelectorAll("ul > li");
            return listItems.length === 1 && loyaltySection.innerText.includes("پاداش خرید سوم");
          })()`,
          { label: "created rule rendered in list" },
        );
        await browser.assertNoHorizontalOverflow("/admin/users (after creating rule)");

        const apiRules = await (
          await fetch(`${base}/admin/loyalty-rules`, { headers: admin.headers })
        ).json();
        assert.equal(apiRules.rules.length, 1);
        assert.equal(apiRules.rules[0].minOrders, 3);
        assert.equal(apiRules.rules[0].percent, 10);
        assert.equal(apiRules.rules[0].isActive, true);
        assert.equal(apiRules.rules[0].label, "پاداش خرید سوم");
        rule3Id = apiRules.rules[0].id;
      },
    );

    await t.test(
      "3b. Customer 1 with 0 and 2 successful orders sees accurate countdown on /profile & API",
      async () => {
        // 0 orders state first
        await browser.setSessionCookie(cust1.token);
        await browser.goto(`${origin}/profile`);
        await browser.waitFor(
          `document.body.innerText.includes("با ثبت اولین خرید موفق") && document.body.innerText.includes("۳ سفارش تا جایزهٔ ۱۰٪")`,
          { timeoutMs: 20000, label: "/profile 0 orders state" },
        );
        await browser.assertNoHorizontalOverflow("/profile (0 orders)");

        // Place & deliver 2 orders -> successfulOrdersCount = 2
        for (let i = 0; i < 2; i++) {
          const ordRes = await placeOrder(cust1, 1);
          assert.equal(ordRes.status, 200);
          const ordId = (await ordRes.json()).order.id;
          const delRes = await deliverOrder(ordId);
          assert.equal(delRes.status, 200);
        }

        // Check /api/profile
        const profRes = await fetch(`${base}/profile`, { headers: cust1.headers });
        assert.equal(profRes.status, 200);
        const profJson = await profRes.json();
        assert.equal(profJson.profile.id, cust1.user.id);
        assert.equal(profJson.profile.authPhone, cust1.user.authPhone);
        assert.equal(profJson.profile.telegramId, null);
        assert.equal(profJson.profile.successfulOrdersCount, 2);
        assert.equal(profJson.loyalty.ordersRemaining, 1);
        assert.equal(profJson.loyalty.reachedHighestTier, false);
        assert.equal(profJson.profile.loyaltyCoupons.length, 0);
        assert.equal(profJson.loyaltyCoupons.length, 0);
        // Ensure no leakage of cust2 details
        const serialized = JSON.stringify(profJson);
        assert.equal(serialized.includes(cust2.user.authPhone), false);
        assert.equal(serialized.includes("ali_test"), false);

        // Open /profile in Chrome 360px
        await browser.goto(`${origin}/profile`);
        await browser.waitFor(
          `document.body.innerText.includes("۱ سفارش تا جایزه") && document.body.innerText.includes("۲ از ۳ سفارش")`,
          { timeoutMs: 20000, label: "/profile 2 orders state" },
        );
        await browser.assertNoHorizontalOverflow("/profile (2 orders)");
      },
    );

    await t.test(
      "3c. Delivering 3rd order auto-issues exactly 1 AUTO 10% coupon in same tx and shows in /profile & /admin/users",
      async () => {
        const ord3Res = await placeOrder(cust1, 1);
        assert.equal(ord3Res.status, 200);
        order3Id = (await ord3Res.json()).order.id;

        const del3Res = await deliverOrder(order3Id);
        assert.equal(del3Res.status, 200);

        // Verify in PostgreSQL via Prisma
        const dbUser = await prisma.user.findUnique({
          where: { id: cust1.user.id },
          include: { loyaltyCoupons: true },
        });
        assert.equal(dbUser.successfulOrdersCount, 3);
        assert.equal(dbUser.loyaltyCoupons.length, 1);
        const coupon = dbUser.loyaltyCoupons[0];
        assert.equal(coupon.source, "AUTO");
        assert.equal(coupon.percent, 10);
        assert.equal(coupon.minOrders, 3);
        assert.equal(coupon.ruleId, rule3Id);
        assert.ok(coupon.code.startsWith("SH-"));
        autoCouponCode = coupon.code;
        autoCouponId = coupon.id;

        // Verify /profile UI (copyable + آمادهٔ مصرف + highest tier)
        await browser.setSessionCookie(cust1.token);
        await browser.goto(`${origin}/profile`);
        await browser.waitFor(
          `document.body.innerText.includes(${JSON.stringify(autoCouponCode)}) && document.body.innerText.includes("آمادهٔ مصرف") && document.body.innerText.includes("تبریک! به بالاترین پلهٔ تخفیف خودکار رسیدید.")`,
          { timeoutMs: 20000, label: "/profile auto coupon rendered" },
        );
        await browser.assertNoHorizontalOverflow("/profile (with auto coupon)");

        const hasCopyButton = await browser.evalJS(`(() => {
          const section = document.querySelector('section[aria-labelledby="loyalty-section-title"]');
          const codeEl = section?.querySelector("code");
          const copyBtn = Array.from(section?.querySelectorAll("button") || []).find((b) =>
            b.textContent.includes("کپی")
          );
          if (copyBtn) copyBtn.click();
          return Boolean(codeEl && codeEl.textContent.trim() === ${JSON.stringify(autoCouponCode)} && copyBtn);
        })()`);
        assert.equal(hasCopyButton, true);

        // Verify /admin/users shows the issued coupon on customer 1 card
        await browser.setSessionCookie(admin.token);
        await browser.goto(`${origin}/admin/users`);
        await browser.waitFor(
          `document.body.innerText.includes(${JSON.stringify(autoCouponCode)}) && document.body.innerText.includes("قابل استفاده")`,
          { timeoutMs: 20000, label: "/admin/users shows issued coupon" },
        );
        await browser.assertNoHorizontalOverflow("/admin/users (customer coupon)");
      },
    );

    await t.test(
      "3d. Cart & CheckoutModal UI (360px): 2 cartons x 12 pairs @ 500k = 12,000,000 -> -1,200,000 -> 10,800,000 in UI, API, DB & /profile",
      async () => {
        // Put 2 cartons of 12-pair shoe into cust1's cart
        const addCartRes = await fetch(`${base}/cart`, {
          method: "POST",
          headers: cust1.headers,
          body: JSON.stringify({
            productId: prod.id,
            quantity: 2,
            color: "سفید",
            sizeId,
          }),
        });
        assert.equal(addCartRes.status, 200);

        await browser.setSessionCookie(cust1.token);
        await browser.goto(`${origin}/cart`);
        await browser.waitFor(
          `document.body.innerText.includes("۱۲٬۰۰۰٬۰۰۰ تومان") && document.body.innerText.includes("تکمیل سفارش")`,
          { timeoutMs: 20000, label: "/cart loaded with 2 cartons" },
        );
        await browser.assertNoHorizontalOverflow("/cart");

        // Open CheckoutModal
        await browser.evalJS(`(() => {
          const btn = Array.from(document.querySelectorAll("button")).find((b) =>
            b.textContent.includes("تکمیل سفارش")
          );
          btn.click();
        })()`);

        await browser.waitFor(
          `(() => {
            const dlg = document.querySelector('[role="dialog"]');
            const sel = dlg?.querySelector('select[name="loyaltyCode"]');
            return Boolean(dlg && sel && Array.from(sel.options).some((o) => o.value === ${JSON.stringify(autoCouponCode)}));
          })()`,
          { timeoutMs: 15000, label: "CheckoutModal opened with auto coupon option" },
        );

        // Select the 10% auto coupon
        await browser.evalJS(`(() => {
          const sel = document.querySelector('[role="dialog"] select[name="loyaltyCode"]');
          const proto = Object.getPrototypeOf(sel);
          const desc = Object.getOwnPropertyDescriptor(proto, "value");
          desc.set.call(sel, ${JSON.stringify(autoCouponCode)});
          sel.dispatchEvent(new Event("change", { bubbles: true }));
        })()`);

        await browser.waitFor(
          `(() => {
            const dlg = document.querySelector('[role="dialog"]');
            if (!dlg) return false;
            const txt = dlg.innerText;
            return (
              txt.includes("۱۲٬۰۰۰٬۰۰۰ تومان") &&
              txt.includes("−۱٬۲۰۰٬۰۰۰ تومان") &&
              txt.includes("۱۰٬۸۰۰٬۰۰۰ تومان")
            );
          })()`,
          { label: "CheckoutModal totals updated with 10% discount" },
        );
        await browser.assertNoHorizontalOverflow("/cart (CheckoutModal open)");

        // Verify CheckoutModal dialog itself has no horizontal overflow
        const dialogOverflow = await browser.evalJS(`(() => {
          const dlg = document.querySelector('[role="dialog"]');
          return Math.max(0, dlg.scrollWidth - dlg.clientWidth);
        })()`);
        assert.equal(dialogOverflow, 0, "CheckoutModal has horizontal overflow");

        // Observe POST /api/orders response passively while submitting the real UI form
        await browser.evalJS(`(() => {
          window.__capturedOrderPost = null;
          const origFetch = window.fetch.bind(window);
          window.fetch = async (input, init) => {
            const res = await origFetch(input, init);
            const url = typeof input === "string" ? input : input?.url || "";
            if (url.includes("/api/orders") && (init?.method || "GET").toUpperCase() === "POST") {
              const cloned = res.clone();
              window.__capturedOrderPost = {
                status: res.status,
                body: await cloned.json().catch(() => null),
              };
            }
            return res;
          };
        })()`);

        // Fill recipient fields in CheckoutModal and submit
        await browser.evalJS(`(() => {
          const dlg = document.querySelector('[role="dialog"]');
          const setVal = (el, val) => {
            const proto = Object.getPrototypeOf(el);
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            desc.set.call(el, val);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          };
          const nameInput = dlg.querySelector('input[autocomplete="name"]');
          const phoneInput = dlg.querySelector('input[autocomplete="tel"]');
          const addrInput = dlg.querySelector('textarea[name="address"]');
          setVal(nameInput, "سارا احمدی");
          setVal(phoneInput, "09123456789");
          setVal(addrInput, "تهران، خیابان ولیعصر، پلاک ۴۲");
          const submitBtn = dlg.querySelector('button[type="submit"]');
          submitBtn.click();
        })()`);

        await browser.waitFor(
          `Boolean(window.__capturedOrderPost) && !document.querySelector('[role="dialog"]')`,
          { timeoutMs: 20000, label: "CheckoutModal order submission complete" },
        );

        const captured = await browser.evalJS(`window.__capturedOrderPost`);
        assert.equal(captured.status, 200);
        assert.equal(captured.body.success, true);
        assert.equal(captured.body.subtotal, 12000000);
        assert.equal(captured.body.loyaltyDiscount, 1200000);
        assert.equal(captured.body.total, 10800000);
        discountedOrderId = captured.body.orderId;

        // Verify persisted PostgreSQL order record
        const dbOrder = await prisma.order.findUnique({
          where: { id: discountedOrderId },
          include: { items: true, loyaltyCoupon: true },
        });
        assert.ok(dbOrder);
        assert.equal(dbOrder.total, 10800000);
        assert.equal(dbOrder.loyaltyDiscount, 1200000);
        assert.equal(dbOrder.loyaltyCouponId, autoCouponId);
        assert.equal(dbOrder.items[0].quantity, 2);
        assert.equal(dbOrder.items[0].price, 6000000);

        // Verify /profile now shows the coupon as مصرف‌شده
        await browser.goto(`${origin}/profile`);
        await browser.waitFor(
          `document.body.innerText.includes(${JSON.stringify(autoCouponCode)}) && document.body.innerText.includes("مصرف‌شده")`,
          { timeoutMs: 20000, label: "/profile shows coupon as used" },
        );
        await browser.assertNoHorizontalOverflow("/profile (after coupon used)");
      },
    );

    // ------------------------------------------------------------
    // Scenario 4: Negative, Concurrency, Edit Isolation, Profile & Credit Independence
    // ------------------------------------------------------------
    await t.test(
      "4a. Repeat delivery is idempotent (no double count, no second coupon)",
      async () => {
        const repeatRes = await deliverOrder(order3Id);
        assert.equal(repeatRes.status, 200);

        const userAfter = await prisma.user.findUnique({
          where: { id: cust1.user.id },
          include: { loyaltyCoupons: true },
        });
        assert.equal(userAfter.successfulOrdersCount, 3);
        assert.equal(userAfter.loyaltyCoupons.length, 1);
      },
    );

    await t.test(
      "4b. Concurrent delivery (duplicate on same order & two orders crossing threshold) creates at most 1 coupon without 500",
      async () => {
        let r1Id = null;
        let r2Id = null;
        try {
          // Active rule for minOrders = 1 (percent = 12) for concurrent duplicate single-order delivery
          const r1Res = await fetch(`${base}/admin/loyalty-rules`, {
            method: "POST",
            headers: admin.headers,
            body: JSON.stringify({ minOrders: 1, percent: 12, isActive: true }),
          });
          assert.equal(r1Res.status, 201);
          r1Id = (await r1Res.json()).rule.id;

          const c2Order = await (await placeOrder(cust2, 1)).json();
          const concurrentSame = await Promise.all([
            deliverOrder(c2Order.order.id),
            deliverOrder(c2Order.order.id),
          ]);
          for (const res of concurrentSame) {
            const txt = await res.text();
            assert.notEqual(
              res.status,
              500,
              `Concurrent duplicate delivery returned 500: ${txt}`,
            );
            assert.equal(res.status, 200, `Unexpected status ${res.status}: ${txt}`);
          }

          const cust2Db = await prisma.user.findUnique({
            where: { id: cust2.user.id },
            include: { loyaltyCoupons: true },
          });
          assert.equal(cust2Db.successfulOrdersCount, 1);
          assert.equal(
            cust2Db.loyaltyCoupons.filter((c) => c.minOrders === 1).length,
            1,
          );

          // Deactivate minOrders=1 rule before testing two distinct orders crossing minOrders=2 concurrently
          await fetch(`${base}/admin/loyalty-rules`, {
            method: "PATCH",
            headers: admin.headers,
            body: JSON.stringify({ id: r1Id, isActive: false }),
          });

          const r2Res = await fetch(`${base}/admin/loyalty-rules`, {
            method: "POST",
            headers: admin.headers,
            body: JSON.stringify({ minOrders: 2, percent: 15, isActive: true }),
          });
          assert.equal(r2Res.status, 201);
          r2Id = (await r2Res.json()).rule.id;

          const c3OrdA = (await (await placeOrder(cust3, 1)).json()).order.id;
          const c3OrdB = (await (await placeOrder(cust3, 1)).json()).order.id;

          const concurrentTwo = await Promise.all([
            deliverOrder(c3OrdA),
            deliverOrder(c3OrdB),
          ]);
          for (const res of concurrentTwo) {
            const txt = await res.text();
            assert.notEqual(
              res.status,
              500,
              `Concurrent two-order delivery returned 500: ${txt}`,
            );
            assert.equal(res.status, 200, `Unexpected status ${res.status}: ${txt}`);
          }

          const cust3Db = await prisma.user.findUnique({
            where: { id: cust3.user.id },
            include: { loyaltyCoupons: true },
          });
          assert.equal(cust3Db.successfulOrdersCount, 2);
          assert.equal(
            cust3Db.loyaltyCoupons.filter((c) => c.minOrders === 2).length,
            1,
          );
        } finally {
          for (const id of [r1Id, r2Id]) {
            if (id) {
              await fetch(`${base}/admin/loyalty-rules?id=${id}`, {
                method: "DELETE",
                headers: admin.headers,
              }).catch(() => {});
            }
          }
        }
      },
    );

    await t.test(
      "4c. Existing manual coupon at minOrders=5 prevents duplicate AUTO coupon; inactive rules emit nothing",
      async () => {
        // Set cust4 at 4 successful orders and create a MANUAL coupon for minOrders=5
        await prisma.user.update({
          where: { id: cust4.user.id },
          data: { successfulOrdersCount: 4 },
        });
        await prisma.loyaltyCoupon.create({
          data: {
            userId: cust4.user.id,
            minOrders: 5,
            percent: 25,
            source: "MANUAL",
            code: "SH-MANUAL55",
          },
        });

        // Active auto rule at minOrders=5 (20%)
        const r5 = (
          await (
            await fetch(`${base}/admin/loyalty-rules`, {
              method: "POST",
              headers: admin.headers,
              body: JSON.stringify({
                minOrders: 5,
                percent: 20,
                isActive: true,
              }),
            })
          ).json()
        ).rule;

        // Inactive rule at minOrders=6 (created with isActive: false)
        const r6 = (
          await (
            await fetch(`${base}/admin/loyalty-rules`, {
              method: "POST",
              headers: admin.headers,
              body: JSON.stringify({
                minOrders: 6,
                percent: 18,
                isActive: false,
              }),
            })
          ).json()
        ).rule;

        // Active rule at minOrders=7, then deactivated before reaching 7
        const r7 = (
          await (
            await fetch(`${base}/admin/loyalty-rules`, {
              method: "POST",
              headers: admin.headers,
              body: JSON.stringify({
                minOrders: 7,
                percent: 22,
                isActive: true,
              }),
            })
          ).json()
        ).rule;
        await fetch(`${base}/admin/loyalty-rules`, {
          method: "PATCH",
          headers: admin.headers,
          body: JSON.stringify({ id: r7.id, isActive: false }),
        });

        // Deliver order 5 -> must NOT duplicate minOrders=5 coupon (and should keep MANUAL 25%)
        const ord5Id = (await (await placeOrder(cust4, 1)).json()).order.id;
        assert.equal((await deliverOrder(ord5Id)).status, 200);

        // Deliver order 6 -> inactive rule r6 must NOT issue coupon
        const ord6Id = (await (await placeOrder(cust4, 1)).json()).order.id;
        assert.equal((await deliverOrder(ord6Id)).status, 200);

        // Deliver order 7 -> deactivated rule r7 must NOT issue coupon
        const ord7Id = (await (await placeOrder(cust4, 1)).json()).order.id;
        assert.equal((await deliverOrder(ord7Id)).status, 200);

        const cust4Coupons = await prisma.loyaltyCoupon.findMany({
          where: { userId: cust4.user.id },
          orderBy: { minOrders: "asc" },
        });
        assert.equal(cust4Coupons.filter((c) => c.minOrders === 5).length, 1);
        assert.equal(
          cust4Coupons.find((c) => c.minOrders === 5).source,
          "MANUAL",
        );
        assert.equal(
          cust4Coupons.find((c) => c.minOrders === 5).percent,
          25,
        );
        assert.equal(
          cust4Coupons.some((c) => c.minOrders === 6 || c.minOrders === 7),
          false,
        );

        // Cleanup r5, r6, r7
        for (const id of [r5.id, r6.id, r7.id]) {
          await fetch(`${base}/admin/loyalty-rules?id=${id}`, {
            method: "DELETE",
            headers: admin.headers,
          });
        }
      },
    );

    await t.test(
      "4d. Editing rule percent affects only future coupons, and reuse / cross-user coupon redemption fails (400)",
      async () => {
        // Edit rule3 (minOrders=3) from 10% to 35%
        const patchRes = await fetch(`${base}/admin/loyalty-rules`, {
          method: "PATCH",
          headers: admin.headers,
          body: JSON.stringify({ id: rule3Id, percent: 35 }),
        });
        assert.equal(patchRes.status, 200);

        // Customer 1's previously issued coupon MUST remain 10%
        const cust1Coupon = await prisma.loyaltyCoupon.findUnique({
          where: { id: autoCouponId },
        });
        assert.equal(cust1Coupon.percent, 10);

        // New customer (cust5) reaching 3 orders gets 35%
        await prisma.user.update({
          where: { id: cust5.user.id },
          data: { successfulOrdersCount: 2 },
        });
        const c5Ord3 = (await (await placeOrder(cust5, 1)).json()).order.id;
        assert.equal((await deliverOrder(c5Ord3)).status, 200);

        const cust5Coupons = await prisma.loyaltyCoupon.findMany({
          where: { userId: cust5.user.id },
        });
        assert.equal(cust5Coupons.length, 1);
        assert.equal(cust5Coupons[0].percent, 35);
        assert.equal(cust5Coupons[0].source, "AUTO");

        // Reuse used coupon by cust1 -> 400
        const reuseRes = await placeOrder(cust1, 1, autoCouponCode);
        assert.equal(reuseRes.status, 400);

        // Use cust5's unused coupon by cust2 -> 400
        const otherUserRes = await placeOrder(cust2, 1, cust5Coupons[0].code);
        assert.equal(otherUserRes.status, 400);
      },
    );

    await t.test(
      "4e. Complete independence between CreditTierRule and LoyaltyDiscountRule",
      async () => {
        // Create CreditTierRule: 3 orders -> 25,000,000 credit limit
        const creditRuleRes = await fetch(`${base}/admin/credit-rules`, {
          method: "POST",
          headers: admin.headers,
          body: JSON.stringify({
            minSuccessfulOrders: 3,
            creditLimit: 25000000,
            label: "سطح اعتباری ۳",
          }),
        });
        assert.equal(creditRuleRes.status, 200);
        const creditRule = (await creditRuleRes.json()).rule;

        // Loyalty rules list is unaffected by CreditTierRule
        const loyaltyRulesList = (
          await (
            await fetch(`${base}/admin/loyalty-rules`, {
              headers: admin.headers,
            })
          ).json()
        ).rules;
        assert.equal(loyaltyRulesList.length, 1);
        assert.equal(loyaltyRulesList[0].id, rule3Id);

        // Cust5 is unverified: loyalty coupon was issued (35%), creditLimit must stay 0
        const cust5Db = await prisma.user.findUnique({
          where: { id: cust5.user.id },
        });
        assert.equal(cust5Db.isVerified, false);
        assert.equal(cust5Db.creditLimit, 0);

        // Deleting CreditTierRule does not delete LoyaltyDiscountRule or LoyaltyCoupons
        const delCreditRule = await fetch(
          `${base}/admin/credit-rules?id=${creditRule.id}`,
          { method: "DELETE", headers: admin.headers },
        );
        assert.equal(delCreditRule.status, 200);

        const loyaltyAfterCreditDelete = (
          await (
            await fetch(`${base}/admin/loyalty-rules`, {
              headers: admin.headers,
            })
          ).json()
        ).rules;
        assert.equal(loyaltyAfterCreditDelete.length, 1);

        // Deleting LoyaltyDiscountRule leaves LoyaltyCoupon intact (with ruleId: null) and does not affect CreditTierRule
        const delLoyaltyRule = await fetch(
          `${base}/admin/loyalty-rules?id=${rule3Id}`,
          { method: "DELETE", headers: admin.headers },
        );
        assert.equal(delLoyaltyRule.status, 200);

        const c5CouponAfterRuleDelete = await prisma.loyaltyCoupon.findFirst({
          where: { userId: cust5.user.id },
        });
        assert.ok(c5CouponAfterRuleDelete);
        assert.equal(c5CouponAfterRuleDelete.percent, 35);
        assert.equal(c5CouponAfterRuleDelete.ruleId, null);
      },
    );
  } finally {
    await browser?.close().catch(() => {});
    server?.kill("SIGKILL");
    await prisma?.$disconnect().catch(() => {});
    await pg?.stop().catch(() => {});
    if (tempDbDir) rmSync(tempDbDir, { recursive: true, force: true });
    if (outboxDir) rmSync(outboxDir, { recursive: true, force: true });
  }
});
