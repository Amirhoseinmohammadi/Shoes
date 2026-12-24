"use client";

import AdminLoyaltyRules from "@/components/AdminLoyaltyRules";
import LoyaltyCouponForm from "@/components/LoyaltyCouponForm";
import { useEffect, useState, useCallback, useId } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import EmptyState from "@/components/Common/EmptyState";
import type {
  CreditLedgerEntry,
  CreditTierRuleItem,
  LoyaltyCouponItem,
} from "@/types/order";
import {
  ArrowRightIcon,
  UserGroupIcon,
  MagnifyingGlassIcon,
  CalendarIcon,
  ShoppingBagIcon,
  PhoneIcon,
  EnvelopeIcon,
  AtSymbolIcon,
  ShieldCheckIcon,
  ShieldExclamationIcon,
  TagIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

type MigrationFilter = "ALL" | "LEGACY_PENDING" | "MIGRATED" | "WEB_ONLY";

interface UserItem {
  id: number;
  role: "CUSTOMER" | "ADMIN";
  telegramId: string | null;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  authPhone?: string | null;
  phoneVerifiedAt?: string | null;
  authEmail?: string | null;
  emailVerifiedAt?: string | null;
  isLegacyAccount: boolean;
  hasVerifiedContact: boolean;
  migrationStatus: "MIGRATED" | "LEGACY_PENDING" | "WEB_ONLY";
  legacyMigratedAt?: string | null;
  lastLoginAt?: string | null;
  isVerified: boolean;
  creditLimit: number;
  creditUsed: number;
  loyaltyPoints?: number;
  successfulOrdersCount: number;
  createdAt: string;
  _count?: { orders: number };
  creditLedger?: CreditLedgerEntry[];
  loyaltyPointLedger?: Array<{
    id: number;
    type: string;
    points: number;
    balanceAfter: number;
    reason: string;
    createdAt: string;
  }>;
  loyaltyCoupons?: LoyaltyCouponItem[];
}

interface CreditEditDraft {
  creditLimit: string;
  reason: string;
}

const MIGRATION_TABS: { value: MigrationFilter; label: string }[] = [
  { value: "ALL", label: "همه" },
  { value: "LEGACY_PENDING", label: "قدیمی منتظر مهاجرت" },
  { value: "MIGRATED", label: "مهاجرت‌کرده" },
  { value: "WEB_ONLY", label: "وب مستقل" },
];

function getMigrationBadge(status: UserItem["migrationStatus"]) {
  if (status === "LEGACY_PENDING") {
    return {
      label: "قدیمی (منتظر اتصال)",
      className:
        "border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] text-[var(--artman-status-warning-fg)]",
    };
  }
  if (status === "MIGRATED") {
    return {
      label: "مهاجرت‌کرده",
      className:
        "border border-[var(--artman-status-confirmed-border)] bg-[var(--artman-status-confirmed-bg)] text-[var(--artman-status-confirmed-fg)]",
    };
  }
  return {
    label: "حساب وب",
    className:
      "border border-[var(--artman-status-processing-border)] bg-[var(--artman-status-processing-bg)] text-[var(--artman-status-processing-fg)]",
  };
}

export default function AdminUsersPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const searchInputId = useId();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [rules, setRules] = useState<CreditTierRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [migrationFilter, setMigrationFilter] =
    useState<MigrationFilter>("ALL");
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, CreditEditDraft>>({});

  const [newMinOrders, setNewMinOrders] = useState("1");
  const [newRuleLimit, setNewRuleLimit] = useState("");
  const [newRuleLabel, setNewRuleLabel] = useState("");

  const fetchAll = useCallback(
    async (
      query = "",
      status: MigrationFilter = "ALL",
      silent = false,
    ) => {
      try {
        if (!silent) setLoading(true);
        const params = new URLSearchParams();
        if (query.trim()) params.set("search", query.trim());
        params.set("migrationStatus", status);
        const userUrl = `/api/admin/users?${params.toString()}`;
        const [uRes, rRes] = await Promise.all([
          fetch(userUrl, { credentials: "include" }),
          fetch("/api/admin/credit-rules", { credentials: "include" }),
        ]);
        const uData = await uRes.json();
        const rData = await rRes.json();
        const list: UserItem[] = uData?.users ?? uData?.data?.users ?? [];
        setUsers(Array.isArray(list) ? list : []);
        setDrafts((prev) => {
          const next: Record<number, CreditEditDraft> = {};
          for (const u of list) {
            next[u.id] = {
              creditLimit:
                prev[u.id]?.creditLimit ?? String(u.creditLimit ?? 0),
              reason: prev[u.id]?.reason ?? "",
            };
          }
          return next;
        });
        const rList = rData?.rules ?? rData?.data?.rules ?? [];
        setRules(Array.isArray(rList) ? rList : []);
      } catch {
        toast.error("خطا در بارگذاری اطلاعات مشتریان");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (isAdmin) fetchAll(search, migrationFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, migrationFilter, fetchAll]);

  const handleToggleVerify = async (u: UserItem) => {
    try {
      setBusyUserId(u.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: u.id,
          isVerified: !u.isVerified,
          applyTierRule: !u.isVerified,
        }),
      });
      const data = await res.json();
      const updated = data?.user ?? data?.data?.user;
      if (!res.ok || !data?.success || !updated) {
        toast.error(data?.error || "خطا در تغییر وضعیت تأیید تجاری");
        return;
      }
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setDrafts((p) => ({
        ...p,
        [u.id]: {
          creditLimit: String(updated.creditLimit ?? 0),
          reason: "",
        },
      }));
      toast.success(
        updated.isVerified
          ? "تأیید تجاری خرید اعتباری فعال شد"
          : "تأیید تجاری خرید اعتباری لغو شد",
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveCreditLimit = async (u: UserItem) => {
    const draft = drafts[u.id];
    const limitNum = Number(draft?.creditLimit);
    const reason = (draft?.reason || "").trim();
    if (!Number.isFinite(limitNum) || limitNum < 0) {
      toast.error("سقف اعتبار نامعتبر است");
      return;
    }
    if (!reason) {
      toast.error("برای تغییر دستی سقف اعتبار، ثبت دلیل الزامی است");
      return;
    }

    try {
      setBusyUserId(u.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: u.id,
          creditLimit: limitNum,
          reason,
        }),
      });
      const data = await res.json();
      const updated = data?.user ?? data?.data?.user;
      if (!res.ok || !data?.success || !updated) {
        toast.error(data?.error || "خطا در ذخیره سقف اعتبار");
        return;
      }
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setDrafts((p) => ({
        ...p,
        [u.id]: { creditLimit: String(updated.creditLimit), reason: "" },
      }));
      toast.success("سقف اعتبار و گردش آن ثبت شد");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const minOrders = Number(newMinOrders);
    const limit = Number(newRuleLimit);
    if (
      !Number.isInteger(minOrders) ||
      minOrders < 0 ||
      !Number.isFinite(limit) ||
      limit < 0
    ) {
      toast.error("مقادیر قاعدهٔ اعتبار معتبر نیست");
      return;
    }
    const res = await fetch("/api/admin/credit-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        minSuccessfulOrders: minOrders,
        creditLimit: limit,
        label: newRuleLabel.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      toast.error(data?.error || "خطا در ثبت قاعده");
      return;
    }
    toast.success("قاعدهٔ اعتبار ذخیره شد");
    setNewRuleLimit("");
    setNewRuleLabel("");
    fetchAll(search, migrationFilter);
  };

  const handleDeleteRule = async (id: number) => {
    const res = await fetch(`/api/admin/credit-rules?id=${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      setRules((prev) => prev.filter((r) => r.id !== id));
      toast.success("قاعده حذف شد");
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-12">
        <LoadingSkeleton type="card" count={4} />
      </div>
    );
  }

  if (!isAdmin) return <AccessDenied />;

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[var(--artman-soft)] py-6 text-[var(--artman-ink)] sm:py-8"
    >
      <div className="container mx-auto max-w-6xl px-4">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] hover:border-[var(--artman-gold-border)]"
              aria-label="بازگشت به داشبورد"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-[var(--artman-ink)] break-words sm:text-2xl">
                <UserGroupIcon className="h-7 w-7 shrink-0 text-[var(--artman-gold-ink)]" />
                <span>
                  مشتریان، مهاجرت و اعتبار (
                  {users.length.toLocaleString("fa-IR")})
                </span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)] break-words">
                وضعیت راه‌های تماس تأییدشده، مهاجرت حساب‌های قدیمی و تأیید تجاری
                خرید اعتباری
              </p>
            </div>
          </div>

          <Link
            href="/admin/recovery"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-4 py-2.5 text-xs font-bold text-[var(--artman-status-warning-fg)] transition-opacity hover:opacity-90 sm:w-auto"
          >
            <KeyIcon className="h-4 w-4 shrink-0" />
            <span>درخواست‌های بازیابی و تعارض حساب</span>
          </Link>
        </div>

        {/* Search + Migration Status Filter */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-3.5 shadow-[var(--artman-shadow-soft)] sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="فیلتر وضعیت مهاجرت حساب‌ها"
          >
            {MIGRATION_TABS.map((tab) => {
              const active = migrationFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMigrationFilter(tab.value)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                      : "border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] hover:border-[var(--artman-gold-border)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <search className="w-full sm:w-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchAll(search, migrationFilter);
              }}
              className="flex w-full items-center gap-2 sm:w-auto"
            >
              <label htmlFor={searchInputId} className="sr-only">
                جستجوی نام، نام کاربری، موبایل، ایمیل یا شناسه تلگرام
              </label>
              <div className="relative min-w-0 flex-1 sm:w-72">
                <input
                  id={searchInputId}
                  type="search"
                  placeholder="جستجوی نام، موبایل، ایمیل یا نام کاربری..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] py-2.5 pr-10 pl-4 text-xs text-[var(--artman-ink)]"
                />
                <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]" />
              </div>
              <button
                type="submit"
                className="shrink-0 rounded-xl min-h-[42px] bg-[var(--artman-btn-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                جستجو
              </button>
            </form>
          </search>
        </div>

        {/* Credit Tier Rules (A05) — separate from Auto Loyalty Rules */}
        <section className="mb-6 min-w-0 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5">
          <h2 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
            قواعد سقف اعتبار بر پایهٔ خرید موفق (اختیاری / با تصمیم مدیر)
          </h2>
          <form
            onSubmit={handleAddRule}
            className="grid grid-cols-1 gap-3 sm:grid-cols-4"
          >
            <input
              type="number"
              min="0"
              aria-label="حداقل خرید موفق برای قاعده اعتبار"
              value={newMinOrders}
              onChange={(e) => setNewMinOrders(e.target.value)}
              placeholder="حداقل خرید موفق"
              className="min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
            />
            <input
              type="number"
              min="0"
              aria-label="سقف اعتبار به تومان"
              value={newRuleLimit}
              onChange={(e) => setNewRuleLimit(e.target.value)}
              placeholder="سقف اعتبار (تومان)"
              className="min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
            />
            <input
              type="text"
              aria-label="عنوان قاعده اعتبار"
              value={newRuleLabel}
              onChange={(e) => setNewRuleLabel(e.target.value)}
              placeholder="عنوان قاعده (مثلاً سطح نقره‌ای)"
              className="min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
            />
            <button
              type="submit"
              className="rounded-xl min-h-[42px] bg-[var(--artman-btn-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              ذخیره قاعده
            </button>
          </form>

          {rules.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1.5 text-xs break-words text-[var(--artman-ink)]"
                >
                  <span className="break-words">
                    {r.label ? `${r.label}: ` : ""}حداقل{" "}
                    {r.minSuccessfulOrders.toLocaleString("fa-IR")} خرید موفق ←{" "}
                    {r.creditLimit.toLocaleString("fa-IR")} تومان
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(r.id)}
                    className="shrink-0 text-[var(--artman-status-danger-fg)] hover:opacity-80"
                    aria-label="حذف قاعده اعتبار"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Auto Loyalty Discount Rules — dedicated component & separate form */}
        <AdminLoyaltyRules />

        {loading ? (
          <LoadingSkeleton type="card" count={4} />
        ) : users.length === 0 ? (
          <EmptyState
            title="کاربری یافت نشد"
            description={
              search || migrationFilter !== "ALL"
                ? "با این فیلتر یا عبارت کاربری پیدا نشد."
                : "هنوز کاربری ثبت نشده است."
            }
            icon={<UserGroupIcon className="h-8 w-8" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {users.map((u) => {
              const fullName =
                [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                "بدون نام";
              const draft = drafts[u.id] ?? {
                creditLimit: String(u.creditLimit ?? 0),
                reason: "",
              };
              const available = Math.max(
                0,
                (u.creditLimit || 0) - (u.creditUsed || 0),
              );
              const coupons = u.loyaltyCoupons ?? [];
              const migrationBadge = getMigrationBadge(u.migrationStatus);
              const verifiedPhone =
                u.authPhone && u.phoneVerifiedAt ? u.authPhone : null;
              const verifiedEmail =
                u.authEmail && u.emailVerifiedAt ? u.authEmail : null;
              const showUnverifiedProfilePhone = Boolean(
                u.phone && u.phone !== verifiedPhone,
              );

              return (
                <article
                  key={u.id}
                  className="min-w-0 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5"
                >
                  {/* Top identity row */}
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          dir="ltr"
                          className="rounded-md border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--artman-gold-ink)]"
                        >
                          #{u.id}
                        </span>
                        <h3 className="truncate font-bold text-[var(--artman-ink)]">
                          {fullName}
                        </h3>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            u.role === "ADMIN"
                              ? "border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]"
                              : "border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]"
                          }`}
                        >
                          {u.role === "ADMIN" ? "مدیر" : "مشتری"}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${migrationBadge.className}`}
                        >
                          {migrationBadge.label}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--artman-ink-muted)]">
                        {u.username && (
                          <span
                            className="flex items-center gap-1 break-all"
                            dir="ltr"
                          >
                            <AtSymbolIcon className="h-3.5 w-3.5 shrink-0" />
                            {u.username}
                          </span>
                        )}
                        {u.telegramId && (
                          <span
                            className="text-[10px] text-[var(--artman-ink-muted)] break-all"
                          >
                            شناسه قدیمی: {u.telegramId}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                          ثبت:{" "}
                          {new Date(u.createdAt).toLocaleDateString("fa-IR")}
                        </span>
                        {u.lastLoginAt && (
                          <span className="text-[10px]">
                            آخرین ورود:{" "}
                            {new Date(u.lastLoginAt).toLocaleDateString(
                              "fa-IR",
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Verified login contacts vs unverified profile phone */}
                  <div className="mb-3 space-y-1.5 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
                    <div className="text-[11px] font-bold text-[var(--artman-ink)]">
                      راه‌های تماس و ورود (کد یک‌بارمصرف)
                    </div>

                    {verifiedPhone || verifiedEmail ? (
                      <div className="flex flex-col gap-1.5">
                        {verifiedPhone && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--artman-ink)] break-all"
                            >
                              <PhoneIcon className="h-3.5 w-3.5 shrink-0 text-[var(--artman-status-delivered-fg)]" />
                              {verifiedPhone}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-status-delivered-fg)]">
                              <CheckBadgeIcon className="h-3.5 w-3.5 shrink-0" />
                              موبایل تأییدشده
                            </span>
                          </div>
                        )}
                        {verifiedEmail && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--artman-ink)] break-all"
                            >
                              <EnvelopeIcon className="h-3.5 w-3.5 shrink-0 text-[var(--artman-status-delivered-fg)]" />
                              {verifiedEmail}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-status-delivered-fg)]">
                              <CheckBadgeIcon className="h-3.5 w-3.5 shrink-0" />
                              ایمیل تأییدشده
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 rounded-lg border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--artman-status-warning-fg)]">
                        <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
                        <span>فاقد راه تماس تأییدشده</span>
                      </div>
                    )}

                    {showUnverifiedProfilePhone && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-1.5 text-[11px] text-[var(--artman-ink-muted)]">
                        <span
                          dir="ltr"
                          className="inline-flex items-center gap-1 font-mono"
                        >
                          <PhoneIcon className="h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]" />
                          {u.phone}
                        </span>
                        <span className="rounded-md bg-[var(--artman-sand)] px-2 py-0.5 text-[10px] font-medium text-[var(--artman-ink-muted)]">
                          تلفن پروفایل (تأییدنشده)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Commercial Credit Verification (distinct from OTP contact verification) */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold text-[var(--artman-ink)]">
                        تأیید تجاری خرید اعتباری
                      </span>
                      <span
                        className={`mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          u.isVerified
                            ? "border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                            : "border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] text-[var(--artman-status-warning-fg)]"
                        }`}
                      >
                        {u.isVerified ? (
                          <>
                            <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>دارای تأیید تجاری خرید اعتباری</span>
                          </>
                        ) : (
                          <>
                            <ShieldExclamationIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>فاقد تأیید تجاری خرید اعتباری</span>
                          </>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyUserId === u.id}
                      onClick={() => handleToggleVerify(u)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold transition disabled:opacity-50 ${
                        u.isVerified
                          ? "border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand)]"
                          : "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:brightness-95"
                      }`}
                    >
                      <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                      <span>
                        {u.isVerified
                          ? "لغو تأیید تجاری"
                          : "تأیید تجاری خرید اعتباری"}
                      </span>
                    </button>
                  </div>

                  {/* Key metrics: successful orders, loyalty points, credit limit, available credit */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs sm:grid-cols-4">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        تعداد سفارش موفق
                      </span>
                      <strong className="mt-0.5 block text-[var(--artman-ink)]">
                        <ShoppingBagIcon className="ml-1 inline h-3.5 w-3.5" />
                        {u.successfulOrdersCount.toLocaleString("fa-IR")} سفارش
                      </strong>
                      {typeof u._count?.orders === "number" && (
                        <span className="block text-[10px] text-[var(--artman-ink-muted)]">
                          کل سفارش‌ها:{" "}
                          {u._count.orders.toLocaleString("fa-IR")}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        امتیاز وفاداری
                      </span>
                      <strong className="mt-0.5 block break-words text-[var(--artman-gold-ink)]">
                        {(u.loyaltyPoints ?? 0).toLocaleString("fa-IR")} امتیاز
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        سقف اعتبار
                      </span>
                      <strong className="mt-0.5 block break-words text-[var(--artman-ink)]">
                        {u.creditLimit.toLocaleString("fa-IR")} تومان
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        ماندهٔ اعتبار قابل مصرف
                      </span>
                      <strong className="mt-0.5 block break-words text-[var(--artman-status-delivered-fg)]">
                        {available.toLocaleString("fa-IR")} تومان
                      </strong>
                      {u.creditUsed > 0 && (
                        <span className="block text-[10px] text-[var(--artman-ink-muted)]">
                          رزروشده/مصرف‌شده:{" "}
                          {u.creditUsed.toLocaleString("fa-IR")} ت
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Manual Credit Limit adjustment */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="number"
                      min="0"
                      aria-label={`سقف اعتبار جدید برای ${fullName}`}
                      value={draft.creditLimit}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [u.id]: { ...draft, creditLimit: e.target.value },
                        }))
                      }
                      placeholder="سقف جدید (تومان)"
                      className="min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
                    />
                    <input
                      type="text"
                      aria-label={`دلیل تغییر سقف اعتبار برای ${fullName}`}
                      value={draft.reason}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [u.id]: { ...draft, reason: e.target.value },
                        }))
                      }
                      placeholder="دلیل تغییر دستی (الزامی)"
                      className="min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
                    />
                    <button
                      type="button"
                      disabled={busyUserId === u.id}
                      onClick={() => handleSaveCreditLimit(u)}
                      className="rounded-xl min-h-[40px] bg-[var(--artman-btn-bg)] px-3 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] disabled:opacity-50"
                    >
                      ثبت سقف اعتبار
                    </button>
                  </div>

                  {/* Issued & Used Loyalty Coupons */}
                  <div className="mt-3 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]">
                        <TagIcon className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]" />
                        <span>کدهای صادرشده و مصرف‌شده</span>
                      </h4>
                      <span className="text-[11px] text-[var(--artman-ink-muted)]">
                        {coupons.length.toLocaleString("fa-IR")} کد
                      </span>
                    </div>

                    {coupons.length === 0 ? (
                      <p className="text-[11px] text-[var(--artman-ink-muted)]">
                        هنوز کد تخفیفی برای این مشتری صادر نشده است.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {coupons.map((c) => (
                          <li
                            key={c.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--artman-border)] bg-[var(--artman-card)] px-2.5 py-2 text-[11px]"
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <code
                                dir="ltr"
                                className="rounded border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--artman-gold-ink)]"
                              >
                                {c.code}
                              </code>
                              <span className="rounded border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-1.5 py-0.5 font-bold text-[var(--artman-gold-ink)]">
                                {c.rewardType === "FIXED_COUPON"
                                  ? `${(c.discountAmount ?? 0).toLocaleString("fa-IR")} تومان`
                                  : `${(c.percent ?? 0).toLocaleString("fa-IR")}٪`}
                              </span>
                              <span className="text-[var(--artman-ink-muted)]">
                                {c.source === "POINTS_AUTO"
                                  ? `پس از ${(c.minPoints ?? 0).toLocaleString("fa-IR")} امتیاز`
                                  : c.minOrders != null
                                    ? `پس از ${c.minOrders.toLocaleString("fa-IR")} سفارش`
                                    : "صدور دستی"}
                              </span>
                              <span className="rounded border border-[var(--artman-border)] px-1.5 py-0.5 text-[10px] text-[var(--artman-ink-muted)]">
                                {c.source === "POINTS_AUTO"
                                  ? "جایزهٔ امتیازی"
                                  : c.source === "AUTO"
                                    ? "خودکار"
                                    : "دستی"}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {c.isUsed ? (
                                <span className="inline-flex flex-wrap items-center gap-1 rounded bg-[var(--artman-sand)] px-2 py-0.5 font-medium text-[var(--artman-ink-muted)]">
                                  <span>مصرف‌شده</span>
                                  {c.usedOrder?.trackingCode ? (
                                    <span dir="ltr" className="font-mono">
                                      ({c.usedOrder.trackingCode})
                                    </span>
                                  ) : c.usedOrder ? (
                                    <span>
                                      (سفارش #
                                      {c.usedOrder.id.toLocaleString("fa-IR")})
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="rounded border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-2 py-0.5 font-bold text-[var(--artman-status-delivered-fg)]">
                                  قابل استفاده
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Manual coupon issuance form */}
                  <LoyaltyCouponForm
                    userId={u.id}
                    successfulOrders={u.successfulOrdersCount}
                    onIssued={() => fetchAll(search, migrationFilter, true)}
                  />

                  {u.loyaltyPointLedger && u.loyaltyPointLedger.length > 0 && (
                    <div className="mt-2.5 border-t border-[var(--artman-border)] pt-2.5 text-[11px] text-[var(--artman-ink-muted)] break-words">
                      آخرین گردش امتیاز: {u.loyaltyPointLedger[0].reason} (
                      {u.loyaltyPointLedger[0].points >= 0 ? "+" : ""}
                      {u.loyaltyPointLedger[0].points.toLocaleString("fa-IR")}{" "}
                      امتیاز)
                    </div>
                  )}

                  {u.creditLedger && u.creditLedger.length > 0 && (
                    <div className="mt-3 border-t border-[var(--artman-border)] pt-2.5 text-[11px] text-[var(--artman-ink-muted)] break-words">
                      آخرین گردش: {u.creditLedger[0].reason} (
                      {u.creditLedger[0].amount >= 0 ? "+" : ""}
                      {u.creditLedger[0].amount.toLocaleString("fa-IR")} ت)
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
