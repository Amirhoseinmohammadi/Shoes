"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadGsapFlip, prefersReducedMotion } from "@/lib/gsap-motion";
import {
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  AlertTriangle,
  PackageOpen,
} from "lucide-react";
import SingleShoe from "./SingleShoe";
import { useApi } from "@/hooks/useApi";
import {
  SRS_CATEGORIES,
  SRS_SUBCATEGORIES,
  canPurchaseVariantCarton,
} from "@/lib/pricing";
import { validMix } from "@/lib/cartons";
import {
  ArtmanButton,
  ArtmanCard,
  ArtmanEmptyState,
  ArtmanInput,
  ArtmanSelect,
  formatFaNumber,
} from "@/components/artman/ui";

interface ShoesProps {
  telegramUser?: any;
  initialProducts?: any[];
  headingAs?: "h1" | "h2";
}

const isProductOrderable = (shoe: any): boolean => {
  const variants: any[] = Array.isArray(shoe?.variants) ? shoe.variants : [];
  if (variants.length === 0) return false;
  return variants.some((v) => {
    const sizes: any[] = Array.isArray(v?.sizes) ? v.sizes : [];
    const validSizes = sizes.filter((s) => validMix(s?.pairSizes));
    if (validSizes.length === 0) return v?.availabilityStatus === "AVAILABLE";
    return validSizes.some(
      (s) => canPurchaseVariantCarton(v, Number(s?.stock) || 0, 1).allowed,
    );
  });
};

