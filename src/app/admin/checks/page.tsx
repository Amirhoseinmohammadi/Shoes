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
  { label: "تأیید شده", value: "APPROVED" },
  { label: "رد شده", value: "REJECTED" },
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
    <div dir="rtl" className="min-h-screen bg-gray-50/50 py-8 dark:bg-[#101113]">
      <div className="container mx-auto max-w-5xl px-4">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm dark:bg-[#1c1e21] dark:text-gray-200"
              aria-label="بازگشت به داشبورد"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
                <DocumentCheckIcon className="h-7 w-7 text-lime-500" />
                صف بررسی چک‌ها
              </h1>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-[#afb1b8]">
                بررسی مدارک چک و ثبت دلیل رد؛ تأیید مدرک به معنی وصول قطعی چک نیست.
              </p>
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <div className="ml-2 flex items-center gap-1 text-xs text-gray-500">
            <FunnelIcon className="h-4 w-4" />
            <span>وضعیت:</span>
          </div>
          {filterOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                statusFilter === opt.value
                  ? "bg-lime-300 font-bold text-black"
                  : "border border-gray-200 bg-white text-gray-700 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-300"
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
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-bold text-gray-900 dark:text-white">
                      سفارش #{check.order.id.toLocaleString("fa-IR")}
                    </span>
                    {check.order.trackingCode && (
                      <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs dark:bg-[#141518] dark:text-[#afb1b8]">
                        {check.order.trackingCode}
                      </span>
                    )}
                    <span className="text-xs text-gray-500 dark:text-[#afb1b8]">
                      مشتری: {check.order.customerName}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      check.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-lime-300/15 dark:text-[#c4fa62]"
                        : check.status === "REJECTED"
                          ? "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {CHECK_STATUS_LABEL[check.status]}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-gray-700 sm:grid-cols-4 dark:text-[#afb1b8]">
                  <div>
                    <span className="block text-gray-400">شماره/شناسه چک</span>
                    <strong className="font-mono text-sm text-gray-900 dark:text-white">
                      {check.checkNumber}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-gray-400">مبلغ چک</span>
                    <strong className="text-sm text-gray-900 dark:text-[#c4fa62]">
                      {check.amount.toLocaleString("fa-IR")} تومان
                    </strong>
                  </div>
                  <div>
                    <span className="block text-gray-400">سررسید</span>
                    <strong className="text-gray-900 dark:text-white">
                      {new Date(check.dueDate).toLocaleDateString("fa-IR")}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-gray-400">بانک</span>
                    <strong className="text-gray-900 dark:text-white">
                      {check.bankName || "ثبت نشده"}
                    </strong>
                  </div>
                </div>

                {check.rejectionReason && (
                  <p className="mt-3 rounded-xl bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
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
                    className="min-w-[200px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busyId === check.id}
                    onClick={() => handleReview(check.id, "APPROVE")}
                    className="inline-flex items-center gap-1 rounded-xl bg-lime-300 px-3.5 py-2 text-xs font-bold text-black disabled:opacity-50"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    تأیید مدرک چک
                  </button>
                  <button
                    type="button"
                    disabled={busyId === check.id}
                    onClick={() => handleReview(check.id, "REJECT")}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <XCircleIcon className="h-4 w-4" />
                    رد چک
                  </button>
                </div>

                {check.reviews && check.reviews.length > 0 && (
                  <div className="mt-3 border-t border-gray-100 pt-3 text-xs dark:border-[#34363a]">
                    <p className="mb-1.5 font-semibold text-gray-600 dark:text-gray-300">
                      سابقه بررسی‌ها:
                    </p>
                    <ul className="space-y-1 text-gray-500 dark:text-[#afb1b8]">
                      {check.reviews.map((rev) => (
                        <li key={rev.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {CHECK_STATUS_LABEL[rev.status]} • {rev.actor}
                            {rev.reason ? ` — ${rev.reason}` : ""}
                          </span>
                          <span>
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
