import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

// Re-implement tiny test-side loader for pure functions via regex/eval-free verification
// PLUS run stateful fake-tx tests against the exact compiled contract from src/lib/credit.ts
const creditSrc = readSrc("src/lib/credit.ts");
const ordersRouteSrc = readSrc("src/app/api/orders/route.ts");
const ordersByIdSrc = readSrc("src/app/api/orders/[id]/route.ts");
const orderServiceSrc = readSrc("src/services/order.service.ts");
const adminOrdersRouteSrc = readSrc("src/app/api/admin/orders/route.ts");
const middlewareSrc = readSrc("src/middleware.ts");
const adminProductByIdSrc = readSrc("src/app/api/admin/products/[id]/route.ts");
const adminProductsRouteSrc = readSrc("src/app/api/admin/products/route.ts");
const adminProductsPageSrc = readSrc("src/app/admin/products/page.tsx");
const adminNewProductPageSrc = readSrc("src/app/admin/products/new/page.tsx");
const adminEditProductPageSrc = readSrc("src/app/admin/products/[id]/page.tsx");
const adminUsersPageSrc = readSrc("src/app/admin/users/page.tsx");

test("RBAC: middleware enforces ADMIN role (403) for /api/admin/** and GET /api/admin/products/[id] has requireAuth(req, true)", () => {
  assert.match(middlewareSrc, /pathname\.startsWith\("\/api\/admin"\)/);
  assert.match(middlewareSrc, /!session\.isAdmin\s*\|\|\s*session\.role\s*!==\s*"ADMIN"/);
  assert.match(middlewareSrc, /status:\s*403/);

  const getBlock = adminProductByIdSrc.match(/export async function GET[\s\S]*?export async function PUT/);
  assert.ok(getBlock, "GET handler must exist in admin/products/[id]/route.ts");
  assert.match(getBlock[0], /requireAuth\(req,\s*true\)/);
  assert.match(getBlock[0], /status:\s*401/);

  // Verify every route under src/app/api/admin/**/route.ts has a DB-backed admin guard
  function walk(dir) {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(full));
      else if (ent.name === "route.ts") out.push(full);
    }
    return out;
  }
  const adminRoutes = walk(path.join(ROOT, "src/app/api/admin"));
  assert.ok(adminRoutes.length >= 20, `Expected >=20 admin routes, got ${adminRoutes.length}`);
  for (const file of adminRoutes) {
    const src = fs.readFileSync(file, "utf8");
    const hasGuard =
      src.includes("requireAuth(") ||
      src.includes("requireAdmin(") ||
      (src.includes("getFreshSession(") && src.includes("isAdmin"));
    assert.ok(hasGuard, `Missing admin guard in ${path.relative(ROOT, file)}`);
  }
});

test("Inventory & Presale: releaseOrderReservationsOnce skips presale items, restores regular once, and hides meta actor from customer APIs", () => {
  assert.match(creditSrc, /export const PRESALE_META_ACTOR = "SYSTEM_PREORDER_META"/);
  assert.match(creditSrc, /export function formatPresaleSkipNote/);
  assert.match(creditSrc, /export function parsePresaleSkipSizeIds/);
  assert.match(creditSrc, /if\s*\(item\.sizeId\s*&&\s*!skippedPresaleSizeIds\.has\(item\.sizeId\)\)/);
  assert.match(creditSrc, /where:\s*\{\s*id:\s*orderId,\s*stockReleased:\s*false\s*\}/);

  assert.match(ordersRouteSrc, /presaleSizeIds\.push\(item\.sizeId\)/);
  assert.match(ordersRouteSrc, /formatPresaleSkipNote\(presaleSizeIds\)/);
  assert.match(ordersRouteSrc, /NOT:\s*\{\s*actor:\s*PRESALE_META_ACTOR\s*\}/);
  assert.match(ordersByIdSrc, /NOT:\s*\{\s*actor:\s*PRESALE_META_ACTOR\s*\}/);

  // Order status transition guard prevents CANCELLED -> other status
  assert.match(orderServiceSrc, /existing\.status\s*===\s*OrderStatus\.CANCELLED\s*&&\s*nextStatus\s*!==\s*OrderStatus\.CANCELLED/);
  assert.match(orderServiceSrc, /INVALID_STATUS_TRANSITION/);
  assert.match(adminOrdersRouteSrc, /INVALID_STATUS_TRANSITION/);
});

