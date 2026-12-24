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
          "border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] text-[var(--artman-status-warning-fg)]",
      };
    case "APPROVED":
      return {
        label: "تأییدشده",
        className:
          "border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]",
      };
    case "RESOLVED":
      return {
        label: "رفع تعارض",
        className:
          "border border-[var(--artman-status-confirmed-border)] bg-[var(--artman-status-confirmed-bg)] text-[var(--artman-status-confirmed-fg)]",
      };
    case "REJECTED":
      return {
        label: "رد شده",
        className:
          "border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]",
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
      className="min-h-screen overflow-x-hidden bg-[var(--artman-soft)] py-6 text-[var(--artman-ink)] sm:py-8"
    >
      <div className="container mx-auto max-w-5xl px-4">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              aria-label="بازگشت به داشبورد"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] hover:border-[var(--artman-gold-border)]"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-[var(--artman-ink)] break-words sm:text-2xl">
                <KeyIcon className="h-7 w-7 shrink-0 text-[var(--artman-gold-ink)]" />
                <span>
                  بازیابی و تعارض حساب‌ها (
                  {requests.length.toLocaleString("fa-IR")})
                </span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)] break-words">
                بررسی دستی درخواست‌های اتصال حساب‌های قدیمی و رفع تعارض موبایل یا
                ایمیل
              </p>
            </div>
          </div>

          <Link
            href="/admin/users"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 py-2.5 text-xs font-bold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] sm:w-auto"
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span>بازگشت به فهرست مشتریان</span>
          </Link>
        </div>

        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label="فیلتر وضعیت درخواست‌های بازیابی"
          className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-3 shadow-[var(--artman-shadow-soft)]"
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
                    ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                    : "border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] hover:border-[var(--artman-gold-border)]"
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
                  className="min-w-0 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5"
                >
                  {/* Top row */}
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="rounded-md border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--artman-gold-ink)]"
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
                            ? "border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]"
                            : "border border-[var(--artman-status-confirmed-border)] bg-[var(--artman-status-confirmed-bg)] text-[var(--artman-status-confirmed-fg)]"
                        }`}
                      >
                        <ShieldExclamationIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{getConflictTypeLabel(item.conflictType)}</span>
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--artman-ink-muted)]">
                      <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                      {new Date(item.createdAt).toLocaleString("fa-IR")}
                    </span>
                  </div>

                  {/* Identifier & OTP verification status */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        {item.channel === "PHONE"
                          ? "شماره موبایل مورد ادعا"
                          : "ایمیل مورد ادعا"}
                      </span>
                      <div
                        dir="ltr"
                        className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-bold text-[var(--artman-ink)] break-all"
                      >
                        {item.channel === "PHONE" ? (
                          <PhoneIcon className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]" />
                        ) : (
                          <EnvelopeIcon className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]" />
                        )}
                        <span>{item.identifier}</span>
                      </div>
                    </div>

                    {item.identifierVerifiedAt ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--artman-status-delivered-fg)]">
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
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--artman-status-warning-fg)]">
                        <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
                        <span>مالکیت شناسه هنوز تأیید نشده</span>
                      </span>
                    )}
                  </div>

                  {/* Claimed details grid */}
                  <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs sm:grid-cols-3">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        نام اعلام‌شده
                      </span>
                      <strong className="mt-0.5 block break-words text-[var(--artman-ink)]">
                        {item.claimedName || "—"}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        آیدی / نام کاربری تلگرام
                      </span>
                      <strong
                        dir="ltr"
                        className="mt-0.5 block font-mono break-all text-[var(--artman-ink)]"
                      >
                        {item.claimedTelegram || "—"}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                        کد/شماره آخرین سفارش
                      </span>
                      <strong
                        dir="ltr"
                        className="mt-0.5 block font-mono break-all text-[var(--artman-ink)]"
                      >
                        {item.lastOrderRef || "—"}
                      </strong>
                    </div>
                    {item.note && (
                      <div className="border-t border-[var(--artman-border)] pt-2 sm:col-span-3">
                        <span className="block text-[11px] text-[var(--artman-ink-muted)]">
                          توضیحات درخواست‌کننده
                        </span>
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-[var(--artman-ink)]">
                          {item.note}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Requester & Target user cards */}
                  <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
                      <div className="mb-1 text-[11px] font-bold text-[var(--artman-ink-muted)]">
                        ثبت‌کننده درخواست
                      </div>
                      {item.requesterUser ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="rounded border border-[var(--artman-border)] bg-[var(--artman-card)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--artman-gold-ink)]"
                            >
                              #{item.requesterUser.id}
                            </span>
                            <strong className="break-words text-[var(--artman-ink)]">
                              {formatUserName(item.requesterUser)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-[var(--artman-ink-muted)]">
                            تعداد سفارش:{" "}
                            {(
                              item.requesterUser._count?.orders ?? 0
                            ).toLocaleString("fa-IR")}
                          </div>
                          <div
                            dir="ltr"
                            className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-[var(--artman-ink-muted)] break-all"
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
                        <span className="text-[var(--artman-ink-muted)]">
                          ثبت‌شده بدون نشست فعال (مهمان)
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
                      <div className="mb-1 text-[11px] font-bold text-[var(--artman-ink-muted)]">
                        حساب مقصد (متصل‌شده)
                      </div>
                      {item.targetUser ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="rounded border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--artman-status-delivered-fg)]"
                            >
                              #{item.targetUser.id}
                            </span>
                            <strong className="break-words text-[var(--artman-ink)]">
                              {formatUserName(item.targetUser)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-[var(--artman-ink-muted)]">
                            تعداد سفارش:{" "}
                            {(
                              item.targetUser._count?.orders ?? 0
                            ).toLocaleString("fa-IR")}
                          </div>
                          <div
                            dir="ltr"
                            className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-[var(--artman-ink-muted)] break-all"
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
                        <span className="text-[var(--artman-ink-muted)]">
                          هنوز حساب مقصدی تعیین نشده است
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Conflict Owner Warning Box */}
                  {item.conflictOwner && (
                    <div className="mb-3 rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] p-3 text-xs text-[var(--artman-status-warning-fg)]">
                      <div className="mb-1.5 flex items-center gap-1.5 font-bold">
                        <ExclamationTriangleIcon className="h-4 w-4 shrink-0 text-[var(--artman-status-warning-fg)]" />
                        <span>
                          هشدار تعارض: این شناسه هم‌اکنون به حساب دیگری متصل است
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="rounded border border-[var(--artman-status-warning-border)] bg-[var(--artman-card)] px-1.5 py-0.5 font-mono font-bold text-[var(--artman-status-warning-fg)]"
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
                    <div className="rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--artman-ink-muted)]">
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
                        <p className="mt-1.5 whitespace-pre-wrap break-words text-[var(--artman-ink)]">
                          یادداشت رسیدگی: {item.resolutionNote}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block text-xs sm:col-span-1">
                          <span className="mb-1 block font-bold text-[var(--artman-ink)]">
                            شناسه عددی حساب مقصد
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
                            placeholder="مثلاً ۴۲"
                            className="w-full min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] px-3 py-2 font-mono text-xs text-[var(--artman-ink)]"
                          />
                        </label>

                        <label className="block text-xs sm:col-span-2">
                          <span className="mb-1 block font-bold text-[var(--artman-ink)]">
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
                            className="w-full min-w-0 rounded-xl border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] px-3 py-2 text-xs text-[var(--artman-ink)]"
                          />
                        </label>
                      </div>

                      {item.conflictOwner && (
                        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] p-2.5 text-xs text-[var(--artman-status-warning-fg)]">
                          <input
                            type="checkbox"
                            checked={draft.confirmRelease}
                            onChange={(e) =>
                              updateDraft(item.id, {
                                confirmRelease: e.target.checked,
                              })
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--artman-gold)]"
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
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl min-h-[42px] bg-[var(--artman-btn-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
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
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-status-warning-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                          >
                            <CheckCircleIcon className="h-4 w-4 shrink-0" />
                            <span>رفع تعارض و انتقال</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, "REJECT")}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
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
