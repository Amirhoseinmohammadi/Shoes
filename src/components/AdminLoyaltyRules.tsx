"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import type { LoyaltyDiscountRuleItem } from "@/types/order";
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

interface RuleDraft {
  minOrders: string;
  percent: string;
  label: string;
  isActive: boolean;
}

interface ParsedRuleValidation {
  valid: boolean;
  minOrders: number;
  percent: number;
  minOrdersError?: string;
  percentError?: string;
}

function validateRuleNumbers(
  minOrdersRaw: string,
  percentRaw: string,
): ParsedRuleValidation {
  const trimmedOrders = minOrdersRaw.trim();
  const trimmedPercent = percentRaw.trim();

  const minOrders = Number(trimmedOrders);
  const percent = Number(trimmedPercent);

  let minOrdersError: string | undefined;
  if (
    !trimmedOrders ||
    !Number.isSafeInteger(minOrders) ||
    minOrders < 1 ||
    minOrders > MAX_INT32
  ) {
    minOrdersError = "تعداد سفارش موفق باید عدد صحیح مثبت باشد.";
  }

  let percentError: string | undefined;
  if (
    !trimmedPercent ||
    !Number.isSafeInteger(percent) ||
    percent < 1 ||
    percent > 99
  ) {
    percentError = "درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد.";
  }

  return {
    valid: !minOrdersError && !percentError,
    minOrders,
    percent,
    minOrdersError,
    percentError,
  };
}

function buildRulePreview(
  minOrdersRaw: string,
  percentRaw: string,
  isActive: boolean,
  labelRaw: string,
): { ready: boolean; text: string; inactiveNote?: string; label?: string } {
  const check = validateRuleNumbers(minOrdersRaw, percentRaw);
  if (!check.valid) {
    return {
      ready: false,
      text: "برای مشاهدهٔ پیش‌نمایش، تعداد سفارش موفق (عدد صحیح مثبت) و درصد تخفیف (۱ تا ۹۹) را وارد کنید.",
    };
  }

  const label = labelRaw.trim();
  return {
    ready: true,
    text: `پس از ${check.minOrders.toLocaleString("fa-IR")} سفارش موفق، کد تخفیف ${check.percent.toLocaleString("fa-IR")}٪ به‌صورت خودکار صادر می‌شود`,
    inactiveNote: isActive
      ? undefined
      : "این قاعده غیرفعال است و تا زمان فعال‌سازی کد خودکار صادر نمی‌کند.",
    label: label || undefined,
  };
}

