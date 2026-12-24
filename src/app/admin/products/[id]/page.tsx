"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";

import CartonEditor, { CartonDraft, parseCartons } from "@/components/CartonEditor";
import {
  SRS_CATEGORIES,
  SRS_SUBCATEGORIES,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";

interface VariantForm {
  cartons?: CartonDraft[];
  id?: number;
  color: string;
  availabilityStatus: VariantAvailabilityStatus;
  allowPresale: boolean;
  presaleLeadTime: string;
  images: File[];
  previewUrls: string[];
}

interface ProductForm {
  name: string;
  brand: string;
  description: string;
  price: string;
  category: string;
  subCategory: string;
  isActive: boolean;
  discountType: "" | "PERCENT" | "FIXED";
  discountValue: string;
  discountStartsAt: string;
  discountEndsAt: string;
}

function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--artman-soft)] p-4 text-[var(--artman-ink)] sm:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-8 text-center shadow-[var(--artman-shadow-soft)]">
          <div className="flex flex-col items-center justify-center">
            <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[var(--artman-border)] border-t-[var(--artman-gold)]"></div>
            <p className="text-[var(--artman-ink-muted)]">
              در حال بررسی دسترسی...
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AccessDeniedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--artman-soft)] p-4 text-[var(--artman-ink)]">
      <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-8 text-center shadow-[var(--artman-shadow-card)]">
        <div className="mb-4 text-6xl">🚫</div>
        <h1 className="mb-4 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
          دسترسی غیرمجاز
        </h1>
        <p className="mb-6 text-[var(--artman-ink-muted)]">
          فقط کاربران ادمین می‌توانند محصولات را ویرایش کنند.
        </p>
        <Link
          href="/"
          className="inline-block min-h-[44px] rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
        >
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </div>
  );
}

