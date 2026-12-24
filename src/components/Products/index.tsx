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
import { motion, useReducedMotion } from "framer-motion";
import { loadGsapFlip, prefersReducedMotion } from "@/lib/gsap-motion";
import {
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  AlertTriangle,
  PackageOpen,
  Check,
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
  ARTMAN_EASE,
  SlideSheetMotion,
} from "@/components/artman/ArtmanMotion";
import {
  ArtmanButton,
  ArtmanCard,
  ArtmanEmptyState,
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
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false);
  const [useIoReveal, setUseIoReveal] = useState(false);
  const [hasUserFiltered, setHasUserFiltered] = useState(false);
  const reducedMotion = useReducedMotion() ?? false;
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
    captureFlipState();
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
      duration: 0.42,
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
            duration: 0.34,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
        ),
    });
  }, [filterKey]);

  // Progressive card reveal: native CSS view() on modern browsers,
  // lightweight IntersectionObserver fallback elsewhere. Never hides content on reduced motion.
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
      { rootMargin: "60px 0px", threshold: 0.02 },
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
          <div className="mb-6 h-12 w-full animate-pulse rounded-[16px] bg-[#F5F5F3]" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-2 sm:p-2.5"
              >
                <div className="aspect-[4/3] w-full animate-pulse rounded-[14px] bg-[#F5F5F3]" />
                <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-[#ECEBE5]" />
                <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[#F5F5F3]" />
                <div className="mt-4 h-11 w-full animate-pulse rounded-[14px] bg-[#ECEBE5]" />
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
      className="min-h-screen overflow-x-clip bg-[#FFFFFF] px-3 py-6 sm:px-6 sm:py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Suspense fallback={null}>
        <BrandQuerySync
          brandOptions={brandOptions}
          ready={activeProducts.length > 0}
          onApply={handleApplyBrandQuery}
        />
      </Suspense>
      <div className="mx-auto max-w-7xl">
        {/* Heading Row */}
        <header className="mb-5 flex flex-wrap items-end justify-between gap-2.5">
          <div className="min-w-0">
            <HeadingTag className="text-xl font-extrabold text-[#110F13] sm:text-2xl">
              کاتالوگ عمدهٔ آرتمان شوز
            </HeadingTag>
            <p className="mt-1 text-xs text-[#4B494E] sm:text-sm">
              انتخاب رنگ، سایزبندی متنوع و کارتن ۱۰ یا ۱۲ جفتی
            </p>
          </div>
          <p
            className="artman-tabular rounded-full border border-[#E4E3DE] bg-[#F5F5F3] px-3.5 py-1 text-xs font-semibold text-[#110F13]"
            style={{
              backgroundColor: "#F5F5F3",
              borderColor: "#E4E3DE",
              color: "#110F13",
            }}
          >
            {formatFaNumber(filteredShoes.length)} مدل
          </p>
        </header>

        {/* Clean Studio Filter Bar */}
        <div className="mb-5 space-y-3 sm:mb-6">
          {/* Search + Quick Available Toggle + Filter Drawer Trigger */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="relative min-w-0 flex-1 sm:max-w-md">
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
                className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] py-2.5 pr-10 pl-9 text-sm text-[#110F13] transition-colors placeholder:text-[#4B494E]/75 focus:border-[#110F13] focus:bg-[#FFFFFF] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجو"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#4B494E] hover:bg-[#E4E3DE]/60"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Quick "فقط موجود" pill visible on sm+ inline */}
            <button
              type="button"
              onClick={() => {
                captureFlipState();
                setOnlyAvailable((prev) => !prev);
              }}
              aria-pressed={onlyAvailable}
              className="hidden min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-[14px] border px-3.5 py-2 text-xs font-semibold transition-colors sm:inline-flex sm:text-sm"
              style={
                onlyAvailable
                  ? {
                      backgroundColor: "#110F13",
                      color: "#FFFFFF",
                      borderColor: "#110F13",
                    }
                  : {
                      backgroundColor: "#FFFFFF",
                      color: "#110F13",
                      borderColor: "#E4E3DE",
                    }
              }
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  onlyAvailable
                    ? "border-[#C9AF0F] bg-[#C9AF0F] text-[#110F13]"
                    : "border-[#D0CFC8] bg-[#F5F5F3]"
                }`}
              >
                {onlyAvailable && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              فقط موجود
            </button>

            {/* Filter Drawer Trigger */}
            <ArtmanButton
              variant={
                filtersDrawerOpen || activeDrawerFilterCount > 0
                  ? "dark"
                  : "outline"
              }
              size="md"
              onClick={() => setFiltersDrawerOpen(true)}
              aria-expanded={filtersDrawerOpen}
              aria-haspopup="dialog"
              className="shrink-0 gap-1.5 rounded-[14px] px-3 sm:ms-auto sm:px-4"
              style={
                filtersDrawerOpen || activeDrawerFilterCount > 0
                  ? {
                      backgroundColor: "#110F13",
                      color: "#FFFFFF",
                      borderColor: "#110F13",
                    }
                  : {
                      backgroundColor: "#FFFFFF",
                      color: "#110F13",
                      borderColor: "#E4E3DE",
                    }
              }
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold sm:text-sm">فیلتر</span>
              {activeDrawerFilterCount > 0 && (
                <span
                  className="artman-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold"
                  style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
                >
                  {formatFaNumber(activeDrawerFilterCount)}
                </span>
              )}
            </ArtmanButton>
          </div>

          {/* Horizontal Scrollable RTL Category Tabs with Gold Active Underline */}
          <div className="artman-scroll-x border-b border-[#E4E3DE]">
            <div
              role="tablist"
              aria-label="دسته‌بندی محصولات"
              className="flex items-center gap-1 sm:gap-2"
            >
              {categoryTabs.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      captureFlipState();
                      setSelectedCategory(cat);
                    }}
                    className={`relative min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap px-3 pb-2.5 pt-2 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                      active
                        ? "text-[#110F13]"
                        : "text-[#4B494E] hover:text-[#110F13]"
                    }`}
                  >
                    <span>{cat}</span>
                    {active && (
                      <motion.span
                        layoutId={
                          reducedMotion ? undefined : "artman-cat-gold-line"
                        }
                        aria-hidden="true"
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { duration: 0.28, ease: ARTMAN_EASE }
                        }
                        className="absolute right-1.5 bottom-0 left-1.5 h-[3px] rounded-full bg-[#C9AF0F]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Quick "فقط موجود" + Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                captureFlipState();
                setOnlyAvailable((prev) => !prev);
              }}
              aria-pressed={onlyAvailable}
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors sm:hidden"
              style={
                onlyAvailable
                  ? {
                      backgroundColor: "#110F13",
                      color: "#FFFFFF",
                      borderColor: "#110F13",
                    }
                  : {
                      backgroundColor: "#F5F5F3",
                      color: "#110F13",
                      borderColor: "#E4E3DE",
                    }
              }
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  onlyAvailable ? "bg-[#C9AF0F]" : "bg-[#B5B3AB]"
                }`}
              />
              فقط موجود
            </button>

            {selectedSubCategory !== "همه" && (
              <button
                type="button"
                onClick={() => {
                  captureFlipState();
                  setSelectedSubCategory("همه");
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-2.5 py-1 text-xs font-medium text-[#725E00]"
              >
                <span>زیرگروه: {selectedSubCategory}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {selectedBrand !== "همه" && (
              <button
                type="button"
                onClick={() => {
                  captureFlipState();
                  setSelectedBrand("همه");
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-2.5 py-1 text-xs font-medium text-[#725E00]"
              >
                <span>برند: {selectedBrand}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#725E00] transition-colors hover:bg-[#FBF7DF]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                پاک کردن همه
              </button>
            )}
          </div>
        </div>

        {/* Full-Width Responsive Product Grid: 2-col mobile, 3-col tablet, 4-col wide desktop */}
        <div className="min-w-0">
          {filteredShoes.length > 0 ? (
            <div
              ref={gridRef}
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4"
            >
              {filteredShoes.map((shoe) => (
                <div
                  key={shoe.id}
                  data-product-card
                  data-flip-id={`shoe-${shoe.id}`}
                  className={`min-w-0 ${
                    hasUserFiltered || reducedMotion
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

      {/* Accessible Slide-Up Filter Drawer (Esc + backdrop dismiss) */}
      <SlideSheetMotion
        open={filtersDrawerOpen}
        onClose={() => setFiltersDrawerOpen(false)}
        side="bottom"
        ariaLabel="فیلترهای پیشرفته کاتالوگ"
        panelClassName="mx-auto max-w-2xl px-4 pt-1 pb-5 sm:px-6 sm:pb-6"
      >
        <div dir="rtl" className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#E4E3DE] pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 text-[#110F13]"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[#110F13]">
                فیلترهای پیشرفته
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(false)}
              aria-label="بستن فیلترها"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E4E3DE] bg-[#F5F5F3] text-[#110F13] transition-colors hover:bg-[#110F13] hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#110F13]">
              گروه
            </span>
            <div className="flex flex-wrap gap-2">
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
                    className="min-h-[40px] cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: "#110F13",
                            color: "#FFFFFF",
                            borderColor: "#110F13",
                          }
                        : {
                            backgroundColor: "#F5F5F3",
                            color: "#110F13",
                            borderColor: "#E4E3DE",
                          }
                    }
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#110F13]">
              زیرگروه
            </span>
            <div className="flex flex-wrap gap-2">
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
                    className="min-h-[40px] cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: "#110F13",
                            color: "#FFFFFF",
                            borderColor: "#110F13",
                          }
                        : {
                            backgroundColor: "#F5F5F3",
                            color: "#110F13",
                            borderColor: "#E4E3DE",
                          }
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
              id="drawer-brand-filter"
              label="برند"
              value={selectedBrand}
              onChange={(e) => {
                captureFlipState();
                setSelectedBrand(e.target.value);
              }}
            >
              {brandOptions.map((brand) => (
                <option key={brand} value={brand}>
                  {brand === "همه" ? "همه برندها" : brand}
                </option>
              ))}
            </ArtmanSelect>
          )}

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] px-4 py-2.5">
            <span className="text-sm font-semibold text-[#110F13]">
              فقط مدل‌های قابل سفارش (موجود)
            </span>
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => {
                captureFlipState();
                setOnlyAvailable(e.target.checked);
              }}
              className="h-5 w-5 rounded accent-[#110F13]"
            />
          </label>

          <div className="flex items-center gap-2.5 border-t border-[#E4E3DE] pt-4">
            {hasActiveFilters && (
              <ArtmanButton
                variant="outline"
                onClick={clearFilters}
                className="shrink-0 px-4"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                پاک کردن
              </ArtmanButton>
            )}
            <ArtmanButton
              fullWidth
              onClick={() => setFiltersDrawerOpen(false)}
              style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
            >
              نمایش {formatFaNumber(filteredShoes.length)} مدل
            </ArtmanButton>
          </div>
        </div>
      </SlideSheetMotion>
    </section>
  );
};

export default Shoes;