export default function AdminLoyaltyRules() {
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const createFormTitleId = `${baseId}-create-title`;
  const minOrdersId = `${baseId}-min-orders`;
  const minOrdersErrId = `${baseId}-min-orders-err`;
  const percentId = `${baseId}-percent`;
  const percentErrId = `${baseId}-percent-err`;
  const labelId = `${baseId}-label`;
  const activeId = `${baseId}-active`;

  const [rules, setRules] = useState<LoyaltyDiscountRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [createDraft, setCreateDraft] = useState<RuleDraft>({
    minOrders: "3",
    percent: "10",
    label: "",
    isActive: true,
  });
  const [createTouched, setCreateTouched] = useState<{
    minOrders?: boolean;
    percent?: boolean;
  }>({});
  const [createSubmitAttempted, setCreateSubmitAttempted] = useState(false);
  const [createServerError, setCreateServerError] = useState<string | null>(
    null,
  );
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<RuleDraft>({
    minOrders: "",
    percent: "",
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
      const res = await fetch("/api/admin/loyalty-rules", {
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setLoadError(data?.error || "خطا در دریافت قواعد تخفیف خودکار");
        return;
      }
      const list = data?.rules ?? data?.data?.rules ?? [];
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

  const createValidation = validateRuleNumbers(
    createDraft.minOrders,
    createDraft.percent,
  );
  const showCreateMinOrdersErr =
    Boolean(createValidation.minOrdersError) &&
    (createSubmitAttempted || createTouched.minOrders);
  const showCreatePercentErr =
    Boolean(createValidation.percentError) &&
    (createSubmitAttempted || createTouched.percent);
  const createPreview = buildRulePreview(
    createDraft.minOrders,
    createDraft.percent,
    createDraft.isActive,
    createDraft.label,
  );

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateSubmitAttempted(true);
    setCreateServerError(null);

    if (!createValidation.valid) {
      return;
    }

    try {
      setCreating(true);
      const res = await fetch("/api/admin/loyalty-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          minOrders: createValidation.minOrders,
          percent: createValidation.percent,
          label: createDraft.label.trim() || null,
          isActive: createDraft.isActive,
        }),
      });
      const data = await res.json().catch(() => null);
      const created: LoyaltyDiscountRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !created) {
        const msg = data?.error || "خطا در ثبت قاعدهٔ تخفیف خودکار";
        setCreateServerError(msg);
        toast.error(msg);
        return;
      }

      setRules((prev) =>
        [...prev, created].sort(
          (a, b) => a.minOrders - b.minOrders || a.id - b.id,
        ),
      );
      setCreateDraft({
        minOrders: "",
        percent: "",
        label: "",
        isActive: true,
      });
      setCreateTouched({});
      setCreateSubmitAttempted(false);
      toast.success("قاعدهٔ تخفیف خودکار ثبت شد");
    } catch {
      const msg = "اتصال به سرور برقرار نشد";
      setCreateServerError(msg);
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (rule: LoyaltyDiscountRuleItem) => {
    setEditingId(rule.id);
    setConfirmDeleteId(null);
    setEditSubmitAttempted(false);
    setEditServerError(null);
    setEditDraft({
      minOrders: String(rule.minOrders),
      percent: String(rule.percent),
      label: rule.label ?? "",
      isActive: rule.isActive,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditSubmitAttempted(false);
    setEditServerError(null);
  };

  const handleSaveEdit = async (
    e: FormEvent<HTMLFormElement>,
    rule: LoyaltyDiscountRuleItem,
  ) => {
    e.preventDefault();
    setEditSubmitAttempted(true);
    setEditServerError(null);

    const check = validateRuleNumbers(editDraft.minOrders, editDraft.percent);
    if (!check.valid) return;

    try {
      setBusyRuleId(rule.id);
      const res = await fetch("/api/admin/loyalty-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: rule.id,
          minOrders: check.minOrders,
          percent: check.percent,
          label: editDraft.label.trim() || null,
        }),
      });
      const data = await res.json().catch(() => null);
      const updated: LoyaltyDiscountRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !updated) {
        const msg = data?.error || "خطا در ویرایش قاعده";
        setEditServerError(msg);
        toast.error(msg);
        return;
      }

      setRules((prev) =>
        prev
          .map((item) => (item.id === rule.id ? updated : item))
          .sort((a, b) => a.minOrders - b.minOrders || a.id - b.id),
      );
      setEditingId(null);
      toast.success("قاعدهٔ تخفیف خودکار ویرایش شد");
    } catch {
      const msg = "اتصال به سرور برقرار نشد";
      setEditServerError(msg);
      toast.error(msg);
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleToggleActive = async (rule: LoyaltyDiscountRuleItem) => {
    try {
      setBusyRuleId(rule.id);
      const res = await fetch("/api/admin/loyalty-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: rule.id,
          isActive: !rule.isActive,
        }),
      });
      const data = await res.json().catch(() => null);
      const updated: LoyaltyDiscountRuleItem | undefined =
        data?.rule ?? data?.data?.rule;
      if (!res.ok || !data?.success || !updated) {
        toast.error(data?.error || "خطا در تغییر وضعیت قاعده");
        return;
      }
      setRules((prev) =>
        prev.map((item) => (item.id === rule.id ? updated : item)),
      );
      if (editingId === rule.id) {
        setEditDraft((prev) => ({ ...prev, isActive: updated.isActive }));
      }
      toast.success(
        updated.isActive ? "قاعده فعال شد" : "قاعده غیرفعال شد",
      );
    } catch {
      toast.error("اتصال به سرور برقرار نشد");
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      setBusyRuleId(id);
      const res = await fetch(`/api/admin/loyalty-rules?id=${id}`, {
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
      toast.success("قاعدهٔ تخفیف خودکار حذف شد");
    } catch {
      toast.error("اتصال به سرور برقرار نشد");
    } finally {
      setBusyRuleId(null);
    }
  };

  const editValidation = validateRuleNumbers(
    editDraft.minOrders,
    editDraft.percent,
  );
  const editPreview = buildRulePreview(
    editDraft.minOrders,
    editDraft.percent,
    editDraft.isActive,
    editDraft.label,
  );

  return (
    <section
      aria-labelledby={headingId}
      className="mb-8 min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-[#34363a] dark:bg-[#1c1e21]"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"
          >
            <SparklesIcon className="h-5 w-5 shrink-0 text-lime-600 dark:text-[#c4fa62]" />
            <span>قواعد تخفیف خودکار (پله‌های وفاداری)</span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-[#afb1b8]">
            با رسیدن تعداد سفارش‌های موفق مشتری به آستانهٔ هر پله، کد تخفیف
            به‌صورت خودکار صادر می‌شود.
          </p>
        </div>
        <span className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 dark:border-[#34363a] dark:bg-[#101113] dark:text-[#afb1b8]">
          {rules.length.toLocaleString("fa-IR")} پله
        </span>
      </div>

      {/* Create form — completely separate from CreditTierRule */}
      <form
        aria-labelledby={createFormTitleId}
        onSubmit={handleCreate}
        noValidate
        className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 sm:p-4 dark:border-[#34363a] dark:bg-[#101113]"
      >
        <h3
          id={createFormTitleId}
          className="mb-3 text-xs font-bold text-gray-800 dark:text-gray-200"
        >
          افزودن پلهٔ جدید تخفیف خودکار
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="min-w-0">
            <label
              htmlFor={minOrdersId}
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              تعداد سفارش موفق <span aria-hidden="true">*</span>
            </label>
            <input
              id={minOrdersId}
              name="minOrders"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              required
              value={createDraft.minOrders}
              aria-invalid={showCreateMinOrdersErr ? "true" : undefined}
              aria-describedby={
                showCreateMinOrdersErr ? minOrdersErrId : undefined
              }
              onChange={(e) => {
                setCreateDraft((p) => ({ ...p, minOrders: e.target.value }));
                setCreateServerError(null);
              }}
              onBlur={() =>
                setCreateTouched((p) => ({ ...p, minOrders: true }))
              }
              placeholder="مثلاً ۳"
              className="min-h-10 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-[#c4fa62] focus:outline-none dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
            />
            {showCreateMinOrdersErr && (
              <p
                id={minOrdersErrId}
                className="mt-1 text-[11px] text-red-600 dark:text-red-400"
              >
                {createValidation.minOrdersError}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor={percentId}
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              درصد تخفیف (۱ تا ۹۹) <span aria-hidden="true">*</span>
            </label>
            <input
              id={percentId}
              name="percent"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              step={1}
              required
              value={createDraft.percent}
              aria-invalid={showCreatePercentErr ? "true" : undefined}
              aria-describedby={showCreatePercentErr ? percentErrId : undefined}
              onChange={(e) => {
                setCreateDraft((p) => ({ ...p, percent: e.target.value }));
                setCreateServerError(null);
              }}
              onBlur={() => setCreateTouched((p) => ({ ...p, percent: true }))}
              placeholder="مثلاً ۱۰"
              className="min-h-10 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-[#c4fa62] focus:outline-none dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
            />
            {showCreatePercentErr && (
              <p
                id={percentErrId}
                className="mt-1 text-[11px] text-red-600 dark:text-red-400"
              >
                {createValidation.percentError}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor={labelId}
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              عنوان پله (اختیاری)
            </label>
            <input
              id={labelId}
              name="label"
              type="text"
              maxLength={80}
              value={createDraft.label}
              onChange={(e) =>
                setCreateDraft((p) => ({ ...p, label: e.target.value }))
              }
              placeholder="مثلاً: پاداش خرید سوم"
              className="min-h-10 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-[#c4fa62] focus:outline-none dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <input
              id={activeId}
              name="isActive"
              type="checkbox"
              checked={createDraft.isActive}
              onChange={(e) => {
                setCreateDraft((p) => ({ ...p, isActive: e.target.checked }));
                setCreateServerError(null);
              }}
              className="h-4 w-4 rounded border-gray-300 accent-[#c4fa62] dark:border-[#34363a]"
            />
            <label
              htmlFor={activeId}
              className="text-xs font-medium text-gray-700 dark:text-gray-200"
            >
              قاعده فعال باشد
            </label>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="min-h-10 w-full rounded-xl bg-[#c4fa62] px-4 py-2 text-xs font-bold text-black transition hover:brightness-95 disabled:opacity-50 sm:w-auto"
          >
            {creating ? "در حال ثبت..." : "ثبت پلهٔ تخفیف"}
          </button>
        </div>

        {/* Live Persian Preview (Create) */}
        <div
          aria-live="polite"
          className={`mt-3 rounded-xl border px-3 py-2.5 text-xs leading-relaxed break-words ${
            createPreview.ready
              ? "border-lime-500/30 bg-lime-50 text-lime-900 dark:border-[#c4fa62]/30 dark:bg-[#c4fa62]/10 dark:text-[#c4fa62]"
              : "border-gray-200 bg-white text-gray-600 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#afb1b8]"
          }`}
        >
          <span className="font-bold">پیش‌نمایش: </span>
          {createPreview.label && (
            <span className="ml-1.5 inline-block rounded bg-black/10 px-1.5 py-0.5 text-[11px] font-bold dark:bg-white/10">
              {createPreview.label}
            </span>
          )}
          <span>{createPreview.text}</span>
          {createPreview.inactiveNote && (
            <span className="mt-1 block text-[11px] text-amber-700 dark:text-amber-300">
              {createPreview.inactiveNote}
            </span>
          )}
        </div>

        {createServerError && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 break-words dark:text-red-300"
          >
            {createServerError}
          </p>
        )}
      </form>

      {/* Short reminder notice */}
      <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] leading-relaxed text-gray-600 break-words dark:border-[#34363a] dark:bg-[#101113] dark:text-[#afb1b8]">
        <InformationCircleIcon
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-lime-600 dark:text-[#c4fa62]"
        />
        <span>
          تغییر یا غیرفعال‌کردن قاعده فقط بر صدورهای آینده اثر می‌گذارد و درصد
          کدهای قبلی ثابت می‌ماند.
        </span>
      </p>

      {/* Rules list */}
      <div className="mt-4">
        {loading ? (
          <div className="space-y-2">
            <div className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-[#101113]" />
            <div className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-[#101113]" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
          >
            <span className="break-words">{loadError}</span>
            <button
              type="button"
              onClick={fetchRules}
              className="rounded-lg border border-red-500/40 px-3 py-1.5 font-bold hover:bg-red-500/10"
            >
              تلاش مجدد
            </button>
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/50 px-4 py-6 text-center text-xs text-gray-500 dark:border-[#34363a] dark:bg-[#101113] dark:text-[#afb1b8]">
            هنوز قاعده‌ای برای تخفیف خودکار ثبت نشده است. با فرم بالا اولین پله را
            ایجاد کنید.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {rules.map((rule) => {
              const isEditing = editingId === rule.id;
              const isBusy = busyRuleId === rule.id;
              const isConfirmingDelete = confirmDeleteId === rule.id;
              const editMinId = `${baseId}-edit-min-${rule.id}`;
              const editPctId = `${baseId}-edit-pct-${rule.id}`;
              const editLblId = `${baseId}-edit-lbl-${rule.id}`;

              return (
                <li
                  key={rule.id}
                  className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-[#34363a] dark:bg-[#101113]"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, rule)}
                      noValidate
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="min-w-0">
                          <label
                            htmlFor={editMinId}
                            className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-300"
                          >
                            تعداد سفارش موفق
                          </label>
                          <input
                            id={editMinId}
                            name="minOrders"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            required
                            value={editDraft.minOrders}
                            aria-invalid={
                              editSubmitAttempted &&
                              Boolean(editValidation.minOrdersError)
                                ? "true"
                                : undefined
                            }
                            onChange={(e) => {
                              setEditDraft((p) => ({
                                ...p,
                                minOrders: e.target.value,
                              }));
                              setEditServerError(null);
                            }}
                            className="min-h-9 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                          />
                          {editSubmitAttempted &&
                            editValidation.minOrdersError && (
                              <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                                {editValidation.minOrdersError}
                              </p>
                            )}
                        </div>

                        <div className="min-w-0">
                          <label
                            htmlFor={editPctId}
                            className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-300"
                          >
                            درصد تخفیف (۱ تا ۹۹)
                          </label>
                          <input
                            id={editPctId}
                            name="percent"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={99}
                            step={1}
                            required
                            value={editDraft.percent}
                            aria-invalid={
                              editSubmitAttempted &&
                              Boolean(editValidation.percentError)
                                ? "true"
                                : undefined
                            }
                            onChange={(e) => {
                              setEditDraft((p) => ({
                                ...p,
                                percent: e.target.value,
                              }));
                              setEditServerError(null);
                            }}
                            className="min-h-9 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                          />
                          {editSubmitAttempted &&
                            editValidation.percentError && (
                              <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                                {editValidation.percentError}
                              </p>
                            )}
                        </div>

                        <div className="min-w-0">
                          <label
                            htmlFor={editLblId}
                            className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-300"
                          >
                            عنوان پله (اختیاری)
                          </label>
                          <input
                            id={editLblId}
                            name="label"
                            type="text"
                            maxLength={80}
                            value={editDraft.label}
                            onChange={(e) =>
                              setEditDraft((p) => ({
                                ...p,
                                label: e.target.value,
                              }))
                            }
                            className="min-h-9 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Live Persian Preview (Edit) */}
                      <div
                        aria-live="polite"
                        className={`rounded-lg border px-3 py-2 text-xs leading-relaxed break-words ${
                          editPreview.ready
                            ? "border-lime-500/30 bg-lime-50 text-lime-900 dark:border-[#c4fa62]/30 dark:bg-[#c4fa62]/10 dark:text-[#c4fa62]"
                            : "border-gray-200 bg-white text-gray-600 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#afb1b8]"
                        }`}
                      >
                        <span className="font-bold">پیش‌نمایش ویرایش: </span>
                        {editPreview.label && (
                          <span className="ml-1.5 inline-block rounded bg-black/10 px-1.5 py-0.5 text-[11px] font-bold dark:bg-white/10">
                            {editPreview.label}
                          </span>
                        )}
                        <span>{editPreview.text}</span>
                        {editPreview.inactiveNote && (
                          <span className="mt-1 block text-[11px] text-amber-700 dark:text-amber-300">
                            {editPreview.inactiveNote}
                          </span>
                        )}
                      </div>

                      {editServerError && (
                        <p
                          role="alert"
                          className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-700 break-words dark:text-red-300"
                        >
                          {editServerError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#c4fa62] px-3 py-1.5 text-xs font-bold text-black disabled:opacity-50"
                        >
                          <CheckIcon className="h-4 w-4" />
                          <span>ذخیره تغییرات</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={cancelEdit}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-200"
                        >
                          <XMarkIcon className="h-4 w-4" />
                          <span>انصراف</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              rule.isActive
                                ? "bg-lime-200 text-lime-950 dark:bg-[#c4fa62]/20 dark:text-[#c4fa62]"
                                : "bg-gray-200 text-gray-700 dark:bg-[#1c1e21] dark:text-[#afb1b8]"
                            }`}
                          >
                            {rule.isActive ? "فعال" : "غیرفعال"}
                          </span>

                          {rule.label && (
                            <span className="max-w-full rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-medium text-gray-800 break-words dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-200">
                              {rule.label}
                            </span>
                          )}

                          <span className="rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[11px] text-gray-600 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#afb1b8]">
                            تعداد کد صادرشده:{" "}
                            <strong className="text-gray-900 dark:text-white">
                              {(rule.issuedCount ?? 0).toLocaleString("fa-IR")}
                            </strong>
                          </span>
                        </div>

                        <p className="text-xs font-medium text-gray-900 break-words dark:text-white">
                          پس از{" "}
                          <strong className="text-lime-700 dark:text-[#c4fa62]">
                            {rule.minOrders.toLocaleString("fa-IR")}
                          </strong>{" "}
                          سفارش موفق، کد تخفیف{" "}
                          <strong className="text-lime-700 dark:text-[#c4fa62]">
                            {rule.percent.toLocaleString("fa-IR")}٪
                          </strong>{" "}
                          به‌صورت خودکار صادر می‌شود
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-pressed={rule.isActive}
                          onClick={() => handleToggleActive(rule)}
                          className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                            rule.isActive
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                              : "border-lime-500/40 bg-[#c4fa62] text-black hover:brightness-95"
                          }`}
                        >
                          {rule.isActive ? "غیرفعال‌کردن" : "فعال‌کردن"}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(rule)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-200 dark:hover:bg-[#26282c]"
                        >
                          <PencilSquareIcon className="h-4 w-4" />
                          <span>ویرایش</span>
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(rule.id)}
                              className="min-h-9 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
                            >
                              تأیید حذف
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-9 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-700 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-gray-200"
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(rule.id)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
                          >
                            <TrashIcon className="h-4 w-4" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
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