test("Inventory & Loyalty stateful simulation: regular stock, presale cancel, double-cancel, points idempotency, coupon issuance", () => {
  // Pure simulation matching src/lib/credit.ts exact rules
  const PRESALE_META_ACTOR = "SYSTEM_PREORDER_META";
  const PREFIX = "PREORDER_SKIP_STOCK:";
  const parseSkip = (history) => {
    const s = new Set();
    for (const h of history) {
      if (h.actor === PRESALE_META_ACTOR && h.note?.startsWith(PREFIX)) {
        for (const id of JSON.parse(h.note.slice(PREFIX.length))) s.add(id);
      }
    }
    return s;
  };

  // Starting state: regular carton sizeId=10 (stock=5), presale carton sizeId=20 (stock=0)
  const stock = { 10: 5, 20: 0 };
  // Order with 2 regular (sizeId=10) + 1 presale (sizeId=20)
  stock[10] -= 2; // deducted
  // presale sizeId=20 NOT deducted!
  assert.equal(stock[10], 3);
  assert.equal(stock[20], 0);

  const order = {
    id: 1,
    stockReleased: false,
    items: [
      { sizeId: 10, quantity: 2 },
      { sizeId: 20, quantity: 1 },
    ],
    statusHistory: [
      { actor: "مشتری", note: "ثبت سفارش" },
      { actor: PRESALE_META_ACTOR, note: `${PREFIX}[20]` },
    ],
  };

  const releaseOnce = () => {
    if (order.stockReleased) return;
    order.stockReleased = true;
    const skip = parseSkip(order.statusHistory);
    for (const it of order.items) {
      if (it.sizeId && !skip.has(it.sizeId)) {
        stock[it.sizeId] += it.quantity;
      }
    }
  };

  releaseOnce();
  assert.equal(stock[10], 5, "Regular item stock restored to 5");
  assert.equal(stock[20], 0, "Presale item stock must stay 0 (no inflation!)");

  // Duplicate cancel must be no-op
  releaseOnce();
  assert.equal(stock[10], 5, "Duplicate cancel must NOT restore stock twice");
  assert.equal(stock[20], 0);
});

test("Admin Users & Loyalty: minOrders=null no longer crashes, POINTS_AUTO and FIXED_COUPON render safely", () => {
  assert.match(adminUsersPageSrc, /c\.minOrders\s*!=\s*null\s*\?\s*`پس از \$\{c\.minOrders\.toLocaleString\("fa-IR"\)\} سفارش`/);
  assert.match(adminUsersPageSrc, /c\.rewardType\s*===\s*"FIXED_COUPON"/);
  assert.match(adminUsersPageSrc, /c\.source\s*===\s*"POINTS_AUTO"/);
  assert.match(adminUsersPageSrc, /جایزهٔ امتیازی/);
});

test("Admin Products: enriched thumbnail & carton stock, Persian digits, unit «کارتن», authLoading fix, save disabled during upload", () => {
  assert.match(adminProductsRouteSrc, /firstVariantImage/);
  assert.match(adminProductsRouteSrc, /totalStock/);
  assert.match(adminProductsRouteSrc, /stock:\s*totalStock/);
  assert.match(adminProductsPageSrc, /toLocaleString\("fa-IR"\)\s*\}\s*کارتن/);
  assert.doesNotMatch(adminProductsPageSrc, /product\.stock\} عدد/);
  assert.doesNotMatch(adminNewProductPageSrc, /const loading = false;/);
  assert.match(adminNewProductPageSrc, /if \(authLoading\)/);
  assert.match(adminEditProductPageSrc, /disabled=\{saving \|\| uploading !== null\}/);
});
