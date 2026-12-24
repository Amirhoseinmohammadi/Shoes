"use client";

import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import useSWR from "swr";
import { apiClient } from "@/lib/api-client";
import { useState } from "react";

interface Product {
  id: string | number;
  name: string;
  brand?: string;
  category?: string;
  price?: number;
  stock?: number;
  image?: string;
}

const defaultConfig = {
  revalidateOnFocus: false,
  dedupingInterval: 60000,
};

export default function AdminProductsPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();

  const {
    data: products,
    error,
    isLoading,
    mutate,
  } = useSWR<Product[]>(
    "/api/admin/products",
    () =>
      apiClient.request("/api/admin/products", {
        method: "GET",
        credentials: "include",
      }),
    defaultConfig,
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--artman-soft)]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[var(--artman-border)] border-t-[var(--artman-gold)]"></div>
          <p className="text-sm text-[var(--artman-ink-muted)]">
            در حال بررسی دسترسی...
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  const filteredProducts = products?.filter((product: Product) => {
    const matchesSearch =
      product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.brand?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      selectedCategory === "all" || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories: string[] = [
    "all",
    ...new Set(products?.map((p: Product) => p.category).filter(Boolean)),
  ] as string[];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--artman-soft)] p-4 sm:p-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-2xl font-bold text-[var(--artman-ink)] sm:text-3xl">
                مدیریت محصولات
              </h1>
              <p className="mt-2 text-sm text-[var(--artman-ink-muted)]">
                در حال بارگذاری محصولات...
              </p>
            </div>
            <div className="h-11 w-36 animate-pulse rounded-[14px] bg-[var(--artman-sand)]"></div>
          </div>

          <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, index) => (
              <div
                key={index}
                className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 shadow-[var(--artman-shadow-soft)]"
              >
                <div className="mb-2 h-6 w-16 animate-pulse rounded bg-[var(--artman-sand)]"></div>
                <div className="h-8 w-12 animate-pulse rounded bg-[var(--artman-sand)]"></div>
              </div>
            ))}
          </div>

          <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="h-12 flex-1 animate-pulse rounded-[14px] bg-[var(--artman-sand)]"></div>
            <div className="h-12 w-36 animate-pulse rounded-[14px] bg-[var(--artman-sand)]"></div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]"
              >
                <div className="mb-4 aspect-square rounded-[14px] bg-[var(--artman-sand)]"></div>
                <div className="mb-2 h-4 w-3/4 rounded bg-[var(--artman-sand)]"></div>
                <div className="mb-3 h-3 w-1/2 rounded bg-[var(--artman-sand)]"></div>
                <div className="flex justify-between">
                  <div className="h-6 w-16 rounded bg-[var(--artman-sand)]"></div>
                  <div className="h-6 w-12 rounded bg-[var(--artman-sand)]"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--artman-soft)] p-4 sm:p-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-2xl font-bold text-[var(--artman-ink)] sm:text-3xl">
                مدیریت محصولات
              </h1>
            </div>
            <Link
              href="/admin/products/new"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              + افزودن محصول
            </Link>
          </div>
          <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-8 text-center shadow-[var(--artman-shadow-soft)]">
            <h3 className="mb-2 text-xl font-semibold text-[var(--artman-ink)]">
              خطا در بارگذاری محصولات
            </h3>
            <p className="mb-5 text-sm text-[var(--artman-ink-muted)]">
              {error?.message ||
                "مشکلی در دریافت اطلاعات محصولات پیش آمده است."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => mutate()}
                className="min-h-[44px] cursor-pointer rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                تلاش مجدد
              </button>
              <Link
                href="/admin"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-2 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)]"
              >
                بازگشت به پنل
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-[var(--artman-soft)] p-4 text-[var(--artman-ink)] sm:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-bold text-[var(--artman-ink)] sm:text-3xl">
              مدیریت محصولات
            </h1>
            <p className="mt-1.5 text-sm text-[var(--artman-ink-muted)]">
              {user ? (
                <>
                  کاربر: {user.first_name} {user.last_name}
                  {user.username && ` (@${user.username})`}
                </>
              ) : (
                "سیستم مدیریت محصولات"
              )}
            </p>
          </div>
          <Link
            href="/admin/products/new"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            <span>+</span>
            <span>افزودن محصول جدید</span>
          </Link>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 md:grid-cols-4">
          <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]">
            <div className="artman-tabular text-2xl font-bold text-[var(--artman-ink)]">
              {(products?.length || 0).toLocaleString("fa-IR")}
            </div>
            <div className="mt-1 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
              کل محصولات
            </div>
          </div>
          <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]">
            <div className="artman-tabular text-2xl font-bold text-[var(--artman-status-delivered-fg)]">
              {(
                products?.filter((p: Product) => (p.stock ?? 0) > 0).length || 0
              ).toLocaleString("fa-IR")}
            </div>
            <div className="mt-1 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
              موجود در انبار
            </div>
          </div>
          <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]">
            <div className="artman-tabular text-2xl font-bold text-[var(--artman-gold-ink)]">
              {Math.max(0, categories.length - 1).toLocaleString("fa-IR")}
            </div>
            <div className="mt-1 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
              دسته‌بندی
            </div>
          </div>
          <div className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]">
            <div className="artman-tabular text-2xl font-bold text-[var(--artman-ink)]">
              {(filteredProducts?.length || 0).toLocaleString("fa-IR")}
            </div>
            <div className="mt-1 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
              نمایش داده شده
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="جستجو در محصولات (نام یا برند)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="min-h-[46px] w-full rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] px-4 py-2.5 pl-12 text-sm text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors placeholder:text-[var(--artman-ink-muted)]/80 focus:border-[var(--artman-gold)] focus:outline-none"
            />
            <div className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--artman-ink-muted)]">
              🔍
            </div>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="پاک کردن جستجو"
                className="absolute top-1/2 left-10 -translate-y-1/2 cursor-pointer text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
              >
                ✕
              </button>
            )}
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="min-h-[46px] rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] px-4 py-2.5 text-sm text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors focus:border-[var(--artman-gold)] focus:outline-none"
          >
            {categories.map((category: string) => (
              <option key={category} value={category}>
                {category === "all" ? "همه دسته‌بندی‌ها" : category}
              </option>
            ))}
          </select>
        </div>

        {!filteredProducts || filteredProducts.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[var(--artman-sand-strong)] bg-[var(--artman-card)] p-10 text-center shadow-[var(--artman-shadow-soft)]">
            <h3 className="mb-2 text-lg font-semibold text-[var(--artman-ink)]">
              محصولی یافت نشد
            </h3>
            <p className="mb-6 text-sm text-[var(--artman-ink-muted)]">
              {searchTerm || selectedCategory !== "all"
                ? "هیچ محصولی با فیلترهای انتخاب شده مطابقت ندارد."
                : "هنوز هیچ محصولی اضافه نکرده‌اید."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/admin/products/new"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                <span>+</span>
                <span>افزودن اولین محصول</span>
              </Link>
              {(searchTerm || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedCategory("all");
                  }}
                  className="min-h-[44px] cursor-pointer rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)]"
                >
                  حذف فیلترها
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {(searchTerm || selectedCategory !== "all") && (
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
                <span>فیلترها:</span>
                {searchTerm && (
                  <span className="rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 font-medium text-[var(--artman-gold-ink)]">
                    {`جستجو: "${searchTerm}"`}
                  </span>
                )}
                {selectedCategory !== "all" && (
                  <span className="rounded-full border border-[var(--artman-status-confirmed-border)] bg-[var(--artman-status-confirmed-bg)] px-3 py-1 font-medium text-[var(--artman-status-confirmed-fg)]">
                    {`دسته: "${selectedCategory}"`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedCategory("all");
                  }}
                  className="cursor-pointer font-semibold text-[var(--artman-status-danger-fg)] hover:underline underline-offset-4"
                >
                  حذف همه
                </button>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product: Product) => (
                <div
                  key={product.id}
                  className="group rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--artman-gold-border)] hover:shadow-[var(--artman-shadow-card)] sm:p-5"
                >
                  <div className="mb-4 aspect-square overflow-hidden rounded-[14px] bg-[var(--artman-media-bg)]">
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt={product.name}
                        width={300}
                        height={300}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        quality={75}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--artman-ink-muted)]">
                        بدون تصویر
                      </div>
                    )}
                  </div>

                  <div className="mb-4">
                    <h3 className="mb-1.5 line-clamp-2 text-base font-bold text-[var(--artman-ink)]">
                      {product.name}
                    </h3>
                    {product.brand && (
                      <p className="mb-2 line-clamp-1 text-xs text-[var(--artman-ink-muted)]">
                        {product.brand}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="artman-tabular text-sm font-bold text-[var(--artman-ink)]">
                        {product.price
                          ? `${product.price.toLocaleString("fa-IR")} تومان / جفت`
                          : "قیمت نامشخص"}
                      </span>
                      {product.stock !== undefined && (
                        <span
                          className="artman-tabular rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                          style={
                            product.stock > 0
                              ? {
                                  backgroundColor:
                                    "var(--artman-status-delivered-bg)",
                                  color: "var(--artman-status-delivered-fg)",
                                  borderColor:
                                    "var(--artman-status-delivered-border)",
                                }
                              : {
                                  backgroundColor:
                                    "var(--artman-status-danger-bg)",
                                  color: "var(--artman-status-danger-fg)",
                                  borderColor:
                                    "var(--artman-status-danger-border)",
                                }
                          }
                        >
                          {product.stock > 0
                            ? `${product.stock.toLocaleString("fa-IR")} کارتن`
                            : "ناموجود"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-3">
                    <span className="truncate rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-xs text-[var(--artman-ink-muted)]">
                      {product.category || "بدون دسته"}
                    </span>
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="inline-flex min-h-[38px] shrink-0 items-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--artman-gold-ink)] transition-colors hover:border-[var(--artman-gold)]"
                    >
                      ویرایش
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
