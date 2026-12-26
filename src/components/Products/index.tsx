"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  PackageOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import HomeProductCard from "@/components/Home/HomeProductCard";
import { SlideSheetMotion } from "@/components/artman/ArtmanMotion";
import { useApi } from "@/hooks/useApi";
import {
  getHomeVariantSnapshot,
  isHomeProductOrderable,
  normalizeProductListPayload,
  toFaDigits,
  type HomeProduct,
} from "@/lib/home-catalog";

interface ShoesProps {
  telegramUser?: unknown;
  initialProducts?: HomeProduct[];
  headingAs?: "h1" | "h2";
}

type SortOption = "newest" | "price-asc" | "price-desc";

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "newest", label: "جدیدترین" },
  { value: "price-asc", label: "ارزان‌ترین" },
  { value: "price-desc", label: "گران‌ترین" },
];

const BRAND_SLUG_ALIASES: Record<string, string> = {
  jordan: "جردن",
  lacoste: "لاگوست",
  dokhat: "دو خط",
  "do-khat": "دو خط",
  do_khat: "دو خط",
};

function BrandQuerySync({
  brandOptions,
  ready,
  onApply,
}: {
  brandOptions: string[];
  ready: boolean;
  onApply: (brand: string | null, search: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const rawBrand = searchParams.get("brand")?.trim() ?? "";
  const appliedRef = useRef<string>("");

  useEffect(() => {
    if (!rawBrand) {
      appliedRef.current = "";
      return;
    }
    if (!ready || appliedRef.current === rawBrand) return;
    appliedRef.current = rawBrand;

    const lower = rawBrand.toLowerCase();
    const exactMatch = brandOptions.find(
      (b) => b !== "همه" && b.toLowerCase() === lower,
    );
    if (exactMatch) {
      onApply(exactMatch, null);
      return;
    }

    const alias = BRAND_SLUG_ALIASES[lower];
    if (alias) {
      const aliasBrandMatch = brandOptions.find(
        (b) => b !== "همه" && b.includes(alias),
      );
      if (aliasBrandMatch) {
        onApply(aliasBrandMatch, null);
      } else {
        onApply(null, alias);
      }
      return;
    }

    onApply(null, rawBrand);
  }, [rawBrand, brandOptions, ready, onApply]);

  return null;
}

const Shoes = ({
  initialProducts,
  headingAs = "h1",
}: ShoesProps) => {
  const hasInitial = Array.isArray(initialProducts) && initialProducts.length > 0;
  const { data: shoes, error, isLoading, mutate } = useApi.useProducts(
    undefined,
    hasInitial
      ? {
          fallbackData: initialProducts,
          revalidateOnMount: false,
          revalidateIfStale: false,
        }
      : undefined,
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("همه");
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>("همه");
  const [selectedBrand, setSelectedBrand] = useState<string>("همه");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false);

  const productList: HomeProduct[] = useMemo(() => {
    const fetched = normalizeProductListPayload(shoes);
    if (fetched.length > 0) return fetched;
    return hasInitial ? initialProducts! : [];
  }, [shoes, hasInitial, initialProducts]);

  const activeProducts = useMemo(
    () => productList.filter((shoe) => shoe && shoe.isActive !== false),
    [productList],
  );

  // Build category and subcategory tabs strictly from non-empty real active products
  const categoryTabs = useMemo(() => {
    const present = Array.from(
      new Set(
        activeProducts
          .map((s) => s?.category?.trim())
          .filter((c): c is string => Boolean(c)),
      ),
    );
    return ["همه", ...present];
  }, [activeProducts]);

  const subCategoryTabs = useMemo(() => {
    const present = Array.from(
      new Set(
        activeProducts
          .map((s) => s?.subCategory?.trim())
          .filter((c): c is string => Boolean(c)),
      ),
    );
    return ["همه", ...present];
  }, [activeProducts]);

  const brandOptions = useMemo(() => {
    const brands = activeProducts
      .map((s) => (typeof s?.brand === "string" ? s.brand.trim() : ""))
      .filter(Boolean);
    return ["همه", ...Array.from(new Set(brands))];
  }, [activeProducts]);

  const handleApplyBrandQuery = useCallback(
    (brand: string | null, search: string | null) => {
      if (brand) {
        setSelectedBrand(brand);
        setSearchQuery("");
      } else if (search) {
        setSelectedBrand("همه");
        setSearchQuery(search);
      }
    },
    [],
  );

  const filteredShoes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = activeProducts.filter((shoe) => {
      const matchesName =
        !q ||
        shoe?.name?.toLowerCase().includes(q) ||
        shoe?.brand?.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === "همه" ||
        shoe?.category?.trim() === selectedCategory;
      const matchesSubCategory =
        selectedSubCategory === "همه" ||
        shoe?.subCategory?.trim() === selectedSubCategory;
      const matchesBrand =
        selectedBrand === "همه" || shoe?.brand?.trim() === selectedBrand;
      const matchesAvailability =
        !onlyAvailable || isHomeProductOrderable(shoe);
      return (
        matchesName &&
        matchesCategory &&
        matchesSubCategory &&
        matchesBrand &&
        matchesAvailability
      );
    });

    if (sortBy === "newest") return matched;

    return [...matched].sort((a, b) => {
      const priceA = getHomeVariantSnapshot(a).effectivePairPrice;
      const priceB = getHomeVariantSnapshot(b).effectivePairPrice;
      return sortBy === "price-asc" ? priceA - priceB : priceB - priceA;
    });
  }, [
    activeProducts,
    searchQuery,
    selectedCategory,
    selectedSubCategory,
    selectedBrand,
    onlyAvailable,
    sortBy,
  ]);

  const activeDrawerFilterCount =
    (selectedSubCategory !== "همه" ? 1 : 0) +
    (selectedBrand !== "همه" ? 1 : 0) +
    (onlyAvailable ? 1 : 0);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (selectedCategory !== "همه" ? 1 : 0) +
    activeDrawerFilterCount;

  const hasActiveFilters = activeFilterCount > 0;

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("همه");
    setSelectedSubCategory("همه");
    setSelectedBrand("همه");
    setOnlyAvailable(false);
    setSortBy("newest");
  };

  const showLoading = isLoading && !hasInitial;
  const showError = Boolean(error) && !hasInitial;
  const HeadingTag = headingAs;

  if (showLoading) {
    return (
      <section
        dir="rtl"
        className="min-h-screen w-full bg-[var(--artman-bg)] py-6 sm:py-8"
      >
        <div className="artman-home-container">
          <div className="mb-6 h-24 w-full animate-pulse rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)]" />
          <div className="mb-5 h-12 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex flex-col rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-2.5 sm:rounded-[28px] sm:p-4"
              >
                <div className="aspect-[1/0.9] w-full animate-pulse rounded-[18px] bg-[var(--artman-soft)] sm:aspect-[1/0.86] sm:rounded-[22px]" />
                <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-[var(--artman-sand)] sm:h-5" />
                <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[var(--artman-soft)]" />
                <div className="mt-4 h-6 w-1/2 animate-pulse rounded bg-[var(--artman-sand)]" />
                <div className="mt-3.5 h-11 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (showError) {
    return (
      <section
        dir="rtl"
        className="flex min-h-[70vh] w-full items-center justify-center bg-[var(--artman-bg)] py-10"
      >
        <div className="artman-home-container flex justify-center">
          <div className="flex w-full max-w-md flex-col items-center rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-[18px] font-black text-[var(--artman-ink)]">
              خطا در بارگذاری محصولات
            </h2>
            <p className="mt-1.5 text-[14px] leading-7 text-[var(--artman-ink-muted)]">
              مشکلی در دریافت فهرست محصولات پیش آمد. لطفاً دوباره تلاش کنید.
            </p>
            <button
              type="button"
              onClick={() => void mutate()}
              className="mt-5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--artman-charcoal)] px-6 text-[14px] font-bold text-[var(--artman-primary-ink)] transition-colors duration-200 hover:bg-[var(--artman-charcoal-soft)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      dir="rtl"
      className="min-h-screen w-full bg-[var(--artman-bg)] py-5 sm:py-8"
    >
      <Suspense fallback={null}>
        <BrandQuerySync
          brandOptions={brandOptions}
          ready={activeProducts.length > 0}
          onApply={handleApplyBrandQuery}
        />
      </Suspense>

      <div className="artman-home-container">
        {/* Catalog Header Card */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 py-5 sm:mb-6 sm:rounded-[28px] sm:px-7 sm:py-6">
          <div className="min-w-0">
            <HeadingTag className="text-[22px] leading-tight font-black text-[var(--artman-ink)] sm:text-[30px]">
              کاتالوگ عمدهٔ آرتمن شوز
            </HeadingTag>
            <p className="mt-1.5 text-[13px] leading-6 text-[var(--artman-ink-muted)] sm:text-[15px]">
              هر کارتن یک رنگ، با سایزبندی متنوع — ۱۰ یا ۱۲ جفتی
            </p>
          </div>

          <span className="inline-flex min-h-[36px] shrink-0 items-center rounded-full bg-[var(--artman-btn-bg)] px-4 text-[13px] font-extrabold text-[var(--artman-btn-fg)] tabular-nums">
            {toFaDigits(filteredShoes.length)} مدل
          </span>
        </header>

        {/* Controls Panel */}
        <div className="mb-5 space-y-3 sm:mb-6">
          {/* Search + Sort + Available + Filter Drawer */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="relative min-w-0 flex-1 basis-[200px]">
              <Search
                className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="جستجو بین محصولات و برندها"
                placeholder="جستجوی مدل یا برند..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[44px] w-full min-w-0 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] py-2.5 pr-11 pl-10 text-[14px] text-[var(--artman-ink)] transition-colors placeholder:text-[var(--artman-ink-muted)] focus:border-[var(--artman-focus-ring)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجو"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 left-1.5 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Client-side Sort Select */}
            <div className="relative min-w-0 shrink-0">
              <ArrowUpDown
                className="pointer-events-none absolute top-1/2 right-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <select
                aria-label="مرتب‌سازی محصولات"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="min-h-[44px] cursor-pointer appearance-none rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] py-2 pr-9 pl-7 text-[13px] font-bold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus:border-[var(--artman-focus-ring)] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick "فقط موجود" Pill (sm+) */}
            <button
              type="button"
              onClick={() => setOnlyAvailable((prev) => !prev)}
              aria-pressed={onlyAvailable}
              className={`hidden min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors duration-200 sm:inline-flex ${
                onlyAvailable
                  ? "border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                  : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:bg-[var(--artman-soft)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 items-center justify-center rounded-full ${
                  onlyAvailable
                    ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                    : "border border-[var(--artman-ink-muted)] opacity-60"
                }`}
              >
                {onlyAvailable && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              <span>فقط موجود</span>
            </button>

            {/* Filter Drawer Trigger */}
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(true)}
              aria-expanded={filtersDrawerOpen}
              aria-haspopup="dialog"
              className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-colors duration-200 ${
                filtersDrawerOpen || activeDrawerFilterCount > 0
                  ? "border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                  : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:bg-[var(--artman-soft)]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>فیلتر</span>
              {activeDrawerFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-1 text-[11px] font-black text-[var(--artman-btn-fg)] tabular-nums">
                  {toFaDigits(activeDrawerFilterCount)}
                </span>
              )}
            </button>
          </div>

          {/* Horizontal Scrollable Category Pills (real non-empty categories only) */}
          {categoryTabs.length > 1 && (
            <div
              role="tablist"
              aria-label="دسته‌بندی محصولات"
              className="artman-scroll-x flex items-center gap-2 pb-1"
            >
              {categoryTabs.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-5 text-[13px] font-bold transition-colors duration-200 sm:text-[14px] ${
                      active
                        ? "border-[var(--artman-btn-bg)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                        : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:bg-[var(--artman-soft)]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Mobile Quick "فقط موجود" + Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyAvailable((prev) => !prev)}
              aria-pressed={onlyAvailable}
              className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors sm:hidden ${
                onlyAvailable
                  ? "border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                  : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 items-center justify-center rounded-full ${
                  onlyAvailable
                    ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                    : "border border-[var(--artman-ink-muted)] opacity-60"
                }`}
              >
                {onlyAvailable && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              <span>فقط موجود</span>
            </button>

            {selectedSubCategory !== "همه" && (
              <button
                type="button"
                onClick={() => setSelectedSubCategory("همه")}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 text-[12px] font-bold text-[var(--artman-ink)]"
              >
                <span>زیرگروه: {selectedSubCategory}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {selectedBrand !== "همه" && (
              <button
                type="button"
                onClick={() => setSelectedBrand("همه")}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 text-[12px] font-bold text-[var(--artman-ink)]"
              >
                <span>برند: {selectedBrand}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-3.5 text-[12px] font-bold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پاک کردن همه</span>
              </button>
            )}
          </div>
        </div>

        {/* Product Grid: 2-col mobile (even at 360px), 3-col desktop — unified HomeProductCard */}
        <div className="min-w-0">
          {filteredShoes.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5">
              {filteredShoes.map((shoe, index) => (
                <HomeProductCard
                  key={shoe.id}
                  product={shoe}
                  index={index}
                  showColorSwatches
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]">
                <PackageOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-[18px] font-black text-[var(--artman-ink)]">
                محصولی یافت نشد
              </h3>
              <p className="mt-1.5 max-w-md text-[14px] leading-7 text-[var(--artman-ink-muted)]">
                {hasActiveFilters
                  ? "هیچ محصولی با فیلترهای انتخاب‌شده پیدا نشد. می‌توانید فیلترها را پاک کنید."
                  : "در حال حاضر محصولی در کاتالوگ ثبت نشده است."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-6 text-[14px] font-extrabold text-[var(--artman-btn-fg)] transition-colors duration-200 hover:bg-[var(--artman-btn-hover)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>پاک کردن فیلترها</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Accessible Slide-Up Filter Drawer (Esc + backdrop dismiss) */}
      <SlideSheetMotion
        open={filtersDrawerOpen}
        onClose={() => setFiltersDrawerOpen(false)}
        side="bottom"
        ariaLabel="فیلترهای پیشرفته کاتالوگ"
        panelClassName="mx-auto max-w-2xl px-4 pt-1 pb-5 sm:px-6 sm:pb-6"
      >
        <div dir="rtl" className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--artman-border)] pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 text-[var(--artman-ink)]"
                aria-hidden="true"
              />
              <h2 className="text-[16px] font-black text-[var(--artman-ink)]">
                فیلترهای پیشرفته
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(false)}
              aria-label="بستن فیلترها"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {categoryTabs.length > 1 && (
            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--artman-ink)]">
                گروه
              </span>
              <div className="flex flex-wrap gap-2">
                {categoryTabs.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      aria-pressed={active}
                      className={`min-h-[44px] cursor-pointer rounded-full border px-4 py-1.5 text-[13px] font-bold transition-colors ${
                        active
                          ? "border-[var(--artman-btn-bg)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                          : "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {subCategoryTabs.length > 1 && (
            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--artman-ink)]">
                زیرگروه
              </span>
              <div className="flex flex-wrap gap-2">
                {subCategoryTabs.map((sub) => {
                  const active = selectedSubCategory === sub;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubCategory(sub)}
                      aria-pressed={active}
                      className={`min-h-[44px] cursor-pointer rounded-full border px-4 py-1.5 text-[13px] font-bold transition-colors ${
                        active
                          ? "border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                          : "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]"
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {brandOptions.length > 2 && (
            <div className="space-y-2">
              <label
                htmlFor="drawer-brand-filter"
                className="block text-[14px] font-bold text-[var(--artman-ink)]"
              >
                برند
              </label>
              <select
                id="drawer-brand-filter"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 text-[14px] font-medium text-[var(--artman-ink)] focus:border-[var(--artman-focus-ring)] focus:outline-none"
              >
                {brandOptions.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand === "همه" ? "همه برندها" : brand}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 py-2.5">
            <span className="text-[14px] font-bold text-[var(--artman-ink)]">
              فقط مدل‌های قابل سفارش (موجود)
            </span>
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="h-5 w-5 rounded accent-[var(--artman-charcoal)]"
            />
          </label>

          <div className="flex items-center gap-2.5 border-t border-[var(--artman-border)] pt-4">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 text-[13px] font-bold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>پاک کردن</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(false)}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-[var(--artman-charcoal)] px-6 text-[14px] font-bold text-[var(--artman-primary-ink)] transition-colors hover:bg-[var(--artman-charcoal-soft)]"
            >
              نمایش {toFaDigits(filteredShoes.length)} مدل
            </button>
          </div>
        </div>
      </SlideSheetMotion>
    </section>
  );
};

export default Shoes;
