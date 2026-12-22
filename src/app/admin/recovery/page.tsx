"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import EmptyState from "@/components/Common/EmptyState";
import {
  ArrowRightIcon,
  KeyIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  PhoneIcon,
  EnvelopeIcon,
  UserIcon,
  CheckBadgeIcon,
  ClockIcon,
  ShieldExclamationIcon,
  LinkIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

type RecoveryStatus = "PENDING" | "APPROVED" | "RESOLVED" | "REJECTED";
type StatusFilter = "ALL" | RecoveryStatus;

interface RecoveryUserSummary {
  id: number;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  authPhone?: string | null;
  authEmail?: string | null;
  telegramId?: string | null;
  creditLimit?: number;
  creditUsed?: number;
  isVerified?: boolean;
  _count?: { orders: number };
}

interface RecoveryRequestItem {
  id: number;
  requesterUserId: number | null;
  targetUserId: number | null;
  channel: "PHONE" | "EMAIL";
  identifier: string;
  identifierVerifiedAt: string | null;
  claimedName: string | null;
  claimedTelegram: string | null;
  lastOrderRef: string | null;
  note: string | null;
  status: RecoveryStatus;
  conflictType: string | null;
  resolutionNote: string | null;
  reviewedByLabel: string | null;
  reviewedAt: string | null;
  createdAt: string;
  requesterUser: RecoveryUserSummary | null;
  targetUser: RecoveryUserSummary | null;
  conflictOwner: RecoveryUserSummary | null;
}

interface ReviewDraft {
  targetUserId: string;
  resolutionNote: string;
  confirmRelease: boolean;
}

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "همه" },
  { value: "PENDING", label: "در انتظار" },
  { value: "APPROVED", label: "تأییدشده" },
  { value: "RESOLVED", label: "رفع تعارض" },
  { value: "REJECTED", label: "رد شده" },
];

function getStatusBadge(status: RecoveryStatus) {
  switch (status) {
    case "PENDING":
      return {
        label: "در انتظار",
        className:
          "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
      };
    case "APPROVED":
      return {
        label: "تأییدشده",
        className:
          "bg-emerald-100 text-emerald-800 dark:bg-[#c4fa62]/15 dark:text-[#c4fa62]",
      };
    case "RESOLVED":
      return {
        label: "رفع تعارض",
        className:
          "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300",
      };
    case "REJECTED":
      return {
        label: "رد شده",
        className:
          "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
      };
  }
}

function formatUserName(u: RecoveryUserSummary) {
  return [u.firstName, u.lastName].filter(Boolean).join(" ") || "بدون نام";
}

function getConflictTypeLabel(conflictType: string | null) {
  if (conflictType === "IDENTIFIER_CONFLICT") return "تعارض شناسه";
  return "بازیابی دسترسی قدیمی";
}

