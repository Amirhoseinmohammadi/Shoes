"use client";

import { useState, useMemo } from "react";
import SingleShoe from "./SingleShoe";
import { useApi } from "@/hooks/useApi";
import { SRS_CATEGORIES, SRS_SUBCATEGORIES } from "@/lib/pricing";
import {
  MagnifyingGlassIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  FaceFrownIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

interface ShoesProps {
  telegramUser?: any;
}

const Shoes = ({ telegramUser }: ShoesProps) => {
  const { data: shoes, error, isLoading } = useApi.useProducts();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("همه");
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>("همه");

  const productList: any[] = useMemo(
    () =>
      Array.isArray(shoes)
        ? shoes
        : Array.isArray((shoes as any)?.data)
          ? (shoes as any).data
          : Array.isArray((shoes as any)?.products)
            ? (shoes as any).products
            : [],
    [shoes],
  );

  const categoryTabs = useMemo(() => {
    const extras = productList
      .map((s) => s?.category)
      .filter((c): c is string => Boolean(c && !SRS_CATEGORIES.includes(c)));
    return ["همه", ...SRS_CATEGORIES, ...Array.from(new Set(extras))];
  }, [productList]);

  const subCategoryTabs = useMemo(() => {
    const extras = productList
      .map((s) => s?.subCategory)
      .filter((c): c is string => Boolean(c && !SRS_SUBCATEGORIES.includes(c)));
    return ["همه", ...SRS_SUBCATEGORIES, ...Array.from(new Set(extras))];
  }, [productList]);

  const filteredShoes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return productList.filter((shoe: any) => {
      if (shoe?.isActive === false) return false;
      const matchesName =
        !q ||
        shoe?.name?.toLowerCase().includes(q) ||
        shoe?.brand?.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === "همه" || shoe?.category === selectedCategory;
      const matchesSubCategory =
        selectedSubCategory === "همه" ||
        shoe?.subCategory === selectedSubCategory;
      return matchesName && matchesCategory && matchesSubCategory;
    });
  }, [productList, searchQuery, selectedCategory, selectedSubCategory]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== "همه" ||
    selectedSubCategory !== "همه";

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("همه");
    setSelectedSubCategory("همه");
  };

  if (isLoading) {
    return (
      <section className="min-h-screen bg-gray-100 py-10 dark:bg-[#101113]">
        <div className="container mx-auto px-4">
          <div className="mb-10 h-14 w-full animate-pulse rounded-2xl bg-gray-200 dark:bg-[#1c1e21]" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-2xl bg-white p-4 shadow-md dark:bg-[#1c1e21]"
              >
                <div className="aspect-square w-full animate-pulse rounded-xl bg-gray-200 dark:bg-[#141518]" />
                <div className="mt-4 h-4 w-3/4 animate-pulse rounded-md bg-gray-200 dark:bg-[#141518]" />
                <div className="mt-2 h-3 w-1/2 animate-pulse rounded-md bg-gray-200 dark:bg-[#141518]" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex min-h-screen items-center justify-center bg-gray-100 p-6 dark:bg-[#101113]">
        <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-2xl dark:bg-[#1c1e21]">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-500/20">
            <ExclamationTriangleIcon className="h-10 w-10 text-red-400" />
          </div>
          <h3 className="mb-3 text-2xl font-bold text-gray-900 dark:text-white">
            خطا در بارگذاری محصولات
          </h3>
          <p className="mb-8 text-gray-700 dark:text-[#afb1b8]">
            مشکلی در دریافت محصولات پیش آمد. لطفاً دوباره تلاش کنید.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 font-bold text-[#111111]"
          >
            <ArrowPathIcon className="h-5 w-5" />
            تلاش مجدد
          </button>
        </div>
      </section>
    );
  }

  return (
    <section dir="rtl" className="min-h-screen bg-gray-100 py-8 dark:bg-[#101113]">
      <div className="container mx-auto px-4">
        <div className="mb-5">
          <div className="relative mx-auto max-w-3xl">
            <MagnifyingGlassIcon className="absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-gray-500 dark:text-[#afb1b8]" />
            <input
              type="text"
              placeholder="جستجو بین محصولات و برندها..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-gray-300 bg-white py-3.5 pr-12 pl-10 text-sm text-gray-900 transition-all placeholder:text-gray-500 focus:border-lime-400 focus:outline-none dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white dark:placeholder:text-[#afb1b8]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="پاک کردن جستجو"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 left-3 -translate-y-1/2 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-[#afb1b8] dark:hover:bg-[#141518]"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Group & Sub-category Filters (F02) */}
        <div className="mx-auto mb-6 max-w-5xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-[#afb1b8]">
              گروه:
            </span>
            {categoryTabs.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={
                    active
                      ? { backgroundColor: "var(--brand-accent, #c4fa62)" }
                      : undefined
                  }
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "text-[#111111]"
                      : "border border-gray-300 bg-white text-gray-700 hover:border-lime-400 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#fafafa]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-[#afb1b8]">
              زیرگروه:
            </span>
            {subCategoryTabs.map((sub) => {
              const active = selectedSubCategory === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubCategory(sub)}
                  style={
                    active
                      ? { backgroundColor: "var(--brand-accent, #c4fa62)" }
                      : undefined
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "font-bold text-[#111111]"
                      : "border border-gray-200 bg-white text-gray-600 hover:border-lime-400 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#afb1b8]"
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </div>

        {filteredShoes.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {filteredShoes.map((shoe) => (
              <div key={shoe.id}>
                <SingleShoe shoe={shoe} telegramUser={telegramUser} />
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-lg text-center">
            <div className="rounded-3xl border border-gray-200 bg-white p-8 shadow-xl dark:border-[#34363a] dark:bg-[#1c1e21]">
              <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-gray-100 dark:bg-[#141518]">
                <FaceFrownIcon className="h-12 w-12 text-gray-400 dark:text-[#afb1b8]" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
                محصولی یافت نشد
              </h3>
              <p className="mb-6 text-sm text-gray-600 dark:text-[#afb1b8]">
                {hasActiveFilters
                  ? "هیچ محصولی با فیلترهای انتخاب‌شده یافت نشد."
                  : "هنوز هیچ محصولی اضافه نشده است."}
              </p>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-[#111111] transition hover:brightness-95"
                >
                  <XMarkIcon className="h-5 w-5" />
                  پاک کردن فیلترها
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Shoes;