const Shoes = ({
  telegramUser,
  initialProducts,
  headingAs = "h1",
}: ShoesProps) => {
  const hasInitial = Array.isArray(initialProducts) && initialProducts.length > 0;
  const { data: shoes, error, isLoading } = useApi.useProducts(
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [useIoReveal, setUseIoReveal] = useState(false);
  const [hasUserFiltered, setHasUserFiltered] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<any>(null);
  const flipLibRef = useRef<Awaited<ReturnType<typeof loadGsapFlip>> | null>(
    null,
  );

  const captureFlipState = useCallback(() => {
    setHasUserFiltered(true);
    if (prefersReducedMotion() || !gridRef.current) return;
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length === 0) return;
    if (flipLibRef.current) {
      flipStateRef.current = flipLibRef.current.Flip.getState(cards);
    } else {
      void loadGsapFlip().then((lib) => {
        flipLibRef.current = lib;
      });
    }
  }, []);

  const productList: any[] = useMemo(() => {
    const fetched = Array.isArray(shoes)
      ? shoes
      : Array.isArray((shoes as any)?.data)
        ? (shoes as any).data
        : Array.isArray((shoes as any)?.products)
          ? (shoes as any).products
          : [];
    if (fetched.length > 0) return fetched;
    return hasInitial ? initialProducts! : [];
  }, [shoes, hasInitial, initialProducts]);

  const activeProducts = useMemo(
    () => productList.filter((shoe) => shoe?.isActive !== false),
    [productList],
  );

  const categoryTabs = useMemo(() => {
    const extras = activeProducts
      .map((s) => s?.category)
      .filter((c): c is string => Boolean(c && !SRS_CATEGORIES.includes(c)));
    return ["همه", ...SRS_CATEGORIES, ...Array.from(new Set(extras))];
  }, [activeProducts]);

  const subCategoryTabs = useMemo(() => {
    const extras = activeProducts
      .map((s) => s?.subCategory)
      .filter((c): c is string => Boolean(c && !SRS_SUBCATEGORIES.includes(c)));
    return ["همه", ...SRS_SUBCATEGORIES, ...Array.from(new Set(extras))];
  }, [activeProducts]);

  const brandOptions = useMemo(() => {
    const brands = activeProducts
      .map((s) => (typeof s?.brand === "string" ? s.brand.trim() : ""))
      .filter(Boolean);
    return ["همه", ...Array.from(new Set(brands))];
  }, [activeProducts]);

  const filteredShoes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((shoe: any) => {
      const matchesName =
        !q ||
        shoe?.name?.toLowerCase().includes(q) ||
        shoe?.brand?.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === "همه" || shoe?.category === selectedCategory;
      const matchesSubCategory =
        selectedSubCategory === "همه" ||
        shoe?.subCategory === selectedSubCategory;
      const matchesBrand =
        selectedBrand === "همه" || shoe?.brand?.trim() === selectedBrand;
      const matchesAvailability = !onlyAvailable || isProductOrderable(shoe);
      return (
        matchesName &&
        matchesCategory &&
        matchesSubCategory &&
        matchesBrand &&
        matchesAvailability
      );
    });
  }, [
    activeProducts,
    searchQuery,
    selectedCategory,
    selectedSubCategory,
    selectedBrand,
    onlyAvailable,
  ]);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (selectedCategory !== "همه" ? 1 : 0) +
    (selectedSubCategory !== "همه" ? 1 : 0) +
    (selectedBrand !== "همه" ? 1 : 0) +
    (onlyAvailable ? 1 : 0);

  const hasActiveFilters = activeFilterCount > 0;

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("همه");
    setSelectedSubCategory("همه");
    setSelectedBrand("همه");
    setOnlyAvailable(false);
  };

  const filterKey = `${selectedCategory}|${selectedSubCategory}|${selectedBrand}|${onlyAvailable ? 1 : 0}|${searchQuery.trim()}|${filteredShoes.length}`;

  // Play smooth GSAP Flip transition when filtering products
  useEffect(() => {
    const state = flipStateRef.current;
    const flipLib = flipLibRef.current;
    if (!state || !flipLib || !gridRef.current) return;
    flipStateRef.current = null;
    if (prefersReducedMotion()) return;

    flipLib.Flip.from(state, {
      duration: 0.45,
      ease: "power3.out",
      scale: true,
      stagger: 0.02,
      onEnter: (els) =>
        flipLib.gsap.fromTo(
          els,
          { opacity: 0, scale: 0.94, y: 12 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.38,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
        ),
    });
  }, [filterKey]);

  // Zero-reflow scroll reveal: native CSS view() on modern browsers,
  // lightweight IntersectionObserver fallback elsewhere.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const supportsNative =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");

    if (supportsNative) return;
    setUseIoReveal(true);

    const grid = gridRef.current;
    if (!grid) return;

    const cards = Array.from(
      grid.querySelectorAll<HTMLElement>("[data-product-card]"),
    );
    if (cards.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "40px 0px", threshold: 0.05 },
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [isLoading, error, filterKey]);

  const showLoading = isLoading && !hasInitial;
  const showError = Boolean(error) && !hasInitial;

  const HeadingTag = headingAs;

  if (showLoading) {
    return (
      <section
        dir="rtl"
        className="min-h-screen bg-[#FFFFFF] px-3 py-6 sm:px-6 sm:py-8"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 h-12 w-full animate-pulse rounded-[16px] bg-[#F6F6F5]" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-[18px] border border-[#E4E3DE] bg-[#FFFFFF] p-2.5 sm:p-3"
              >
                <div className="aspect-[4/3] w-full animate-pulse rounded-[12px] bg-[#F6F6F5]" />
                <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-[#ECEBE5]" />
                <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[#F6F6F5]" />
                <div className="mt-4 h-10 w-full animate-pulse rounded-[12px] bg-[#ECEBE5]" />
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
        className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4 py-10"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <ArtmanCard className="w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mb-2 text-lg font-bold text-[#110F13]">
            خطا در بارگذاری محصولات
          </h2>
          <p className="mb-6 text-sm text-[#4B494E]">
            مشکلی در دریافت فهرست محصولات پیش آمد. لطفاً دوباره تلاش کنید.
          </p>
          <ArtmanButton
            fullWidth
            onClick={() => window.location.reload()}
            style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            تلاش مجدد
          </ArtmanButton>
        </ArtmanCard>
      </section>
    );
  }

  return (
    <section
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[#FFFFFF] px-3 py-5 sm:px-6 sm:py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="mx-auto max-w-7xl">
        {/* Page Heading */}
        <header className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <HeadingTag className="text-xl font-bold text-[#110F13] sm:text-2xl">
              کاتالوگ عمده آرتمن
            </HeadingTag>
            <p className="mt-1 text-xs text-[#4B494E] sm:text-sm">
              انتخاب مدل، رنگ و ترکیب کارتن‌های ۱۰ و ۱۲ جفتی
            </p>
          </div>
          <p
            className="artman-tabular rounded-full border border-[#E4E3DE] bg-[#F6F6F5] px-3 py-1 text-xs font-medium text-[#110F13]"
            style={{ backgroundColor: "#F6F6F5", borderColor: "#E4E3DE", color: "#110F13" }}
          >
            {formatFaNumber(filteredShoes.length)} مدل
          </p>
        </header>

        {/* Mobile Compact Search + Filter Toggle + Category Chips */}
        <div className="mb-4 space-y-2.5 lg:hidden">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#4B494E]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="جستجو بین محصولات و برندها"
                placeholder="جستجوی مدل یا برند..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] py-2.5 pr-10 pl-9 text-sm text-[#110F13] placeholder:text-[#4B494E]/80"
                style={{ backgroundColor: "#FFFFFF", borderColor: "#E4E3DE", color: "#110F13" }}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجو"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#4B494E] hover:bg-[#F6F6F5]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <ArtmanButton
              variant={mobileFiltersOpen || activeFilterCount > 0 ? "dark" : "outline"}
              size="md"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="mobile-catalog-filters"
              className="shrink-0 gap-1.5 px-3"
              style={
                mobileFiltersOpen || activeFilterCount > 0
                  ? { backgroundColor: "#110F13", color: "#FFFFFF", borderColor: "#110F13" }
                  : { backgroundColor: "#FFFFFF", color: "#110F13", borderColor: "#E4E3DE" }
              }
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">فیلتر</span>
              {activeFilterCount > 0 && (
                <span
                  className="artman-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold"
                  style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
                >
                  {formatFaNumber(activeFilterCount)}
                </span>
              )}
            </ArtmanButton>
          </div>

          <div className="artman-scroll-x artman-tab-rail flex items-center gap-1.5 pb-1.5">
            {categoryTabs.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    captureFlipState();
                    setSelectedCategory(cat);
                  }}
                  aria-pressed={active}
                  className="min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors"
                  style={
                    active
                      ? { backgroundColor: "#110F13", color: "#FFFFFF", borderColor: "#110F13" }
                      : { backgroundColor: "#FFFFFF", color: "#110F13", borderColor: "#E4E3DE" }
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {mobileFiltersOpen && (
            <ArtmanCard tone="soft" className="space-y-3 p-3.5">
              <div id="mobile-catalog-filters" className="space-y-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#110F13]">
                    زیرگروه
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {subCategoryTabs.map((sub) => {
                      const active = selectedSubCategory === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            captureFlipState();
                            setSelectedSubCategory(sub);
                          }}
                          aria-pressed={active}
                          className="min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                          style={
                            active
                              ? { backgroundColor: "#110F13", color: "#FFFFFF", borderColor: "#110F13" }
                              : { backgroundColor: "#FFFFFF", color: "#110F13", borderColor: "#E4E3DE" }
                          }
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {brandOptions.length > 2 && (
                  <ArtmanSelect
                    id="mobile-brand-filter"
                    label="برند"
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                  >
                    {brandOptions.map((brand) => (
                      <option key={brand} value={brand}>
                        {brand === "همه" ? "همه برندها" : brand}
                      </option>
                    ))}
                  </ArtmanSelect>
                )}

                <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-3.5 py-2">
                  <span className="text-sm font-medium text-[#110F13]">
                    فقط مدل‌های قابل سفارش
                  </span>
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="h-5 w-5 rounded accent-[#110F13]"
                  />
                </label>

                <div className="flex items-center gap-2 pt-1">
                  {hasActiveFilters && (
                    <ArtmanButton
                      variant="outline"
                      fullWidth
                      onClick={clearFilters}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      پاک کردن فیلترها
                    </ArtmanButton>
                  )}
                  <ArtmanButton
                    variant="secondary"
                    fullWidth
                    onClick={() => setMobileFiltersOpen(false)}
                  >
                    بستن
                  </ArtmanButton>
                </div>
              </div>
            </ArtmanCard>
          )}
        </div>

        {/* Desktop RTL Filter Rail + Responsive Product Grid */}
        <div className="artman-catalog-workspace">
          <aside
            aria-label="فیلترهای کاتالوگ"
            className="sticky top-20 hidden lg:block"
          >
            <ArtmanCard tone="soft" className="space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E4E3DE] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#110F13]">
                  <SlidersHorizontal className="h-4 w-4 text-[#110F13]" aria-hidden="true" />
                  فیلترها
                </h2>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="cursor-pointer text-xs font-medium text-[#725E00] hover:underline"
                  >
                    پاک کردن همه
                  </button>
                )}
              </div>

              <div className="relative">
                <ArtmanInput
                  id="desktop-catalog-search"
                  label="جستجو"
                  type="search"
                  placeholder="نام مدل یا برند..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#110F13]">
                  گروه
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {categoryTabs.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          captureFlipState();
                          setSelectedCategory(cat);
                        }}
                        aria-pressed={active}
                        className="min-h-[36px] cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                        style={
                          active
                            ? { backgroundColor: "#110F13", color: "#FFFFFF", borderColor: "#110F13" }
                            : { backgroundColor: "#FFFFFF", color: "#110F13", borderColor: "#E4E3DE" }
                        }
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#110F13]">
                  زیرگروه
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {subCategoryTabs.map((sub) => {
                    const active = selectedSubCategory === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          captureFlipState();
                          setSelectedSubCategory(sub);
                        }}
                        aria-pressed={active}
                        className="min-h-[36px] cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                        style={
                          active
                            ? { backgroundColor: "#110F13", color: "#FFFFFF", borderColor: "#110F13" }
                            : { backgroundColor: "#FFFFFF", color: "#110F13", borderColor: "#E4E3DE" }
                        }
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>

              {brandOptions.length > 2 && (
                <ArtmanSelect
                  id="desktop-brand-filter"
                  label="برند"
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                >
                  {brandOptions.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand === "همه" ? "همه برندها" : brand}
                    </option>
                  ))}
                </ArtmanSelect>
              )}

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-3.5 py-2">
                <span className="text-sm font-medium text-[#110F13]">
                  فقط موجود
                </span>
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                  className="h-5 w-5 rounded accent-[#110F13]"
                />
              </label>

              {hasActiveFilters && (
                <ArtmanButton
                  variant="outline"
                  fullWidth
                  onClick={clearFilters}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  پاک کردن فیلترها
                </ArtmanButton>
              )}
            </ArtmanCard>
          </aside>

          <div className="min-w-0">
            {filteredShoes.length > 0 ? (
              <div
                ref={gridRef}
                className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-2 xl:grid-cols-3"
              >
                {filteredShoes.map((shoe) => (
                  <div
                    key={shoe.id}
                    data-product-card
                    data-flip-id={`shoe-${shoe.id}`}
                    className={`min-w-0 ${
                      hasUserFiltered
                        ? ""
                        : useIoReveal
                          ? "artman-scroll-reveal-io"
                          : "artman-scroll-reveal"
                    }`}
                  >
                    <SingleShoe shoe={shoe} telegramUser={telegramUser} />
                  </div>
                ))}
              </div>
            ) : (
              <ArtmanEmptyState
                icon={<PackageOpen className="h-6 w-6" aria-hidden="true" />}
                title="محصولی یافت نشد"
                description={
                  hasActiveFilters
                    ? "هیچ محصولی با فیلترهای انتخاب‌شده پیدا نشد. می‌توانید فیلترها را پاک کنید."
                    : "هنوز هیچ محصولی در کاتالوگ ثبت نشده است."
                }
                action={
                  hasActiveFilters ? (
                    <ArtmanButton onClick={clearFilters}>
                      <X className="h-4 w-4" aria-hidden="true" />
                      پاک کردن فیلترها
                    </ArtmanButton>
                  ) : undefined
                }
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Shoes;