export default function AdminRecoveryPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [requests, setRequests] = useState<RecoveryRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, ReviewDraft>>({});

  const fetchRequests = useCallback(
    async (status: StatusFilter, silent = false) => {
      try {
        if (!silent) setLoading(true);
        const url =
          status === "ALL"
            ? "/api/admin/recovery"
            : `/api/admin/recovery?status=${encodeURIComponent(status)}`;
        const res = await fetch(url, { credentials: "include" });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          toast.error(data?.error || "خطا در دریافت درخواست‌های بازیابی");
          return;
        }
        const list: RecoveryRequestItem[] =
          data?.requests ?? data?.data?.requests ?? [];
        setRequests(Array.isArray(list) ? list : []);
        setDrafts((prev) => {
          const next: Record<number, ReviewDraft> = {};
          for (const item of list) {
            next[item.id] = prev[item.id] ?? {
              targetUserId: item.targetUserId ? String(item.targetUserId) : "",
              resolutionNote: "",
              confirmRelease: false,
            };
          }
          return next;
        });
      } catch {
        toast.error("خطا در ارتباط با سرور");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (isAdmin) fetchRequests(statusFilter);
  }, [isAdmin, statusFilter, fetchRequests]);

  const updateDraft = (id: number, patch: Partial<ReviewDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        targetUserId: prev[id]?.targetUserId ?? "",
        resolutionNote: prev[id]?.resolutionNote ?? "",
        confirmRelease: prev[id]?.confirmRelease ?? false,
        ...patch,
      },
    }));
  };

  const handleAction = async (
    item: RecoveryRequestItem,
    action: "APPROVE_LINK" | "RESOLVE_CONFLICT" | "REJECT",
  ) => {
    const draft = drafts[item.id] ?? {
      targetUserId: "",
      resolutionNote: "",
      confirmRelease: false,
    };
    const resolutionNote = draft.resolutionNote.trim();
    const parsedTargetId = Number(draft.targetUserId);

    if (!resolutionNote) {
      toast.error("ثبت دلیل/یادداشت رسیدگی الزامی است");
      return;
    }

    if (
      (action === "APPROVE_LINK" || action === "RESOLVE_CONFLICT") &&
      (!Number.isInteger(parsedTargetId) || parsedTargetId <= 0)
    ) {
      toast.error("لطفاً شناسه عددی معتبر حساب مقصد را وارد کنید");
      return;
    }

    if (action === "RESOLVE_CONFLICT") {
      if (!item.conflictOwner) {
        toast.error("حساب متعارضی برای این درخواست ثبت نشده است");
        return;
      }
      if (!draft.confirmRelease) {
        toast.error(
          `تأیید جداسازی شناسه از حساب #${item.conflictOwner.id} الزامی است`,
        );
        return;
      }
    }

    try {
      setBusyId(item.id);
      const res = await fetch("/api/admin/recovery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          requestId: item.id,
          action,
          ...(action !== "REJECT" ? { targetUserId: parsedTargetId } : {}),
          ...(action === "RESOLVE_CONFLICT" && item.conflictOwner
            ? { releaseFromUserId: item.conflictOwner.id }
            : {}),
          resolutionNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در رسیدگی به درخواست");
        return;
      }
      toast.success(
        action === "APPROVE_LINK"
          ? "شناسه با موفقیت به حساب مقصد متصل شد"
          : action === "RESOLVE_CONFLICT"
            ? "تعارض رفع شد و نشست حساب قبلی باطل گردید"
            : "درخواست بازیابی رد شد",
      );
      await fetchRequests(statusFilter, true);
    } catch {
      toast.error("خطا در ارسال درخواست");
    } finally {
      setBusyId(null);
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
      className="min-h-screen overflow-x-hidden bg-gray-50/50 py-8 dark:bg-[#101113]"
    >
      <div className="container mx-auto max-w-5xl px-4">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              aria-label="بازگشت به داشبورد"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm dark:bg-[#1c1e21] dark:text-gray-200"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-gray-900 break-words sm:text-2xl dark:text-white">
                <KeyIcon className="h-7 w-7 shrink-0 text-amber-500 dark:text-[#c4fa62]" />
                <span>
                  بازیابی و تعارض حساب‌ها (
                  {requests.length.toLocaleString("fa-IR")})
                </span>
              </h1>
              <p className="mt-0.5 text-xs text-gray-500 break-words dark:text-[#afb1b8]">
                بررسی دستی درخواست‌های اتصال حساب‌های قدیمی و رفع تعارض موبایل یا
                ایمیل
              </p>
            </div>
          </div>

          <Link
            href="/admin/users"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-800 transition hover:bg-gray-50 sm:w-auto dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-100 dark:hover:bg-[#23262a]"
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span>بازگشت به فهرست مشتریان</span>
          </Link>
        </div>

        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label="فیلتر وضعیت درخواست‌های بازیابی"
          className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[#c4fa62] text-black"
                    : "border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 dark:border-[#34363a] dark:bg-[#101113] dark:text-gray-200 dark:hover:bg-[#181a1d]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* List */}
        {loading ? (
          <LoadingSkeleton type="card" count={3} />
        ) : requests.length === 0 ? (
          <EmptyState
            title="درخواستی یافت نشد"
            description={
              statusFilter === "ALL"
                ? "در حال حاضر هیچ درخواست بازیابی یا تعارض حسابی ثبت نشده است."
                : "در این وضعیت درخواستی وجود ندارد."
            }
            icon={<KeyIcon className="h-8 w-8" />}
          />
        ) : (
          <div className="space-y-4">
            {requests.map((item) => {
              const statusBadge = getStatusBadge(item.status);
              const isConflict = item.conflictType === "IDENTIFIER_CONFLICT";
              const draft = drafts[item.id] ?? {
                targetUserId: "",
                resolutionNote: "",
                confirmRelease: false,
              };
              const parsedTargetId = Number(draft.targetUserId);
              const hasValidTarget =
                Number.isInteger(parsedTargetId) && parsedTargetId > 0;
              const approveBlockedByConflict = Boolean(
                item.conflictOwner &&
                  (!hasValidTarget || parsedTargetId !== item.conflictOwner.id),
              );
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-[#34363a] dark:bg-[#1c1e21]"
                >
                  {/* Top row */}
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="rounded-md bg-gray-100 px-2 py-0.5 font-mono text-xs font-bold text-gray-900 dark:bg-[#101113] dark:text-[#c4fa62]"
                      >
                        #{item.id}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                          isConflict
                            ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
                            : "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200"
                        }`}
                      >
                        <ShieldExclamationIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{getConflictTypeLabel(item.conflictType)}</span>
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-[#afb1b8]">
                      <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                      {new Date(item.createdAt).toLocaleString("fa-IR")}
                    </span>
                  </div>

                  {/* Identifier & OTP verification status */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-[#34363a] dark:bg-[#101113]">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-gray-500 dark:text-[#afb1b8]">
                        {item.channel === "PHONE"
                          ? "شماره موبایل مورد ادعا"
                          : "ایمیل مورد ادعا"}
                      </span>
                      <div
                        dir="ltr"
                        className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-bold text-gray-900 break-all dark:text-white"
                      >
                        {item.channel === "PHONE" ? (
                          <PhoneIcon className="h-4 w-4 shrink-0 text-lime-500 dark:text-[#c4fa62]" />
                        ) : (
                          <EnvelopeIcon className="h-4 w-4 shrink-0 text-lime-500 dark:text-[#c4fa62]" />
                        )}
                        <span>{item.identifier}</span>
                      </div>
                    </div>

                    {item.identifierVerifiedAt ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckBadgeIcon className="h-4 w-4 shrink-0" />
                        <span>
                          تأییدشده با OTP (
                          {new Date(
                            item.identifierVerifiedAt,
                          ).toLocaleDateString("fa-IR")}
                          )
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                        <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
                        <span>مالکیت شناسه هنوز تأیید نشده</span>
                      </span>
                    )}
                  </div>

                  {/* Claimed details grid */}
                  <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-gray-100 bg-gray-50/60 p-3 text-xs sm:grid-cols-3 dark:border-[#34363a] dark:bg-[#101113]/70">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-gray-500 dark:text-[#afb1b8]">
                        نام اعلام‌شده
                      </span>
                      <strong className="mt-0.5 block break-words text-gray-900 dark:text-white">
                        {item.claimedName || "—"}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-gray-500 dark:text-[#afb1b8]">
                        آیدی / نام کاربری تلگرام
                      </span>
                      <strong
                        dir="ltr"
                        className="mt-0.5 block font-mono break-all text-gray-900 dark:text-white"
                      >
                        {item.claimedTelegram || "—"}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-gray-500 dark:text-[#afb1b8]">
                        کد/شماره آخرین سفارش
                      </span>
                      <strong
                        dir="ltr"
                        className="mt-0.5 block font-mono break-all text-gray-900 dark:text-white"
                      >
                        {item.lastOrderRef || "—"}
                      </strong>
                    </div>
                    {item.note && (
                      <div className="border-t border-gray-200 pt-2 sm:col-span-3 dark:border-[#34363a]">
                        <span className="block text-[11px] text-gray-500 dark:text-[#afb1b8]">
                          توضیحات درخواست‌کننده
                        </span>
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-gray-800 dark:text-gray-200">
                          {item.note}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Requester & Target user cards */}
                  <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 text-xs dark:border-[#34363a] dark:bg-[#101113]">
                      <div className="mb-1 text-[11px] font-bold text-gray-500 dark:text-[#afb1b8]">
                        ثبت‌کننده درخواست
                      </div>
                      {item.requesterUser ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-bold dark:bg-[#1c1e21] dark:text-[#c4fa62]"
                            >
                              #{item.requesterUser.id}
                            </span>
                            <strong className="break-words text-gray-900 dark:text-white">
                              {formatUserName(item.requesterUser)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-gray-600 dark:text-[#afb1b8]">
                            تعداد سفارش:{" "}
                            {(
                              item.requesterUser._count?.orders ?? 0
                            ).toLocaleString("fa-IR")}
                          </div>
                          <div
                            dir="ltr"
                            className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-gray-500 break-all dark:text-[#afb1b8]"
                          >
                            {item.requesterUser.authPhone && (
                              <span>{item.requesterUser.authPhone}</span>
                            )}
                            {item.requesterUser.authEmail && (
                              <span>{item.requesterUser.authEmail}</span>
                            )}
                            {item.requesterUser.username && (
                              <span>@{item.requesterUser.username}</span>
                            )}
                            {item.requesterUser.telegramId && (
                              <span>TG:{item.requesterUser.telegramId}</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-500 dark:text-[#afb1b8]">
                          ثبت‌شده بدون نشست فعال (مهمان)
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 text-xs dark:border-[#34363a] dark:bg-[#101113]">
                      <div className="mb-1 text-[11px] font-bold text-gray-500 dark:text-[#afb1b8]">
                        حساب مقصد (متصل‌شده)
                      </div>
                      {item.targetUser ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:bg-[#c4fa62]/15 dark:text-[#c4fa62]"
                            >
                              #{item.targetUser.id}
                            </span>
                            <strong className="break-words text-gray-900 dark:text-white">
                              {formatUserName(item.targetUser)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-gray-600 dark:text-[#afb1b8]">
                            تعداد سفارش:{" "}
                            {(
                              item.targetUser._count?.orders ?? 0
                            ).toLocaleString("fa-IR")}
                          </div>
                          <div
                            dir="ltr"
                            className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-gray-500 break-all dark:text-[#afb1b8]"
                          >
                            {item.targetUser.authPhone && (
                              <span>{item.targetUser.authPhone}</span>
                            )}
                            {item.targetUser.authEmail && (
                              <span>{item.targetUser.authEmail}</span>
                            )}
                            {item.targetUser.username && (
                              <span>@{item.targetUser.username}</span>
                            )}
                            {item.targetUser.telegramId && (
                              <span>TG:{item.targetUser.telegramId}</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-500 dark:text-[#afb1b8]">
                          هنوز حساب مقصدی تعیین نشده است
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Conflict Owner Warning Box */}
                  {item.conflictOwner && (
                    <div className="mb-3 rounded-xl border border-amber-400/70 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                      <div className="mb-1.5 flex items-center gap-1.5 font-bold">
                        <ExclamationTriangleIcon className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                        <span>
                          هشدار تعارض: این شناسه هم‌اکنون به حساب دیگری متصل است
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono font-bold text-amber-950 dark:bg-amber-500/25 dark:text-amber-100"
                        >
                          #{item.conflictOwner.id}
                        </span>
                        <strong className="break-words">
                          {formatUserName(item.conflictOwner)}
                        </strong>
                        <span className="text-[11px]">
                          · سفارش‌ها:{" "}
                          {(
                            item.conflictOwner._count?.orders ?? 0
                          ).toLocaleString("fa-IR")}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] break-all opacity-90"
                      >
                        {item.conflictOwner.telegramId && (
                          <span>TG:{item.conflictOwner.telegramId}</span>
                        )}
                        {item.conflictOwner.username && (
                          <span>@{item.conflictOwner.username}</span>
                        )}
                        {item.conflictOwner.authPhone && (
                          <span>{item.conflictOwner.authPhone}</span>
                        )}
                        {item.conflictOwner.authEmail && (
                          <span>{item.conflictOwner.authEmail}</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Audit Resolution Info or Pending Review Controls */}
                  {item.status !== "PENDING" ? (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs dark:border-[#34363a] dark:bg-[#101113]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-[#afb1b8]">
                        <span>
                          بررسی‌شده توسط: {item.reviewedByLabel || "مدیر"}
                        </span>
                        {item.reviewedAt && (
                          <span>
                            {new Date(item.reviewedAt).toLocaleString("fa-IR")}
                          </span>
                        )}
                      </div>
                      {item.resolutionNote && (
                        <p className="mt-1.5 whitespace-pre-wrap break-words text-gray-800 dark:text-gray-200">
                          یادداشت رسیدگی: {item.resolutionNote}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-[#34363a] dark:bg-[#101113]">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block text-xs sm:col-span-1">
                          <span className="mb-1 block font-bold text-gray-700 dark:text-gray-200">
                            شناسه عددی حساب مقصد (#ID)
                          </span>
                          <input
                            type="number"
                            min="1"
                            inputMode="numeric"
                            dir="ltr"
                            value={draft.targetUserId}
                            onChange={(e) =>
                              updateDraft(item.id, {
                                targetUserId: e.target.value,
                              })
                            }
                            placeholder="مثلاً 42"
                            className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-mono text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                          />
                        </label>

                        <label className="block text-xs sm:col-span-2">
                          <span className="mb-1 block font-bold text-gray-700 dark:text-gray-200">
                            دلیل / یادداشت رسیدگی (الزامی برای ثبت در تاریخچه)
                          </span>
                          <input
                            type="text"
                            value={draft.resolutionNote}
                            onChange={(e) =>
                              updateDraft(item.id, {
                                resolutionNote: e.target.value,
                              })
                            }
                            placeholder="مثلاً تأیید مالکیت با فاکتور سفارش قبلی و تماس تلفنی"
                            className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                          />
                        </label>
                      </div>

                      {item.conflictOwner && (
                        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50/80 p-2.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                          <input
                            type="checkbox"
                            checked={draft.confirmRelease}
                            onChange={(e) =>
                              updateDraft(item.id, {
                                confirmRelease: e.target.checked,
                              })
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 accent-amber-500"
                          />
                          <span className="leading-relaxed">
                            تأیید می‌کنم شناسه از حساب #{item.conflictOwner.id}{" "}
                            جدا شده و نشست آن باطل شود
                          </span>
                        </label>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy || approveBlockedByConflict}
                          onClick={() => handleAction(item, "APPROVE_LINK")}
                          title={
                            approveBlockedByConflict
                              ? `این شناسه متعلق به حساب #${item.conflictOwner?.id} است؛ از رفع تعارض استفاده کنید.`
                              : undefined
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c4fa62] px-4 py-2 text-xs font-bold text-black transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                        >
                          <LinkIcon className="h-4 w-4 shrink-0" />
                          <span>تأیید و اتصال</span>
                        </button>

                        {item.conflictOwner && (
                          <button
                            type="button"
                            disabled={isBusy || !draft.confirmRelease}
                            onClick={() =>
                              handleAction(item, "RESOLVE_CONFLICT")
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-400/70 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none dark:text-amber-200"
                          >
                            <CheckCircleIcon className="h-4 w-4 shrink-0" />
                            <span>رفع تعارض و انتقال</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, "REJECT")}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-400/60 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
                        >
                          <XCircleIcon className="h-4 w-4 shrink-0" />
                          <span>رد درخواست</span>
                        </button>
                      </div>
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