export default function EditProductPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const router = useRouter();
  const { id } = useParams();

  const [form, setForm] = useState<ProductForm>({
    name: "",
    brand: "",
    description: "",
    price: "",
    category: "",
    subCategory: "",
    isActive: true,
    discountType: "",
    discountValue: "",
    discountStartsAt: "",
    discountEndsAt: "",
  });

  const [variants, setVariants] = useState<VariantForm[]>([
    {
      color: "",
      availabilityStatus: "AVAILABLE",
      allowPresale: false,
      presaleLeadTime: "",
      images: [],
      previewUrls: [],
    },
  ]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      console.warn("❌ Non-admin user tried to access edit product page");
    }
  }, [authLoading, isAdmin, router]);

  useEffect(() => {
    async function fetchProduct() {
      if (!id) {
        setError("شناسه محصول نامعتبر است");
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/admin/products/${id}`, {
          credentials: "include",
        });
        if (!res.ok) {
          if (res.status === 404) throw new Error("محصول یافت نشد");
          throw new Error("دریافت اطلاعات محصول انجام نشد؛ لطفاً دوباره تلاش کنید.");
        }

        const toLocalInput = (v?: string | null) => {
          if (!v) return "";
          const d = new Date(v);
          if (Number.isNaN(d.getTime())) return "";
          const pad = (n: number) => String(n).padStart(2, "0");
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        };

        const data = await res.json();
        setForm({
          name: data.name || "",
          brand: data.brand || "",
          description: data.description || "",
          price: data.price != null ? String(data.price) : "",
          category: data.category || "",
          subCategory: data.subCategory || "",
          isActive: data.isActive !== false,
          discountType: data.discountType || "",
          discountValue:
            data.discountValue != null ? String(data.discountValue) : "",
          discountStartsAt: toLocalInput(data.discountStartsAt),
          discountEndsAt: toLocalInput(data.discountEndsAt),
        });

        if (
          data.variants &&
          Array.isArray(data.variants) &&
          data.variants.length > 0
        ) {
          setVariants(
            data.variants.map((v: any) => ({
              id: v.id,
              color: v.color || "",
              availabilityStatus: (v.availabilityStatus ??
                "AVAILABLE") as VariantAvailabilityStatus,
              allowPresale: Boolean(v.allowPresale),
              presaleLeadTime: v.presaleLeadTime || "",
              cartons: v.sizes.filter((s:any)=>s.pairSizes?.length).map((s:any)=>({mix:s.pairSizes.join(" "),stock:String(s.stock)})),
              images: [],
              previewUrls: v.images ? v.images.map((img: any) => img.url) : [],
            })),
          );
        } else {
          setVariants([
            {
              color: "",
              availabilityStatus: "AVAILABLE",
              allowPresale: false,
              presaleLeadTime: "",
              images: [],
              previewUrls: [],
            },
          ]);
        }
      } catch (err: any) {
        console.error("خطا در دریافت محصول:", err);
        setError(err.message || "خطا در دریافت اطلاعات محصول");
      } finally {
        setLoading(false);
      }
    }

    fetchProduct();
  }, [id]);

  const addVariant = () =>
    setVariants([
      ...variants,
      {
        color: "",
        availabilityStatus: "AVAILABLE",
        allowPresale: false,
        presaleLeadTime: "",
        images: [],
        previewUrls: [],
      },
    ]);

  const removeVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (
    index: number,
    field: keyof VariantForm,
    value: any,
  ) => {
    const copy = [...variants];
    copy[index] = { ...copy[index], [field]: value };
    setVariants(copy);
  };

  const handleVariantImageUpload = async (
    variantIndex: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setUploading(variantIndex);
    setError(null);

    const uploadedUrls: string[] = [];

    try {
      for (const file of files) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
          setError("فقط تصاویر JPEG، PNG، WebP یا GIF مجاز هستند");
          continue;
        }

        if (file.size > 2 * 1024 * 1024) {
          setError("حجم فایل نباید بیشتر از ۲ مگابایت باشد");
          continue;
        }

        const formData = new FormData();
        formData.append("image", file);

        try {
          const res = await fetch("/api/admin/upload", {
            method: "POST",
            credentials: "include",
            body: formData,
          });

          const result = await res.json().catch(() => null);

          if (!res.ok || !result?.success) {
            throw new Error(
              result?.error ||
                result?.message ||
                "بارگذاری تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.",
            );
          }

          if (result.imageUrl) {
            uploadedUrls.push(result.imageUrl);
          } else {
            setError(result.message || "بارگذاری تصویر انجام نشد");
          }
        } catch (uploadErr: any) {
          console.error("خطا در آپلود این فایل:", uploadErr);
          setError(
            uploadErr?.message || `بارگذاری تصویر «${file.name}» انجام نشد`,
          );
        }
      }

      if (uploadedUrls.length > 0) {
        const copy = [...variants];
        copy[variantIndex].previewUrls = [
          ...copy[variantIndex].previewUrls,
          ...uploadedUrls,
        ];
        setVariants(copy);
      }
    } catch (err: any) {
      console.error("خطا در آپلود عکس:", err);
      setError("خطا در آپلود عکس‌ها. لطفاً دوباره تلاش کنید.");
    } finally {
      setUploading(null);
      if (e.target) e.target.value = "";
    }
  };

  const removeImage = (variantIndex: number, imageIndex: number) => {
    const copy = [...variants];
    copy[variantIndex].previewUrls = copy[variantIndex].previewUrls.filter(
      (_, i) => i !== imageIndex,
    );
    setVariants(copy);
  };

  const validateForm = (): boolean => {
    if (!form.name.trim() || !form.brand.trim() || !form.price) {
      setError("لطفاً فیلدهای ضروری را پر کنید");
      return false;
    }

    if (Number(form.price) <= 0) {
      setError("قیمت باید بیشتر از صفر باشد");
      return false;
    }

    if (variants.some((variant) => !variant.color.trim())) {
      setError("لطفاً نام رنگ را برای همه واریانت‌ها وارد کنید");
      return false;
    }

    if (variants.some((variant) => variant.previewUrls.length === 0)) {
      setError("لطفاً حداقل یک عکس برای هر واریانت آپلود کنید");
      return false;
    }

    setError(null);
    return true;
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    setError(null);

    try {
      const productData = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        category: form.category || null,
        subCategory: form.subCategory.trim() || null,
        isActive: form.isActive,
        discountType: form.discountType || null,
        discountValue: form.discountValue ? Number(form.discountValue) : null,
        discountStartsAt: form.discountStartsAt || null,
        discountEndsAt: form.discountEndsAt || null,
        variants: variants.map((variant) => ({
          id: variant.id,
          color: variant.color.trim(),
          availabilityStatus: variant.availabilityStatus,
          allowPresale: variant.allowPresale,
          presaleLeadTime: variant.presaleLeadTime.trim() || null,
          sizes: parseCartons(variant.cartons),
          images: variant.previewUrls.map((url) => ({ url })),
        })),
      };

      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(productData),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(
          errorData.error || errorData.message || "خطا در ویرایش محصول",
        );
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err: any) {
      console.error("خطا در ویرایش:", err);
      setError(err.message || "خطا در ویرایش محصول");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm("آیا از حذف این محصول مطمئن هستید؟ این عمل غیرقابل بازگشت است.")
    )
      return;

    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(
          errorData.error || errorData.message || "خطا در حذف محصول",
        );
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err: any) {
      console.error("خطا در حذف:", err);
      setError(err.message || "خطا در حذف محصول");
    } finally {
      setSaving(false);
    }
  }

  const categories = [...SRS_CATEGORIES];

  if (authLoading || loading) return <LoadingSkeleton />;
  if (!isAdmin) return <AccessDeniedPage />;

  return (
    <div className="min-h-screen bg-[var(--artman-soft)] p-4 text-[var(--artman-ink)] sm:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-2 font-semibold text-[var(--artman-gold-ink)] hover:underline underline-offset-4"
          >
            ← بازگشت به مدیریت محصولات
          </Link>
        </div>

        <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)] sm:p-8">
          <h1 className="mb-8 text-center text-2xl font-bold text-[var(--artman-ink)] sm:text-3xl">
            ✏️ ویرایش محصول
          </h1>

          {error && (
            <div className="mb-6 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-4 text-sm text-[var(--artman-status-danger-fg)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="flex flex-col gap-8">
            <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 sm:p-6">
              <h2 className="mb-6 border-b border-[var(--artman-border)] pb-3 text-lg font-bold text-[var(--artman-ink)] sm:text-xl">
                📋 اطلاعات اصلی محصول
              </h2>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    نام محصول *
                  </label>
                  <input
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)]/75 focus:border-[var(--artman-gold)] focus:outline-none"
                    placeholder="مثال: کفش ورزشی مردانه"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    برند *
                  </label>
                  <input
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)]/75 focus:border-[var(--artman-gold)] focus:outline-none"
                    placeholder="مثال: نایک"
                    value={form.brand}
                    onChange={(e) =>
                      setForm({ ...form, brand: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    گروه / دسته‌بندی
                  </label>
                  <select
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors focus:border-[var(--artman-gold)] focus:outline-none"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    <option value="">انتخاب گروه</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    زیرگروه (مثلاً صندل، کتونی)
                  </label>
                  <input
                    list="srs-subcategories-edit"
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                    value={form.subCategory}
                    onChange={(e) =>
                      setForm({ ...form, subCategory: e.target.value })
                    }
                  />
                  <datalist id="srs-subcategories-edit">
                    {SRS_SUBCATEGORIES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>


              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    توضیحات
                  </label>
                  <textarea
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)]/75 focus:border-[var(--artman-gold)] focus:outline-none"
                    placeholder="توضیحات کامل محصول..."
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    قیمت هر جفت (تومان) *
                  </label>
                  <input
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)]/75 focus:border-[var(--artman-gold)] focus:outline-none"
                    placeholder="مثال: 2500000"
                    type="number"
                    min="0"
                    step="1000"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                    نوع تخفیف
                  </label>
                  <select
                    className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value as "" | "PERCENT" | "FIXED",
                      })
                    }
                  >
                    <option value="">بدون تخفیف</option>
                    <option value="PERCENT">درصدی (%)</option>
                    <option value="FIXED">مبلغ ثابت روی هر جفت (تومان)</option>
                  </select>
                </div>

                {form.discountType && (
                  <>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                        مقدار تخفیف
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={form.discountType === "PERCENT" ? "100" : undefined}
                        className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                        value={form.discountValue}
                        onChange={(e) =>
                          setForm({ ...form, discountValue: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-2 block text-xs font-medium text-[var(--artman-ink-muted)]">
                          شروع تخفیف
                        </label>
                        <input
                          type="datetime-local"
                          dir="ltr"
                          className="min-h-[40px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-2.5 text-xs text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                          value={form.discountStartsAt}
                          onChange={(e) =>
                            setForm({ ...form, discountStartsAt: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-xs font-medium text-[var(--artman-ink-muted)]">
                          پایان تخفیف
                        </label>
                        <input
                          type="datetime-local"
                          dir="ltr"
                          className="min-h-[40px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-2.5 text-xs text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                          value={form.discountEndsAt}
                          onChange={(e) =>
                            setForm({ ...form, discountEndsAt: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="md:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--artman-ink)]">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm({ ...form, isActive: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--artman-gold)]"
                    />
                    <span>محصول در فروشگاه فعال و قابل نمایش باشد</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 sm:p-6">
              <div className="mb-6 flex items-center justify-between border-b border-[var(--artman-border)] pb-3">
                <h2 className="text-lg font-bold text-[var(--artman-ink)] sm:text-xl">
                  🎨 رنگ‌بندی و عکس‌ها
                </h2>
                <button
                  type="button"
                  onClick={addVariant}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] bg-[var(--artman-btn-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] sm:text-sm"
                >
                  <span>+</span> افزودن رنگ
                </button>
              </div>

              <div className="space-y-6">
                {variants.map((variant, variantIndex) => (
                  <div
                    key={variant.id || variantIndex}
                    className="rounded-[16px] border-2 border-dashed border-[var(--artman-sand-strong)] bg-[var(--artman-soft)]/50 p-4 transition-colors hover:border-[var(--artman-gold-border)] sm:p-6"
                  >
                    <CartonEditor rows={variant.cartons} onChange={rows=>updateVariant(variantIndex,"cartons",rows)} />
                    <div className="mb-6 flex items-center justify-between">
                      <h3 className="text-base font-bold text-[var(--artman-ink)]">
                        رنگ {variantIndex + 1}
                      </h3>
                      {variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeVariant(variantIndex)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90"
                        >
                          <span>🗑️</span> حذف
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                          نام رنگ *
                        </label>
                        <input
                          className="min-h-[44px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-3 text-sm text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)]/75 focus:border-[var(--artman-gold)] focus:outline-none"
                          placeholder="مثلاً: سفید، مشکی، آبی"
                          value={variant.color}
                          onChange={(e) =>
                            updateVariant(variantIndex, "color", e.target.value)
                          }
                          required
                        />

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-[var(--artman-ink-muted)]">
                              وضعیت موجودی تنوع
                            </label>
                            <select
                              value={variant.availabilityStatus}
                              onChange={(e) =>
                                updateVariant(
                                  variantIndex,
                                  "availabilityStatus",
                                  e.target.value as VariantAvailabilityStatus,
                                )
                              }
                              className="min-h-[40px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-2.5 text-xs text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                            >
                              {(
                                Object.keys(
                                  VARIANT_AVAILABILITY_LABEL,
                                ) as VariantAvailabilityStatus[]
                              ).map((st) => (
                                <option key={st} value={st}>
                                  {VARIANT_AVAILABILITY_LABEL[st]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col justify-end">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--artman-ink)]">
                              <input
                                type="checkbox"
                                checked={variant.allowPresale}
                                onChange={(e) =>
                                  updateVariant(
                                    variantIndex,
                                    "allowPresale",
                                    e.target.checked,
                                  )
                                }
                                className="h-4 w-4 accent-[var(--artman-gold)]"
                              />
                              <span>مجوز پیش‌فروش فعال شود</span>
                            </label>
                          </div>
                        </div>

                        {variant.allowPresale && (
                          <div className="mt-3">
                            <label className="mb-1 block text-xs font-medium text-[var(--artman-ink-muted)]">
                              موعد تحویل پیش‌فروش *
                            </label>
                            <input
                              type="text"
                              placeholder="مثلاً ۱۴ روز کاری"
                              value={variant.presaleLeadTime}
                              onChange={(e) =>
                                updateVariant(
                                  variantIndex,
                                  "presaleLeadTime",
                                  e.target.value,
                                )
                              }
                              className="min-h-[40px] w-full rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-2.5 text-xs text-[var(--artman-ink)] focus:border-[var(--artman-gold)] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-[var(--artman-ink-muted)]">
                          عکس‌های این رنگ *
                        </label>
                        <label
                          className={`flex h-32 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed transition-colors ${uploading === variantIndex ? "border-[var(--artman-gold)] bg-[var(--artman-gold-soft)]" : "border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] hover:bg-[var(--artman-sand)]"}`}
                        >
                          <div className="flex flex-col items-center justify-center">
                            {uploading === variantIndex ? (
                              <>
                                <div className="mb-2 h-6 w-6 animate-spin rounded-full border-2 border-[var(--artman-gold)] border-t-transparent"></div>
                                <p className="text-sm font-medium text-[var(--artman-gold-ink)]">
                                  در حال آپلود...
                                </p>
                              </>
                            ) : (
                              <>
                                <svg
                                  className="mb-3 h-8 w-8 text-[var(--artman-ink-muted)]"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                                  />
                                </svg>
                                <p className="mb-1 text-sm text-[var(--artman-ink-muted)]">
                                  <span className="font-semibold">
                                    برای آپلود کلیک کنید
                                  </span>
                                </p>
                                <p className="text-xs text-[var(--artman-ink-muted)]">
                                  PNG, JPG, WebP, GIF (حداکثر ۲MB)
                                </p>
                              </>
                            )}
                          </div>
                          <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={(e) =>
                              handleVariantImageUpload(variantIndex, e)
                            }
                            disabled={uploading !== null}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {variant.previewUrls.length > 0 && (
                      <div className="mt-6">
                        <label className="mb-3 block text-sm font-medium text-[var(--artman-ink-muted)]">
                          عکس‌های آپلود شده ({variant.previewUrls.length})
                        </label>
                        <div className="flex flex-wrap gap-3">
                          {variant.previewUrls.map((url, imgIndex) => (
                            <div key={imgIndex} className="group relative">
                              <Image
                                src={url}
                                alt={`عکس ${imgIndex + 1}`}
                                width={96}
                                height={96}
                                className="rounded-lg border-2 border-[var(--artman-border)] object-cover transition-colors group-hover:border-[var(--artman-gold)]"
                                quality={75}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  removeImage(variantIndex, imgIndex)
                                }
                                className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--artman-status-danger-fg)] text-sm text-white opacity-0 transition-all group-hover:opacity-100"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4 md:flex-row md:justify-between">
              <button
                type="submit"
                disabled={saving || uploading !== null}
                className="min-h-[46px] w-full cursor-pointer rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-3 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] disabled:opacity-50 md:w-auto"
              >
                {saving ? "در حال ذخیره..." : "✅ ذخیره تغییرات"}
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="min-h-[46px] w-full cursor-pointer rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-6 py-3 text-sm font-bold text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90 disabled:opacity-50 md:w-auto"
              >
                🗑 حذف محصول
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
