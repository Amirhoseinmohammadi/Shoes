import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const CHROME = "/usr/bin/google-chrome";
const SHOT_DIR = process.env.ARTMAN_SHOT_DIR || "";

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
    } catch {}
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

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const header of setCookies) {
    const pair = header.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) {
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (!val || /max-age=0/i.test(header)) jar.delete(name);
      else jar.set(name, val);
    }
  }
  return jar;
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function waitForServer(baseUrl, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/config`);
      if (res.ok) return;
    } catch {}
    await sleep(300);
  }
  throw new Error(`Server did not become ready at ${baseUrl}`);
}

class CDP {
  constructor(proc, ws, userDataDir) {
    this.proc = proc;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this.seq = 0;
    this.pending = new Map();
    this.pageErrors = [];
    this.consoleErrors = [];
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.pageErrors.push(msg.params.exceptionDetails?.text ?? "exception");
      } else if (
        msg.method === "Runtime.consoleAPICalled" &&
        msg.params.type === "error"
      ) {
        const text = msg.params.args
          .map((a) => a.value ?? a.description ?? "")
          .join(" ");
        this.consoleErrors.push(text);
      }
    });
  }

  static async launch() {
    const port = await getFreePort();
    const userDataDir = mkdtempSync(path.join(os.tmpdir(), "artman-e2e-cdp-"));
    const proc = spawn(
      CHROME,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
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
          if (targets.some((t) => t.type === "page" && t.webSocketDebuggerUrl))
            break;
        }
      } catch {}
      await sleep(250);
    }
    const target = targets?.find((t) => t.type === "page");
    assert.ok(target, "Chrome page target not found");
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res, { once: true });
      ws.addEventListener("error", rej, { once: true });
    });
    const cdp = new CDP(proc, ws, userDataDir);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    return cdp;
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async setViewport(width, height, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
  }

  async goto(url, waitMs = 1500) {
    await this.send("Page.navigate", { url });
    await sleep(waitMs);
    await this.eval(
      `new Promise(r => document.readyState === 'complete' ? setTimeout(r, 400) : window.addEventListener('load', () => setTimeout(r, 400), { once: true }))`,
    );
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `Eval error: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception)}`,
      );
    }
    return res.result?.value;
  }

  async waitForText(substring, timeoutMs = 12_000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(
        `document.body.innerText.includes(${JSON.stringify(substring)})`,
      );
      if (ok) return true;
      await sleep(250);
    }
    const sample = await this.eval(`document.body.innerText.slice(0, 600)`);
    throw new Error(`Timed out waiting for text "${substring}". Page: ${sample}`);
  }

  async clickButton(text, exact = false) {
    const ok = await this.eval(`(() => {
      const els = [...document.querySelectorAll('button, a')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !el.disabled;
      });
      const t = els.find(el => {
        const s = el.innerText.replace(/\\s+/g, ' ').trim();
        return ${exact ? `s === ${JSON.stringify(text)}` : `s.includes(${JSON.stringify(text)})`};
      });
      if (!t) return false;
      t.scrollIntoView({ block: 'center' });
      t.click();
      return true;
    })()`);
    assert.ok(ok, `Could not find clickable element: ${text}`);
    await sleep(350);
  }

  async fillInput(selector, value) {
    const res = await this.eval(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.getBoundingClientRect().width > 0);
      if (!el) return { found: false };
      el.scrollIntoView({ block: 'center' });
      el.focus();
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { found: true, val: el.value, tag: el.tagName, disabled: el.disabled, ro: el.readOnly };
    })()`);
    console.log("FILL:", selector, "->", JSON.stringify(res));
    assert.ok(res.found, `Could not find input: ${selector}`);
    await sleep(150);
  }

  async screenshot(name) {
    if (!SHOT_DIR) return;
    await this.eval(`window.scrollTo(0, 0);`);
    await sleep(200);
    const metrics = await this.send("Page.getLayoutMetrics");
    const { data } = await this.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
      clip: {
        x: 0,
        y: 0,
        width: Math.ceil(metrics.contentSize.width),
        height: Math.min(Math.ceil(metrics.contentSize.height), 3500),
        scale: 1,
      },
    });
    const outPath = path.join(SHOT_DIR, name);
    writeFileSync(outPath, Buffer.from(data, "base64"));
    return outPath;
  }

  async checkOverflowAndTheme(label) {
    const info = await this.eval(`(() => {
      const surface = document.querySelector('.artman-surface');
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      return {
        overflow: sw - cw,
        scrollWidth: sw,
        clientWidth: cw,
        bg: surface ? getComputedStyle(surface).backgroundColor : null,
      };
    })()`);
    assert.equal(info.overflow, 0, `Horizontal overflow at ${label}: ${JSON.stringify(info)}`);
    assert.equal(info.bg, "rgb(252, 250, 244)", `Wrong surface bg at ${label}: ${info.bg}`);
    return info;
  }

  async setCookieJar(baseUrl, jar) {
    const urlObj = new URL(baseUrl);
    for (const [name, value] of jar.entries()) {
      await this.send("Network.setCookie", {
        name,
        value,
        domain: urlObj.hostname,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      });
    }
  }

  async clearCookies(baseUrl) {
    await this.send("Network.clearBrowserCookies");
  }

  async close() {
    try { this.ws.close(); } catch {}
    try { this.proc.kill("SIGTERM"); } catch {}
    try { rmSync(this.userDataDir, { recursive: true, force: true }); } catch {}
  }
}

