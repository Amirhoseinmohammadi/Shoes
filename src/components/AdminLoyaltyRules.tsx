"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import type {
  LoyaltyPointRewardRuleItem,
  LoyaltyRewardType,
} from "@/types/order";
import {
  ArtmanBadge,
  ArtmanButton,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import {
  SparklesIcon,
  PencilSquareIcon,
  TrashIcon,
  CheckIcon,
  XMarkIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

const MAX_INT32 = 2147483647;

interface PointRuleDraft {
  minPoints: string;
  rewardType: LoyaltyRewardType;
  discountPercent: string;
  discountAmount: string;
  label: string;
  isActive: boolean;
}

interface ValidationResult {
  valid: boolean;
  minPoints: number;
  discountPercent: number | null;
  discountAmount: number | null;
  minPointsError?: string;
  rewardError?: string;
}

function validatePointRuleDraft(draft: PointRuleDraft): ValidationResult {
  const minPoints = Number(draft.minPoints.trim());
  let minPointsError: string | undefined;
  if (
    !draft.minPoints.trim() ||
    !Number.isSafeInteger(minPoints) ||
    minPoints < 1 ||
    minPoints > MAX_INT32
  ) {
    minPointsError = "آستانه امتیاز باید عدد صحیح مثبت باشد.";
  }

  let rewardError: string | undefined;
  let discountPercent: number | null = null;
  let discountAmount: number | null = null;

  if (draft.rewardType === "PERCENT_COUPON") {
    const pct = Number(draft.discountPercent.trim());
    if (
      !draft.discountPercent.trim() ||
      !Number.isSafeInteger(pct) ||
      pct < 1 ||
      pct > 99
    ) {
      rewardError = "درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد.";
    } else {
      discountPercent = pct;
    }
  } else {
    const amt = Number(draft.discountAmount.trim());
    if (!draft.discountAmount.trim() || !Number.isFinite(amt) || amt <= 0) {
      rewardError = "مبلغ تخفیف ثابت باید بزرگ‌تر از صفر باشد.";
    } else {
      discountAmount = Math.round(amt);
    }
  }

  return {
    valid: !minPointsError && !rewardError,
    minPoints,
    discountPercent,
    discountAmount,
    minPointsError,
    rewardError,
  };
}

function formatRuleRewardText(rule: {
  rewardType: LoyaltyRewardType;
  discountPercent?: number | null;
  discountAmount?: number | null;
}): string {
  if (rule.rewardType === "FIXED_COUPON") {
    return `کد تخفیف ثابت ${formatToman(rule.discountAmount ?? 0)}`;
  }
  return `کد تخفیف ${formatFaNumber(rule.discountPercent ?? 0)}٪`;
}

export default function AdminLoyaltyRules() {
  const baseId = useId();
  const headingId = `${baseId}-heading`;

  const [pointsPerDeliveredOrder, setPointsPerDeliveredOrder] = useState("100");
  const [savingPointsPerOrder, setSavingPointsPerOrder] = useState(false);

  const [rules, setRules] = useState<LoyaltyPointRewardRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [createDraft, setCreateDraft] = useState<PointRuleDraft>({
    minPoints: "300",
    rewardType: "PERCENT_COUPON",
    discountPercent: "5",
    discountAmount: "500000",
    label: "",
    isActive: true,
  });
  const [createSubmitAttempted, setCreateSubmitAttempted] = useState(false);
  const [createServerError, setCreateServerError] = useState<string | null>(
    null,
  );
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<PointRuleDraft>({
    minPoints: "",
    rewardType: "PERCENT_COUPON",
    discountPercent: "",
    discountAmount: "",
    label: "",
    isActive: true,
  });
  const [editSubmitAttempted, setEditSubmitAttempted] = useState(false);
  const [editServerError, setEditServerError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyRuleId, setBusyRuleId] = useState<number | null>(null);

  const fetchRules = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetch("/api/admin/loyalty-point-rules", {
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setLoadError(data?.error || "خطا در دریافت قواعد امتیاز و پاداش");
        return;
      }
      const nextPoints =
        data.pointsPerDeliveredOrder ??
        data.data?.pointsPerDeliveredOrder ??
        100;
      setPointsPerDeliveredOrder(String(nextPoints));
      const list = data.rules ?? data.data?.rules ?? [];
      setRules(Array.isArray(list) ? list : []);
    } catch {
      setLoadError("اتصال به سرور برای دریافت قواعد برقرار نشد");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  const handleSavePointsPerOrder = async (e: FormEvent) => {
    e.preventDefault();
    const val = Number(pointsPerDeliveredOrder.trim());
    if (!Number.isSafeInteger(val) || val < 0 || val > 100000) {
      toast.error(
        "امتیاز هر سفارش تحویل‌شده باید عدد صحیح بین ۰ تا ۱۰۰٬۰۰۰ باشد.",
      );
      return;
    }
    try {
      setSavingPointsPerOrder(true);
      const res = await fetch("/api/admin/loyalty-point-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "SET_POINTS_PER_ORDER",
          pointsPerDeliveredOrder: val,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در ذخیره امتیاز هر سفارش");
        return;
      }
      setPointsPerDeliveredOrder(String(data.pointsPerDeliveredOrder ?? val));
      toast.success("امتیاز هر سفارش تحویل‌شده ذخیره شد");
    } catch {
      toast.error("اتصال به سرور برقرار نشد");
    } finally {
      setSavingPointsPerOrder(false);
    }
  };

  const createValidation = validatePointRuleDraft(createDraft);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateSubmitAttempted(true);
    setCreateServerError(null);
    if (!createValidation.valid) return;

    try {
      setCreating(true);
      const res = await fetch("/api/admin/loyalty-point-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          minPoints: createValidation.minPoints,
          rewardType: createDraft.rewardType,
          ...(createDraft.rewardType === "PERCENT_COUPON"
            ? { discountPercent: createValidation.discountPercent }
            : { discountAmount: createValidation.discountAmount }),
          label: createDraft.label.trim() || null,
          isActive: createDraft.isActive,
        }),
      });
      const data = await res.json().catch(() => null);
      const created: LoyaltyPointRewardRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !created) {
        const msg = data?.error || "خطا در ثبت قاعده امتیاز";
        setCreateServerError(msg);
        toast.error(msg);
        return;
      }

      setRules((prev) =>
        [...prev, created].sort(
          (a, b) => a.minPoints - b.minPoints || a.id - b.id,
        ),
      );
      setCreateDraft({
        minPoints: "",
        rewardType: createDraft.rewardType,
        discountPercent: "",
        discountAmount: "",
        label: "",
        isActive: true,
      });
      setCreateSubmitAttempted(false);
      toast.success("پلهٔ جدید امتیاز و پاداش ثبت شد");
    } catch {
      const msg = "اتصال به سرور برقرار نشد";
      setCreateServerError(msg);
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (rule: LoyaltyPointRewardRuleItem) => {
    setEditingId(rule.id);
    setConfirmDeleteId(null);
    setEditSubmitAttempted(false);
    setEditServerError(null);
    setEditDraft({
      minPoints: String(rule.minPoints),
      rewardType: rule.rewardType,
      discountPercent: rule.discountPercent ? String(rule.discountPercent) : "",
      discountAmount: rule.discountAmount ? String(rule.discountAmount) : "",
      label: rule.label ?? "",
      isActive: rule.isActive,
    });
  };

  const handleSaveEdit = async (
    e: FormEvent<HTMLFormElement>,
    rule: LoyaltyPointRewardRuleItem,
  ) => {
    e.preventDefault();
    setEditSubmitAttempted(true);
    setEditServerError(null);
    const check = validatePointRuleDraft(editDraft);
    if (!check.valid) return;

    try {
      setBusyRuleId(rule.id);
      const res = await fetch("/api/admin/loyalty-point-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: rule.id,
          minPoints: check.minPoints,
          rewardType: editDraft.rewardType,
          ...(editDraft.rewardType === "PERCENT_COUPON"
            ? { discountPercent: check.discountPercent }
            : { discountAmount: check.discountAmount }),
          label: editDraft.label.trim() || null,
          isActive: editDraft.isActive,
        }),
      });
      const data = await res.json().catch(() => null);
      const updated: LoyaltyPointRewardRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !updated) {
        const msg = data?.error || "خطا در ویرایش قاعده امتیاز";
        setEditServerError(msg);
        toast.error(msg);
        return;
      }
      setRules((prev) =>
        prev
          .map((item) => (item.id === rule.id ? updated : item))
          .sort((a, b) => a.minPoints - b.minPoints || a.id - b.id),
      );
      setEditingId(null);
      toast.success("قاعده امتیاز ویرایش شد");
    } catch {
      const msg = "اتصال به سرور برقرار نشد";
      setEditServerError(msg);
      toast.error(msg);
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleToggleActive = async (rule: LoyaltyPointRewardRuleItem) => {
    try {
      setBusyRuleId(rule.id);
      const res = await fetch("/api/admin/loyalty-point-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
      });
      const data = await res.json().catch(() => null);
      const updated: LoyaltyPointRewardRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !updated) {
        toast.error(data?.error || "خطا در تغییر وضعیت قاعده");
        return;
      }
      setRules((prev) =>
        prev.map((item) => (item.id === rule.id ? updated : item)),
      );
      toast.success(updated.isActive ? "قاعده فعال شد" : "قاعده غیرفعال شد");
    } catch {
      toast.error("اتصال به سرور برقرار نشد");
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      setBusyRuleId(id);
      const res = await fetch(`/api/admin/loyalty-point-rules?id=${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در حذف قاعده");
        return;
      }
      setRules((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) setEditingId(null);
      setConfirmDeleteId(null);
      toast.success("قاعده امتیاز حذف شد");
    } catch {
      toast.error("اتصال به سرور برقرار نشد");
    } finally {
      setBusyRuleId(null);
    }
  };

  const editValidation = validatePointRuleDraft(editDraft);

  return (
    <section
      aria-labelledby={headingId}
      className="mb-8 min-w-0 rounded-[20px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-border)] pb-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="flex items-center gap-2 text-base font-bold text-[var(--artman-charcoal)] sm:text-lg"
          >
            <SparklesIcon
              className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
              aria-hidden="true"
            />
            <span>موتور جدید امتیاز و پاداش وفاداری</span>
          </h2>
          <p className="mt-1 text-xs leading-6 text-[var(--artman-ink-muted)]">
            با تحویل هر سفارش، امتیاز مشخص‌شده به حساب مشتری اضافه می‌شود و در
            صورت عبور از آستانهٔ هر پله، کد تخفیف درصدی یا ثابت صادر می‌گردد.
          </p>
        </div>
        <ArtmanBadge
          tone="gold"
          label={`${formatFaNumber(rules.length)} پله امتیاز`}
        />
      </div>

      {/* Points per delivered order setting */}
      <form
        onSubmit={handleSavePointsPerOrder}
        className="mb-4 flex flex-col gap-3 rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0 flex-1">
          <label
            htmlFor={`${baseId}-points-per-order`}
            className="mb-1.5 block text-xs font-bold text-[var(--artman-charcoal)] sm:text-sm"
          >
            امتیاز هر سفارش تحویل‌شده
          </label>
          <p className="mb-2 text-[11px] leading-5 text-[var(--artman-ink-muted)]">
            فقط پس از تغییر وضعیت سفارش به «تحویل داده شده» این امتیاز یک‌بار
            محاسبه می‌شود.
          </p>
          <input
            id={`${baseId}-points-per-order`}
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            step={1}
            dir="ltr"
            value={pointsPerDeliveredOrder}
            onChange={(e) => setPointsPerDeliveredOrder(e.target.value)}
            className="artman-ltr artman-tabular min-h-[44px] w-full max-w-[220px] rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-white)] px-3.5 py-2 text-sm font-bold text-[var(--artman-charcoal)]"
          />
        </div>
        <ArtmanButton
          type="submit"
          variant="dark"
          disabled={savingPointsPerOrder}
          className="shrink-0 text-xs sm:text-sm"
        >
          <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {savingPointsPerOrder ? "در حال ذخیره..." : "ذخیره امتیاز هر سفارش"}
          </span>
        </ArtmanButton>
      </form>

      {/* Engine clarity note */}
      <p className="mb-4 flex items-start gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 py-2.5 text-xs leading-6 text-[var(--artman-ink-muted)]">
        <InformationCircleIcon
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
        />
        <span>
          ثبت سفارش به‌تنهایی امتیازی ایجاد نمی‌کند؛ امتیاز فقط پس از تحویل کامل
          سفارش ثبت می‌شود. موتور قدیمی شمارش سفارش دیگر پاداش موازی صادر
          نمی‌کند و کدهای تخفیف تاریخی مشتریان همچنان معتبر و محفوظ هستند.
        </span>
      </p>

      {/* Create Threshold Rule Form */}
      <form
        onSubmit={handleCreate}
        noValidate
        className="rounded-[16px] border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] p-4"
      >
        <h3 className="mb-3 text-xs font-bold text-[var(--artman-charcoal)] sm:text-sm">
          افزودن پلهٔ جدید پاداش امتیازی
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <label
              htmlFor={`${baseId}-min-points`}
              className="mb-1 block text-xs font-medium text-[var(--artman-charcoal)]"
            >
              آستانه امتیاز *
            </label>
            <input
              id={`${baseId}-min-points`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              dir="ltr"
              value={createDraft.minPoints}
              onChange={(e) => {
                setCreateDraft((p) => ({ ...p, minPoints: e.target.value }));
                setCreateServerError(null);
              }}
              placeholder="300"
              className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
            />
            {createSubmitAttempted && createValidation.minPointsError && (
              <p className="mt-1 text-[11px] font-medium text-[var(--artman-status-danger-fg)]">
                {createValidation.minPointsError}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor={`${baseId}-reward-type`}
              className="mb-1 block text-xs font-medium text-[var(--artman-charcoal)]"
            >
              نوع پاداش *
            </label>
            <select
              id={`${baseId}-reward-type`}
              value={createDraft.rewardType}
              onChange={(e) => {
                setCreateDraft((p) => ({
                  ...p,
                  rewardType: e.target.value as LoyaltyRewardType,
                }));
                setCreateServerError(null);
              }}
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
            >
              <option value="PERCENT_COUPON">تخفیف درصدی (۱ تا ۹۹٪)</option>
              <option value="FIXED_COUPON">تخفیف مبلغ ثابت (تومان)</option>
            </select>
          </div>

          <div className="min-w-0">
            {createDraft.rewardType === "PERCENT_COUPON" ? (
              <>
                <label
                  htmlFor={`${baseId}-pct`}
                  className="mb-1 block text-xs font-medium text-[var(--artman-charcoal)]"
                >
                  درصد تخفیف (۱ تا ۹۹) *
                </label>
                <input
                  id={`${baseId}-pct`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  step={1}
                  dir="ltr"
                  value={createDraft.discountPercent}
                  onChange={(e) => {
                    setCreateDraft((p) => ({
                      ...p,
                      discountPercent: e.target.value,
                    }));
                    setCreateServerError(null);
                  }}
                  placeholder="5"
                  className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                />
              </>
            ) : (
              <>
                <label
                  htmlFor={`${baseId}-amt`}
                  className="mb-1 block text-xs font-medium text-[var(--artman-charcoal)]"
                >
                  مبلغ تخفیف ثابت (تومان) *
                </label>
                <input
                  id={`${baseId}-amt`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1000}
                  dir="ltr"
                  value={createDraft.discountAmount}
                  onChange={(e) => {
                    setCreateDraft((p) => ({
                      ...p,
                      discountAmount: e.target.value,
                    }));
                    setCreateServerError(null);
                  }}
                  placeholder="500000"
                  className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                />
              </>
            )}
            {createSubmitAttempted && createValidation.rewardError && (
              <p className="mt-1 text-[11px] font-medium text-[var(--artman-status-danger-fg)]">
                {createValidation.rewardError}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor={`${baseId}-label`}
              className="mb-1 block text-xs font-medium text-[var(--artman-charcoal)]"
            >
              عنوان پله (اختیاری)
            </label>
            <input
              id={`${baseId}-label`}
              type="text"
              maxLength={100}
              value={createDraft.label}
              onChange={(e) =>
                setCreateDraft((p) => ({ ...p, label: e.target.value }))
              }
              placeholder="مثلاً: پاداش برنزی"
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--artman-charcoal)]">
            <input
              type="checkbox"
              checked={createDraft.isActive}
              onChange={(e) =>
                setCreateDraft((p) => ({ ...p, isActive: e.target.checked }))
              }
              className="h-4 w-4 rounded accent-[var(--artman-charcoal)]"
            />
            <span>قاعده فعال باشد</span>
          </label>

          <ArtmanButton
            type="submit"
            variant="primary"
            disabled={creating}
            className="w-full font-bold sm:w-auto"
          >
            {creating ? "در حال ثبت..." : "ثبت پلهٔ پاداش"}
          </ArtmanButton>
        </div>

        {/* Live Preview */}
        <div
          aria-live="polite"
          className={`mt-3 rounded-[12px] border px-3.5 py-2.5 text-xs leading-6 ${
            createValidation.valid
              ? "border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-charcoal)]"
              : "border-[var(--artman-border)] bg-[var(--artman-white)] text-[var(--artman-ink-muted)]"
          }`}
        >
          <span className="font-bold">پیش‌نمایش: </span>
          {createValidation.valid ? (
            <span>
              {createDraft.label.trim() ? `«${createDraft.label.trim()}» — ` : ""}
              با رسیدن به{" "}
              <strong className="artman-tabular">
                {formatFaNumber(createValidation.minPoints)} امتیاز
              </strong>
              ،{" "}
              <strong>
                {formatRuleRewardText({
                  rewardType: createDraft.rewardType,
                  discountPercent: createValidation.discountPercent,
                  discountAmount: createValidation.discountAmount,
                })}
              </strong>{" "}
              صادر می‌شود.
              {!createDraft.isActive && " (در حال حاضر غیرفعال)"}
            </span>
          ) : (
            <span>
              برای مشاهدهٔ پیش‌نمایش، آستانه امتیاز و مقدار تخفیف معتبر وارد
              کنید.
            </span>
          )}
        </div>

        {createServerError && (
          <p
            role="alert"
            className="mt-2 rounded-[10px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
          >
            {createServerError}
          </p>
        )}
      </form>

      {/* Rules List */}
      <div className="mt-5">
        {loading ? (
          <div className="space-y-2">
            <div className="h-16 animate-pulse rounded-[14px] bg-[var(--artman-soft)]" />
            <div className="h-16 animate-pulse rounded-[14px] bg-[var(--artman-soft)]" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs text-[var(--artman-status-danger-fg)]"
          >
            <span>{loadError}</span>
            <ArtmanButton variant="danger" onClick={fetchRules} className="text-xs">
              تلاش مجدد
            </ArtmanButton>
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-4 py-6 text-center text-xs text-[var(--artman-ink-muted)]">
            هنوز پلهٔ امتیازی ثبت نشده است. اولین پله را با فرم بالا بسازید.
          </div>
        ) : (
          <ul className="space-y-3">
            {rules.map((rule) => {
              const isEditing = editingId === rule.id;
              const isBusy = busyRuleId === rule.id;
              const isConfirmingDelete = confirmDeleteId === rule.id;

              return (
                <li
                  key={rule.id}
                  className="min-w-0 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-4 shadow-[var(--artman-shadow-soft)]"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, rule)}
                      noValidate
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="min-w-0">
                          <label className="mb-1 block text-[11px] font-medium text-[var(--artman-ink-muted)]">
                            آستانه امتیاز
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            dir="ltr"
                            value={editDraft.minPoints}
                            onChange={(e) =>
                              setEditDraft((p) => ({
                                ...p,
                                minPoints: e.target.value,
                              }))
                            }
                            className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                          />
                          {editSubmitAttempted &&
                            editValidation.minPointsError && (
                              <p className="mt-1 text-[11px] text-[var(--artman-status-danger-fg)]">
                                {editValidation.minPointsError}
                              </p>
                            )}
                        </div>

                        <div className="min-w-0">
                          <label className="mb-1 block text-[11px] font-medium text-[var(--artman-ink-muted)]">
                            نوع پاداش
                          </label>
                          <select
                            value={editDraft.rewardType}
                            onChange={(e) =>
                              setEditDraft((p) => ({
                                ...p,
                                rewardType: e.target.value as LoyaltyRewardType,
                              }))
                            }
                            className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                          >
                            <option value="PERCENT_COUPON">درصدی</option>
                            <option value="FIXED_COUPON">مبلغ ثابت</option>
                          </select>
                        </div>

                        <div className="min-w-0">
                          <label className="mb-1 block text-[11px] font-medium text-[var(--artman-ink-muted)]">
                            {editDraft.rewardType === "PERCENT_COUPON"
                              ? "درصد (۱ تا ۹۹)"
                              : "مبلغ (تومان)"}
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={
                              editDraft.rewardType === "PERCENT_COUPON"
                                ? 99
                                : undefined
                            }
                            dir="ltr"
                            value={
                              editDraft.rewardType === "PERCENT_COUPON"
                                ? editDraft.discountPercent
                                : editDraft.discountAmount
                            }
                            onChange={(e) =>
                              setEditDraft((p) =>
                                p.rewardType === "PERCENT_COUPON"
                                  ? { ...p, discountPercent: e.target.value }
                                  : { ...p, discountAmount: e.target.value },
                              )
                            }
                            className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                          />
                          {editSubmitAttempted && editValidation.rewardError && (
                            <p className="mt-1 text-[11px] text-[var(--artman-status-danger-fg)]">
                              {editValidation.rewardError}
                            </p>
                          )}
                        </div>

                        <div className="min-w-0">
                          <label className="mb-1 block text-[11px] font-medium text-[var(--artman-ink-muted)]">
                            عنوان (اختیاری)
                          </label>
                          <input
                            type="text"
                            maxLength={100}
                            value={editDraft.label}
                            onChange={(e) =>
                              setEditDraft((p) => ({
                                ...p,
                                label: e.target.value,
                              }))
                            }
                            className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 text-sm text-[var(--artman-charcoal)]"
                          />
                        </div>
                      </div>

                      {editServerError && (
                        <p
                          role="alert"
                          className="rounded-[10px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs text-[var(--artman-status-danger-fg)]"
                        >
                          {editServerError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <ArtmanButton
                          type="submit"
                          variant="primary"
                          disabled={isBusy}
                          className="text-xs font-bold"
                        >
                          <CheckIcon className="h-4 w-4" aria-hidden="true" />
                          <span>ذخیره تغییرات</span>
                        </ArtmanButton>
                        <ArtmanButton
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => setEditingId(null)}
                          className="text-xs"
                        >
                          <XMarkIcon className="h-4 w-4" aria-hidden="true" />
                          <span>انصراف</span>
                        </ArtmanButton>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <ArtmanBadge
                            tone={rule.isActive ? "gold" : "sand"}
                            label={rule.isActive ? "فعال" : "غیرفعال"}
                          />
                          <span className="artman-tabular text-sm font-bold text-[var(--artman-charcoal)]">
                            {formatFaNumber(rule.minPoints)} امتیاز
                          </span>
                          <span className="text-xs font-semibold text-[var(--artman-gold-ink)]">
                            ← {formatRuleRewardText(rule)}
                          </span>
                          {rule.label && (
                            <span className="rounded-[8px] bg-[var(--artman-soft)] px-2 py-0.5 text-xs text-[var(--artman-charcoal)]">
                              {rule.label}
                            </span>
                          )}
                        </div>
                        {typeof rule.issuedCount === "number" && (
                          <div className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                            تعداد کد صادرشده از این پله:{" "}
                            {formatFaNumber(rule.issuedCount)}
                          </div>
                        )}
                      </div>

                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <ArtmanButton
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => handleDelete(rule.id)}
                            className="text-xs"
                          >
                            تأیید حذف
                          </ArtmanButton>
                          <ArtmanButton
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs"
                          >
                            انصراف
                          </ArtmanButton>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <ArtmanButton
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(rule)}
                            className="text-xs"
                          >
                            {rule.isActive ? "غیرفعال کردن" : "فعال کردن"}
                          </ArtmanButton>
                          <ArtmanButton
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => startEdit(rule)}
                            className="text-xs"
                          >
                            <PencilSquareIcon
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>ویرایش</span>
                          </ArtmanButton>
                          <ArtmanButton
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(rule.id)}
                            className="text-xs"
                          >
                            <TrashIcon className="h-4 w-4" aria-hidden="true" />
                            <span>حذف</span>
                          </ArtmanButton>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
