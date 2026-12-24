"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import EmptyState from "@/components/Common/EmptyState";
import {
  CHECK_STATUS_LABEL,
  CheckStatus,
  CheckSubmissionInfo,
  OrderStatus,
  PaymentStatus,
} from "@/types/order";
import {
  ArrowRightIcon,
  DocumentCheckIcon,
  FunnelIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

interface AdminCheckRow extends CheckSubmissionInfo {
  order: {
    id: number;
    trackingCode?: string | null;
    total: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    customerName: string;
    customerPhone: string;
    createdAt: string;
  };
  user: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    username?: string | null;
    isVerified: boolean;
  };
}

const filterOptions: { label: string; value: CheckStatus | "ALL" }[] = [
  { label: "همه چک‌ها", value: "ALL" },
  { label: "در انتظار بررسی", value: "PENDING" },
  { label: "تأییدشده", value: "APPROVED" },
  { label: "ردشده", value: "REJECTED" },
];

export default function AdminChecksPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [checks, setChecks] = useState<AdminCheckRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<CheckStatus | "ALL">(
    "PENDING",
  );
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const fetchChecks = useCallback(async () => {
    try {
      setLoading(true);
      const url =
        statusFilter === "ALL"
          ? "/api/admin/checks"
          : `/api/admin/checks?status=${statusFilter}`;
      const res = await fetch(url, { credentials: "include" });
      const data = await res.json();
      const list = data?.checks ?? data?.data?.checks ?? [];
      setChecks(Array.isArray(list) ? list : []);
    } catch {
      toast.error("خطا در بارگذاری صف چک‌ها");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (isAdmin) fetchChecks();
  }, [isAdmin, fetchChecks]);

  const handleReview = async (
    checkId: number,
    action: "APPROVE" | "REJECT",
  ) => {
    const reason = (reasons[checkId] || "").trim();
    if (action === "REJECT" && !reason) {
      toast.error("ثبت دلیل رد چک الزامی است");
      return;
    }

    try {
      setBusyId(checkId);
      const res = await fetch("/api/admin/checks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          checkId,
          action,
          ...(reason ? { reason } : {}),
        }),
      });
      const data = await res.json();
      const updated = data?.check ?? data?.data?.check;
      if (!res.ok || !data?.success || !updated) {
        toast.error(data?.error || "خطا در ثبت بررسی");
        return;
      }

      if (data.idempotent || data.data?.idempotent) {
        toast("این چک پیش‌تر در همین وضعیت ثبت شده است");
      } else {
        toast.success(
          action === "APPROVE"
            ? "مدرک چک تأیید شد (سفارش در حال پردازش)"
            : "چک با دلیل ثبت‌شده رد شد",
        );
      }

      setChecks((prev) => prev.map((c) => (c.id === checkId ? updated : c)));
    } catch {
      toast.error("خطای ارتباط با سرور");
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-12">
        <LoadingSkeleton type="card" count={3} />
      </div>
    );
  }

  if (!isAdmin) return <AccessDenied />;

  return (
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-[var(--artman-soft)] py-6 text-[var(--artman-ink)] sm:py-8">
      <div className="container mx-auto max-w-5xl px-4">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-soft)]"
              aria-label="بازگشت به داشبورد"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
                <DocumentCheckIcon className="h-6 w-6 shrink-0 text-[var(--artman-gold-ink)] sm:h-7 sm:w-7" />
                صف بررسی چک‌ها
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)]">
                بررسی مدارک چک و ثبت دلیل رد؛ تأیید مدرک به معنی وصول قطعی چک نیست.
              </p>
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <div className="ml-2 flex items-center gap-1 text-xs text-[var(--artman-ink-muted)]">
            <FunnelIcon className="h-4 w-4" />
            <span>وضعیت:</span>
          </div>
          {filterOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`min-h-[40px] cursor-pointer rounded-[12px] px-3.5 py-2 text-xs font-semibold transition-colors ${
                statusFilter === opt.value
                  ? "bg-[var(--artman-btn-bg)] font-bold text-[var(--artman-btn-fg)]"
                  : "border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:border-[var(--artman-gold-border)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSkeleton type="card" count={3} />
        ) : checks.length === 0 ? (
          <EmptyState
            title="چکی در این صف نیست"
            description="در فیلتر انتخاب‌شده مدرک چکی ثبت نشده است."
            icon={<DocumentCheckIcon className="h-8 w-8" />}
          />
        ) : (
          <div className="space-y-4">
            {checks.map((check) => (
              <div
                key={check.id}
                className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="artman-tabular font-bold text-[var(--artman-ink)]">
                      سفارش #{check.order.id.toLocaleString("fa-IR")}
                    </span>
                    {check.order.trackingCode && (
                      <span
                        dir="ltr"
                        className="artman-ltr rounded-[8px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2 py-0.5 font-mono text-xs text-[var(--artman-ink-muted)]"
                      >
                        {check.order.trackingCode}
                      </span>
                    )}
                    <span className="text-xs text-[var(--artman-ink-muted)]">
                      مشتری: {check.order.customerName}
                    </span>
                  </div>
                  <span
                    className="rounded-full border px-3 py-1 text-xs font-bold"
                    style={
                      check.status === "APPROVED"
                        ? {
                            backgroundColor:
                              "var(--artman-status-delivered-bg)",
                            color: "var(--artman-status-delivered-fg)",
                            borderColor:
                              "var(--artman-status-delivered-border)",
                          }
                        : check.status === "REJECTED"
                          ? {
                              backgroundColor: "var(--artman-status-danger-bg)",
                              color: "var(--artman-status-danger-fg)",
                              borderColor:
                                "var(--artman-status-danger-border)",
                            }
                          : {
                              backgroundColor:
                                "var(--artman-status-warning-bg)",
                              color: "var(--artman-status-warning-fg)",
                              borderColor:
                                "var(--artman-status-warning-border)",
                            }
                    }
                  >
                    {CHECK_STATUS_LABEL[check.status]}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-[var(--artman-ink-muted)] sm:grid-cols-4">
                  <div>
                    <span className="block text-[var(--artman-ink-muted)]">شماره/شناسه چک</span>
                    <strong className="artman-tabular font-mono text-sm text-[var(--artman-ink)]">
                      {check.checkNumber}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[var(--artman-ink-muted)]">مبلغ چک</span>
                    <strong className="artman-tabular text-sm text-[var(--artman-gold-ink)]">
                      {check.amount.toLocaleString("fa-IR")} تومان
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[var(--artman-ink-muted)]">سررسید</span>
                    <strong className="artman-tabular text-[var(--artman-ink)]">
                      {new Date(check.dueDate).toLocaleDateString("fa-IR")}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[var(--artman-ink-muted)]">بانک</span>
                    <strong className="text-[var(--artman-ink)]">
                      {check.bankName || "ثبت نشده"}
                    </strong>
                  </div>
                </div>

                {check.rejectionReason && (
                  <p className="mt-3 rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-2.5 text-xs text-[var(--artman-status-danger-fg)]">
                    دلیل رد فعلی: {check.rejectionReason}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="دلیل رد یا یادداشت بررسی (برای رد الزامی)"
                    value={reasons[check.id] ?? ""}
                    onChange={(e) =>
                      setReasons((p) => ({ ...p, [check.id]: e.target.value }))
                    }
                    disabled={busyId === check.id}
                    className="min-h-[42px] min-w-[200px] flex-1 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-3 py-2 text-xs text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
                  />
                  <button
                    type="button"
                    disabled={busyId === check.id}
                    onClick={() => handleReview(check.id, "APPROVE")}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-[12px] bg-[var(--artman-btn-bg)] px-3.5 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] disabled:opacity-50"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    تأیید مدرک چک
                  </button>
                  <button
                    type="button"
                    disabled={busyId === check.id}
                    onClick={() => handleReview(check.id, "REJECT")}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <XCircleIcon className="h-4 w-4" />
                    رد چک
                  </button>
                </div>

                {check.reviews && check.reviews.length > 0 && (
                  <div className="mt-3 border-t border-[var(--artman-border)] pt-3 text-xs">
                    <p className="mb-1.5 font-semibold text-[var(--artman-ink)]">
                      سابقه بررسی‌ها:
                    </p>
                    <ul className="space-y-1 text-[var(--artman-ink-muted)]">
                      {check.reviews.map((rev) => (
                        <li key={rev.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {CHECK_STATUS_LABEL[rev.status]} • {rev.actor}
                            {rev.reason ? ` — ${rev.reason}` : ""}
                          </span>
                          <span className="artman-tabular">
                            {new Date(rev.createdAt).toLocaleString("fa-IR")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