test("Artman live redesign E2E: guest -> 2 cartons -> login -> checkout -> admin dispatch -> tracking + 360/1440px", async () => {
  const workDir = mkdtempSync(path.join(os.tmpdir(), "artman-live-e2e-"));
  const outboxFile = path.join(workDir, "otps.jsonl");
  const pgDir = path.join(workDir, "pgdata");
  writeFileSync(outboxFile, "", { encoding: "utf8", mode: 0o600 });

  let pg = null;
  let dbUrl = process.env.TEST_DATABASE_URL || "";
  if (!dbUrl) {
    const EmbeddedPostgres = await loadEmbeddedPostgres();
    assert.ok(EmbeddedPostgres, "No TEST_DATABASE_URL or embedded-postgres found");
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
    await pg.createDatabase("artman_test");
    dbUrl = `postgresql://postgres:postgres@127.0.0.1:${pgPort}/artman_test?schema=public`;
  }

  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  let serverProc = null;
  let serverLogs = "";
  let cdp = null;

  try {
    // 1. Deploy migrations strictly onto temp PostgreSQL
    execFileSync(
      "npx",
      ["prisma", "migrate", "deploy", "--schema=./prisma/schema.prisma"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "pipe",
      },
    );

    // 2. Seed Jordan (12-pair single-color @ 500,000 toman/pair, stock = 5) + second product
    const jordan = await prisma.product.create({
      data: {
        name: "جردن",
        brand: "پاموک",
        category: "پسر",
        subCategory: "کتونی",
        price: 500_000,
        description: "فروش فقط به‌صورت کارتن تک‌رنگ ۱۲ جفتی (سایز ۳۱ تا ۳۶، از هر سایز ۲ جفت).",
        image: "/images/products/jordan/jordan-kerem.webp",
        isActive: true,
        variants: {
          create: [
            {
              color: "کرم",
              availabilityStatus: "AVAILABLE",
              images: {
                create: [
                  { url: "/images/products/jordan/jordan-kerem.webp" },
                  { url: "/images/products/jordan/jordan-sefid-meshki.webp" },
                ],
              },
              sizes: {
                create: {
                  size: "کارتن ۱۲ جفتی (۳۱×۲، ۳۲×۲، ۳۳×۲، ۳۴×۲، ۳۵×۲، ۳۶×۲)",
                  pairSizes: [31, 31, 32, 32, 33, 33, 34, 34, 35, 35, 36, 36],
                  stock: 5,
                },
              },
            },
            {
              color: "مشکی",
              availabilityStatus: "AVAILABLE",
              images: {
                create: [{ url: "/images/products/jordan/jordan-sefid-meshki.webp" }],
              },
              sizes: {
                create: {
                  size: "کارتن ۱۲ جفتی (۳۱×۲، ۳۲×۲، ۳۳×۲، ۳۴×۲، ۳۵×۲، ۳۶×۲)",
                  pairSizes: [31, 31, 32, 32, 33, 33, 34, 34, 35, 35, 36, 36],
                  stock: 4,
                },
              },
            },
          ],
        },
      },
      include: { variants: { include: { sizes: true } } },
    });
    const jordanKeremSize = jordan.variants[0].sizes[0];

    await prisma.product.create({
      data: {
        name: "دو خط",
        brand: "پاندا",
        category: "میانه",
        subCategory: "کتونی",
        price: 370_000,
        description: "کارتن تک‌رنگ ۱۰ جفتی (سایز ۳۲ تا ۳۶).",
        image: "/images/products/doKhat/doKhat-sefid-meshki.webp",
        isActive: true,
        variants: {
          create: {
            color: "سفید",
            availabilityStatus: "AVAILABLE",
            images: {
              create: [{ url: "/images/products/doKhat/doKhat-sefid-meshki.webp" }],
            },
            sizes: {
              create: {
                size: "کارتن ۱۰ جفتی (۳۲×۲، ۳۳×۲، ۳۴×۲، ۳۵×۲، ۳۶×۲)",
                pairSizes: [32, 32, 33, 33, 34, 34, 35, 35, 36, 36],
                stock: 6,
              },
            },
          },
        },
      },
    });

    // Seed Admin + Customer 2 (local Iranian format matching normalizeIdentifier)
    await prisma.user.create({
      data: {
        authPhone: "09120000001",
        phoneVerifiedAt: new Date(),
        firstName: "مدیر",
        lastName: "آرتمان",
        role: "ADMIN",
      },
    });
    await prisma.user.create({
      data: {
        authPhone: "09139998877",
        phoneVerifiedAt: new Date(),
        firstName: "مشتری",
        lastName: "دوم",
        role: "CUSTOMER",
      },
    });

    // 3. Start production server
    const appPort = await getFreePort();
    const baseUrl = `http://127.0.0.1:${appPort}`;
    const sessionSecret = crypto.randomBytes(24).toString("hex");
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
          LEGACY_TELEGRAM_AUTH_ENABLED: "false",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    serverProc.stdout.on("data", (d) => (serverLogs += String(d)));
    serverProc.stderr.on("data", (d) => (serverLogs += String(d)));
    await waitForServer(baseUrl);

    const apiLoginOtp = async (phoneLocal) => {
      const jar = new Map();
      const reqRes = await fetch(`${baseUrl}/api/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "PHONE", identifier: phoneLocal, purpose: "LOGIN" }),
      });
      assert.equal(reqRes.status, 200, `OTP request failed for ${phoneLocal}`);
      let rec = null;
      for (let i = 0; i < 20; i++) {
        rec = readLatestOtp(outboxFile, "PHONE", phoneLocal);
        if (rec?.code) break;
        await sleep(150);
      }
      assert.ok(rec?.code, `OTP not found in outbox for ${phoneLocal}`);
      const verRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "PHONE",
          identifier: phoneLocal,
          purpose: "LOGIN",
          code: rec.code,
        }),
      });
      assert.equal(verRes.status, 200, `OTP verify failed for ${phoneLocal}`);
      extractCookies(verRes, jar);
      return jar;
    };

    cdp = await CDP.launch();

    // 4. Home & Catalog screenshots at 1440px and 360px
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${baseUrl}/`);
    await cdp.waitForText("جردن");
    await cdp.checkOverflowAndTheme("home-1440");
    await cdp.screenshot("live_home_desktop.png");

    await cdp.goto(`${baseUrl}/products`);
    await cdp.waitForText("جردن");
    await cdp.checkOverflowAndTheme("products-1440");
    await cdp.screenshot("live_catalog_desktop.png");

    await cdp.setViewport(360, 780, true);
    await cdp.goto(`${baseUrl}/`);
    await cdp.waitForText("جردن");
    await cdp.checkOverflowAndTheme("home-360");
    await cdp.screenshot("live_home_mobile.png");

    await cdp.goto(`${baseUrl}/products`);
    await cdp.waitForText("جردن");
    await cdp.checkOverflowAndTheme("products-360");
    await cdp.screenshot("live_catalog_mobile.png");

    // 5. Guest selects 2 cartons of 12-pair Jordan (single color کرم) @ 500k/pair
    await cdp.goto(`${baseUrl}/products/${jordan.id}`);
    await cdp.waitForText("جردن");
    await cdp.checkOverflowAndTheme("product-360");

    const incOk = await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => {
        const al = b.getAttribute('aria-label') || '';
        const t = b.innerText.trim();
        return b.getBoundingClientRect().width > 0 && !b.disabled && (al.includes('افزایش') || t === '+');
      });
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.ok(incOk, "Increment button not found on product detail");
    await sleep(300);
    await cdp.waitForText("۲ کارتن، ۲۴ جفت");
    await cdp.waitForText("۱۲٬۰۰۰٬۰۰۰ تومان");
    await cdp.waitForText("۱۲ میلیون تومان");
    await cdp.screenshot("live_product_mobile.png");

    await cdp.setViewport(1440, 900, false);
    await sleep(250);
    await cdp.checkOverflowAndTheme("product-1440");
    await cdp.screenshot("live_product_desktop.png");

    await cdp.setViewport(360, 780, true);
    await sleep(200);
    await cdp.clickButton("افزودن به سبد خرید");
    await cdp.waitForText("مشاهده سبد");

    // Guest views /cart
    await cdp.goto(`${baseUrl}/cart`);
    await cdp.waitForText("۲ کارتن، ۲۴ جفت");
    await cdp.waitForText("۱۲٬۰۰۰٬۰۰۰ تومان");
    await cdp.waitForText("۱۲ میلیون تومان");
    await cdp.waitForText("خارج از اپ");
    await cdp.checkOverflowAndTheme("cart-guest-360");
    await cdp.screenshot("live_cart_mobile.png");

    // 6. Guest signs in through real /login?next=/cart?checkout=1 with OTP
    await cdp.goto(`${baseUrl}/login?next=${encodeURIComponent("/cart?checkout=1")}`);
    await cdp.waitForText("ورود یا ثبت‌نام");
    await cdp.checkOverflowAndTheme("login-360");
    await cdp.waitForText("ورود با کد یک‌بارمصرف");
    await cdp.clickButton("ورود با کد یک‌بارمصرف");
    await cdp.waitForText("دریافت کد تأیید");
    await cdp.fillInput('input[type="tel"], input[inputmode="tel"], input[dir="ltr"]', "09151234567");
    await cdp.clickButton("دریافت کد تأیید");
    let custOtp = null;
    for (let i = 0; i < 30; i++) {
      custOtp = readLatestOtp(outboxFile, "PHONE", "09151234567");
      if (custOtp?.code) break;
      await sleep(150);
    }
    assert.ok(custOtp?.code, "Customer OTP not sent to outbox");
    await cdp.waitForText("تأیید و ورود");
    await cdp.fillInput('input[autocomplete="one-time-code"], input[inputmode="numeric"]', custOtp.code);
    await cdp.clickButton("تأیید و ورود");

    // Should land back on /cart?checkout=1 with SAME 2-carton cart & checkout modal open!
    await cdp.waitForText("۲ کارتن، ۲۴ جفت", 15_000);
    await cdp.waitForText("۱۲٬۰۰۰٬۰۰۰ تومان", 10_000);
    await cdp.waitForText("۱۲ میلیون تومان", 10_000);
    await cdp.waitForText("نشانی گیرنده", 10_000);
    await sleep(1000);
    await cdp.checkOverflowAndTheme("cart-checkout-360");

    // 7. Negative check: empty address blocked!
    await cdp.fillInput('[role="dialog"] input[autocomplete="name"]', "رضا مرادی");
    await sleep(150);
    const nameAfterSleep = await cdp.eval(`document.querySelector('[role="dialog"] input[autocomplete="name"]')?.value`);
    console.log("NAME_AFTER_SLEEP:", JSON.stringify(nameAfterSleep));
    if (nameAfterSleep !== "رضا مرادی") {
      await cdp.eval(`(() => {
        const el = document.querySelector('[role="dialog"] input[autocomplete="name"]');
        const propsKey = Object.keys(el).find(k => k.startsWith('__reactProps$'));
        el.value = "رضا مرادی";
        el[propsKey]?.onChange?.({ target: el, currentTarget: el });
      })()`);
      await sleep(150);
    }
    await cdp.fillInput('[role="dialog"] textarea[name="address"]', "");
    console.log("CHECKOUT_INPUTS:", await cdp.eval(`({name:document.querySelector('[role="dialog"] input[autocomplete="name"]')?.value,phone:document.querySelector('[role="dialog"] input[autocomplete="tel"]')?.value,addr:document.querySelector('[role="dialog"] textarea[name="address"]')?.value})`));
    await cdp.clickButton("ثبت سفارش", true);
    await sleep(400);
    const alertText = await cdp.eval(`[...document.querySelectorAll('[role="alert"]')].map(e => e.textContent).join(' | ')`);
    console.log("EMPTY_ADDRESS_ALERT:", alertText);
    assert.ok(alertText.includes("نشانی گیرنده"), `Expected empty address error, got: ${alertText}`);
    assert.equal(await prisma.order.count(), 0, "Empty address must not create an order!");

    // 8. Valid checkout -> 1 order saved & stock decremented 5 -> 3
    await cdp.fillInput(
      'textarea[name="address"]',
      "مشهد، خیابان ۱۷ شهریور، پاساژ عدالت، پلاک ۲۴",
    );
    await cdp.clickButton("ثبت سفارش", true);
    await sleep(1200);
    await cdp.waitForText("ثبت شد", 10_000);

    const orders = await prisma.order.findMany({ include: { items: true } });
    assert.equal(orders.length, 1, "Expected exactly 1 order saved");
    assert.equal(orders[0].total, 12_000_000, "Order total must be 12,000,000 toman");
    assert.equal(orders[0].items[0].quantity, 2, "Order item quantity must be 2 cartons");
    const updatedSize = await prisma.size.findUnique({ where: { id: jordanKeremSize.id } });
    assert.equal(updatedSize.stock, 3, "Stock must decrement from 5 to 3 after 2-carton order");

    const orderId = orders[0].id;

    // 9. Negative check: Customer 2 gets 403 accessing Customer 1's order
    const cust2Jar = await apiLoginOtp("09139998877");
    const forbiddenRes = await fetch(`${baseUrl}/api/orders/${orderId}`, {
      headers: { Cookie: cookieHeader(cust2Jar) },
    });
    assert.equal(forbiddenRes.status, 403, "Another customer MUST receive 403 on foreign order");

    // 10. Save Customer 1 session cookie, then Admin login -> /admin & /admin/orders -> negative empty dispatch -> valid dispatch
    const savedCust1Cookies = (await cdp.send("Network.getCookies", { urls: [baseUrl] })).cookies;
    const adminJar = await apiLoginOtp("09120000001");
    await cdp.clearCookies(baseUrl);
    await cdp.setCookieJar(baseUrl, adminJar);

    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${baseUrl}/admin`);
    await cdp.waitForText("مدیریت سفارشات و ارسال");
    await cdp.checkOverflowAndTheme("admin-dashboard-1440");
    await cdp.screenshot("live_admin_dashboard_desktop.png");

    await cdp.goto(`${baseUrl}/admin/orders`);
    await cdp.waitForText("رضا مرادی");
    await cdp.checkOverflowAndTheme("admin-orders-1440");
    await cdp.screenshot("live_admin_orders_desktop.png");

    // Attempt dispatch with empty shipment code
    await cdp.clickButton("ثبت ارسال و وضعیت ارسال‌شده");
    await sleep(400);
    const hasAlert = await cdp.eval(`document.querySelectorAll('[role="alert"]').length > 0 || document.body.innerText.includes('الزامی')`);
    assert.ok(hasAlert, "Dispatch without carrier/code must show validation error");
    const stillPending = await prisma.order.findUnique({ where: { id: orderId } });
    assert.equal(stillPending.status, "PENDING", "Order must remain PENDING without shipment code");

    // Fill carrier & shipment code and dispatch
    await cdp.fillInput(`#carrier-${orderId}`, "پست پیشتاز");
    await cdp.fillInput(`#shipment-${orderId}`, "PST-778899");
    await cdp.clickButton("ثبت ارسال و وضعیت ارسال‌شده");
    await sleep(1000);
    await cdp.waitForText("ارسال شده");
    await cdp.waitForText("PST-778899");
    await cdp.screenshot("live_admin_dispatched_desktop.png");

    const shippedOrder = await prisma.order.findUnique({ where: { id: orderId } });
    assert.equal(shippedOrder.status, "SHIPPED");
    assert.equal(shippedOrder.carrierName, "پست پیشتاز");
    assert.equal(shippedOrder.shipmentCode, "PST-778899");

    // Check admin mobile 360px
    await cdp.setViewport(360, 780, true);
    await cdp.goto(`${baseUrl}/admin/orders`);
    await cdp.waitForText("رضا مرادی");
    await cdp.checkOverflowAndTheme("admin-orders-360");

    // 11. Customer 1 checks /orders and sees "ارسال شده" + "پست پیشتاز" + "PST-778899"
    await cdp.clearCookies(baseUrl);
    for (const c of savedCust1Cookies) {
      await cdp.send("Network.setCookie", {
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path,
        httpOnly: c.httpOnly,
        sameSite: c.sameSite || "Lax",
      });
    }

    await cdp.setViewport(360, 780, true);
    await cdp.goto(`${baseUrl}/orders`);
    await cdp.waitForText("ارسال شده");
    await cdp.waitForText("پست پیشتاز");
    await cdp.waitForText("PST-778899");
    await cdp.checkOverflowAndTheme("orders-360");
    await cdp.screenshot("live_orders_mobile.png");

    await cdp.setViewport(1440, 900, false);
    await sleep(300);
    await cdp.checkOverflowAndTheme("orders-1440");
    await cdp.screenshot("live_orders_desktop.png");

    assert.equal(cdp.pageErrors.length, 0, `Page errors: ${cdp.pageErrors.join(" | ")}`);
    console.log("ARTMAN_LIVE_E2E_PASS", {
      orderId,
      total: shippedOrder.total,
      stockBefore: 5,
      stockAfter: updatedSize.stock,
      carrier: shippedOrder.carrierName,
      shipmentCode: shippedOrder.shipmentCode,
    });
  } finally {
    if (cdp) await cdp.close();
    if (serverProc) {
      try { process.kill(-serverProc.pid, "SIGTERM"); } catch {}
    }
    await prisma.$disconnect().catch(() => {});
    if (pg) await pg.stop().catch(() => {});
    try { rmSync(workDir, { recursive: true, force: true }); } catch {}
    if (serverLogs && process.env.DEBUG_SERVER_LOGS) console.log(serverLogs);
  }
});
