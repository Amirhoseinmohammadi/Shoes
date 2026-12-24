"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  PREVIEW_CATEGORIES,
  Product,
  formatFaNumber,
  formatToman,
  getCartonPrice,
  getCartonRangeText,
} from "../mock-data";
import { ArtmanBadge, ArtmanButton, ArtmanCard, EmptyState, ProductImage } from "../ui";
import { getFirstAvailableVariant, isProductAvailable, isVariantAvailable } from "./cart-storage";

type CapacityFilter = "ALL" | "10" | "12";

interface CatalogViewProps {
  products: Product[];
  onSelectProduct: (productId: string) => void;
}

export function CatalogView({ products, onSelectProduct }: CatalogViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("همه");
  const [selectedCapacity, setSelectedCapacity] = useState<CapacityFilter>("ALL");
  const [selectedBrand, setSelectedBrand] = useState<string>("ALL");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const brands = useMemo(() => {
    const unique = new Set(products.map((p) => p.brand));
    return ["ALL", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      if (selectedCategory !== "همه" && product.category !== selectedCategory) {
        return false;
      }

      if (selectedBrand !== "ALL" && product.brand !== selectedBrand) {
        return false;
      }

      if (selectedCapacity !== "ALL") {
        const target = Number(selectedCapacity);
        const matchesCap = product.variants.some((v) =>
          v.cartons.some((c) => c.capacity === target),
        );
        if (!matchesCap) return false;
      }

      if (onlyAvailable && !isProductAvailable(product)) {
        return false;
      }

      if (q) {
        const haystack = [
          product.name,
          product.brand,
          product.category,
          product.subCategory,
          ...product.variants.map((v) => v.color),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [products, searchQuery, selectedCategory, selectedBrand, selectedCapacity, onlyAvailable]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "همه" ||
    selectedCapacity !== "ALL" ||
    selectedBrand !== "ALL" ||
    onlyAvailable;

  const activeFilterCount =
    (selectedCategory !== "همه" ? 1 : 0) +
    (selectedCapacity !== "ALL" ? 1 : 0) +
    (selectedBrand !== "ALL" ? 1 : 0) +
    (onlyAvailable ? 1 : 0);

  function clearFilters() {
    setSearchQuery("");
    setSelectedCategory("همه");
    setSelectedCapacity("ALL");
    setSelectedBrand("ALL");
    setOnlyAvailable(false);
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 lg:gap-6">
      {/* Compact Editorial Intro Lead */}
      <section className="rounded-[20px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ArtmanBadge label="فروش عمده کارتنی" tone="forest" />
              <span className="text-xs text-[var(--artman-ink-muted)]">
                هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی)
              </span>
            </div>
            <h1 className="text-lg font-bold text-[var(--artman-ink)] sm:text-2xl">
              مدل‌های آمادهٔ سفارش آرتمن شوز
            </h1>
            <p className="max-w-2xl text-xs leading-6 text-[var(--artman-ink-muted)] sm:text-sm">
              ابتدا مدل را انتخاب کنید، سپس رنگ و تعداد کارتن را مشخص کرده و پیش‌فاکتور را
              مرور نمایید.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ArtmanButton
              variant="primary"
              size="md"
              onClick={() => onSelectProduct("jordan")}
            >
              سفارش سریع جردن (۱۲ جفتی)
            </ArtmanButton>
          </div>
        </div>
      </section>

      {/* Mobile Search + Horizontal Category Chips + Collapsible Filters */}
      <div className="flex w-full min-w-0 flex-col gap-3 lg:hidden">
        <div className="flex w-full min-w-0 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی مدل، برند یا رنگ..."
              aria-label="جستجو در مدل‌ها"
              className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] pr-9 pl-3 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[14px] border px-3 text-xs font-medium transition-colors ${
              mobileFiltersOpen || activeFilterCount > 0
                ? "border-[var(--artman-forest)] bg-[var(--artman-forest-soft)] text-[var(--artman-forest)]"
                : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)]"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>فیلتر</span>
            {activeFilterCount > 0 && (
              <span className="artman-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--artman-forest)] px-1 text-[11px] font-semibold text-[#FCFAF4]">
                {formatFaNumber(activeFilterCount)}
              </span>
            )}
          </button>
        </div>

        {/* Horizontal scrollable category chips — zero page overflow */}
        <div
          className="artman-scroll-x flex w-full min-w-0 items-center gap-2 pb-1"
          role="group"
          aria-label="دسته‌بندی مدل‌ها"
        >
          {PREVIEW_CATEGORIES.map((category) => {
            const selected = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-4 text-xs font-medium transition-colors ${
                  selected
                    ? "border-[var(--artman-forest)] bg-[var(--artman-forest)] text-[#FCFAF4]"
                    : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {mobileFiltersOpen && (
          <ArtmanCard tone="ivory" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--artman-ink)]">
                فیلترهای پیشرفته
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="بستن فیلترها"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--artman-ink-muted)] hover:bg-[var(--artman-sand-soft)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <FilterControls
              idPrefix="mobile"
              brands={brands}
              selectedCapacity={selectedCapacity}
              selectedBrand={selectedBrand}
              onlyAvailable={onlyAvailable}
              hasActiveFilters={hasActiveFilters}
              onCapacityChange={setSelectedCapacity}
              onBrandChange={setSelectedBrand}
              onOnlyAvailableChange={setOnlyAvailable}
              onClear={clearFilters}
            />
          </ArtmanCard>
        )}
      </div>

      {/* Main Split: Desktop RTL Filter Rail (Right / Start) + Product Grid (Left / End) */}
      <div className="grid w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start">
        {/* Desktop Filter Rail */}
        <aside className="hidden lg:sticky lg:top-20 lg:block" aria-label="فیلترهای کاتالوگ">
          <ArtmanCard tone="ivory" className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--artman-ink)]">فیلتر مدل‌ها</h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] px-2 text-xs font-medium text-[var(--artman-forest)] hover:bg-[var(--artman-forest-soft)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>پاک‌کردن</span>
                </button>
              )}
            </div>

            {/* Search */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="catalog-search-desktop"
                className="text-xs font-semibold text-[var(--artman-ink-muted)]"
              >
                جستجو
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="catalog-search-desktop"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="نام مدل، برند یا رنگ..."
                  className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] pr-9 pl-3 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[var(--artman-ink-muted)]">
                دسته‌بندی
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="دسته‌بندی">
                {PREVIEW_CATEGORIES.map((category) => {
                  const selected = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedCategory(category)}
                      className={`min-h-[40px] cursor-pointer rounded-full border px-3.5 text-xs font-medium transition-colors ${
                        selected
                          ? "border-[var(--artman-forest)] bg-[var(--artman-forest)] text-[#FCFAF4]"
                          : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>

            <FilterControls
              idPrefix="desktop"
              brands={brands}
              selectedCapacity={selectedCapacity}
              selectedBrand={selectedBrand}
              onlyAvailable={onlyAvailable}
              hasActiveFilters={hasActiveFilters}
              onCapacityChange={setSelectedCapacity}
              onBrandChange={setSelectedBrand}
              onOnlyAvailableChange={setOnlyAvailable}
              onClear={clearFilters}
              hideDesktopClearTop
            />
          </ArtmanCard>
        </aside>

        {/* Results Header + Product Grid */}
        <section className="flex w-full min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="artman-tabular text-xs font-medium text-[var(--artman-ink-muted)] sm:text-sm">
              نمایش{" "}
              <strong className="font-semibold text-[var(--artman-ink)]">
                {formatFaNumber(filteredProducts.length)}
              </strong>{" "}
              مدل از {formatFaNumber(products.length)} مدل
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] px-2.5 text-xs font-medium text-[var(--artman-forest)] hover:bg-[var(--artman-forest-soft)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پاک‌کردن فیلترها</span>
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" aria-hidden="true" />}
              title="مدلی با این فیلترها پیدا نشد"
              description="عبارت جستجو را تغییر دهید یا فیلترهای فعال را پاک کنید تا همه مدل‌های آماده سفارش نمایش داده شوند."
              action={
                <ArtmanButton variant="outline" onClick={clearFilters}>
                  نمایش همه مدل‌ها
                </ArtmanButton>
              }
            />
          ) : (
            <div className="grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={() => onSelectProduct(product.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function FilterControls({
  idPrefix,
  brands,
  selectedCapacity,
  selectedBrand,
  onlyAvailable,
  hasActiveFilters,
  onCapacityChange,
  onBrandChange,
  onOnlyAvailableChange,
  onClear,
  hideDesktopClearTop = false,
}: {
  idPrefix: string;
  brands: string[];
  selectedCapacity: CapacityFilter;
  selectedBrand: string;
  onlyAvailable: boolean;
  hasActiveFilters: boolean;
  onCapacityChange: (cap: CapacityFilter) => void;
  onBrandChange: (brand: string) => void;
  onOnlyAvailableChange: (val: boolean) => void;
  onClear: () => void;
  hideDesktopClearTop?: boolean;
}) {
  const brandSelectId = `catalog-brand-select-${idPrefix}`;
  const capacityOptions: Array<{ value: CapacityFilter; label: string }> = [
    { value: "ALL", label: "همه" },
    { value: "10", label: "۱۰ جفتی" },
    { value: "12", label: "۱۲ جفتی" },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Carton Capacity */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-[var(--artman-ink-muted)]">
          تعداد جفت در کارتن
        </span>
        <div
          className="grid grid-cols-3 gap-1.5"
          role="group"
          aria-label="فیلتر ظرفیت کارتن"
        >
          {capacityOptions.map((opt) => {
            const selected = selectedCapacity === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onCapacityChange(opt.value)}
                className={`min-h-[44px] cursor-pointer rounded-[12px] border px-2 text-xs font-medium transition-colors ${
                  selected
                    ? "border-[var(--artman-forest)] bg-[var(--artman-forest)] text-[#FCFAF4]"
                    : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={brandSelectId}
          className="text-xs font-semibold text-[var(--artman-ink-muted)]"
        >
          برند
        </label>
        <select
          id={brandSelectId}
          value={selectedBrand}
          onChange={(e) => onBrandChange(e.target.value)}
          className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] px-3 text-sm text-[var(--artman-ink)]"
        >
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand === "ALL" ? "همه برندها" : brand}
            </option>
          ))}
        </select>
      </div>

      {/* Only Available Toggle */}
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] px-3.5 py-2">
        <span className="text-sm font-medium text-[var(--artman-ink)]">فقط موجود</span>
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => onOnlyAvailableChange(e.target.checked)}
          className="h-5 w-5 accent-[var(--artman-forest)]"
        />
      </label>

      {hasActiveFilters && !hideDesktopClearTop && (
        <ArtmanButton variant="outline" fullWidth onClick={onClear}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>پاک‌کردن همه فیلترها</span>
        </ArtmanButton>
      )}
    </div>
  );
}

function ProductCard({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: () => void;
}) {
  const defaultVariant = getFirstAvailableVariant(product);
  const available = isProductAvailable(product);
  const carton = defaultVariant.cartons[0];
  const capacity = carton?.capacity ?? 10;
  const cartonPrice = getCartonPrice(product.pairPrice, capacity);
  const availableColorsCount = product.variants.filter(isVariantAvailable).length;
  const primaryImage = defaultVariant.images[0] ?? null;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex h-full w-full min-w-0 cursor-pointer flex-col items-stretch overflow-hidden rounded-[16px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-2 text-right shadow-[var(--artman-shadow-soft)] transition-all hover:border-[var(--artman-forest-border)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 sm:rounded-[18px] sm:p-3"
    >
      <div className="relative w-full min-w-0">
        <ProductImage
          key={primaryImage ?? `no-img-${product.id}`}
          src={primaryImage}
          alt={`${product.name} - ${defaultVariant.color}`}
          aspectClass="aspect-[4/3]"
          priority={product.isFeatured}
          badge={
            !available ? (
              <ArtmanBadge label="ناموجود" tone="danger" />
            ) : (
              <ArtmanBadge
                label={`${formatFaNumber(capacity)} جفتی`}
                tone="sand"
                className="px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-xs"
              />
            )
          }
        />
      </div>

      <div className="flex w-full flex-1 min-w-0 flex-col gap-1.5 pt-2.5 text-right sm:gap-2 sm:pt-3">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--artman-ink-muted)] sm:text-xs">
          <span className="truncate font-medium">{product.brand}</span>
          <span className="shrink-0">{product.category}</span>
        </div>

        <h3 className="min-w-0 break-words text-xs font-bold leading-5 text-[var(--artman-ink)] group-hover:text-[var(--artman-forest)] sm:text-sm sm:leading-6">
          {product.name}
        </h3>

        {/* Color Dots + Size Range */}
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <div className="flex items-center -space-x-1 space-x-reverse" aria-hidden="true">
            {product.variants.slice(0, 5).map((variant) => {
              const varOk = isVariantAvailable(variant);
              return (
                <span
                  key={variant.id}
                  title={`${variant.color}${varOk ? "" : " (ناموجود)"}`}
                  className={`inline-block h-3.5 w-3.5 rounded-full border border-[var(--artman-ivory-elevated)] ring-1 ring-[var(--artman-sand-strong)] sm:h-4 sm:w-4 ${
                    !varOk ? "opacity-45" : ""
                  }`}
                  style={{ backgroundColor: variant.swatch }}
                />
              );
            })}
          </div>
          <span className="artman-tabular text-[10px] text-[var(--artman-ink-muted)] sm:text-[11px]">
            {available
              ? `${formatFaNumber(availableColorsCount)} رنگ موجود`
              : "تمام رنگ‌ها ناموجود"}
          </span>
        </div>

        {carton && (
          <p className="artman-tabular text-[10px] text-[var(--artman-ink-muted)] sm:text-[11px]">
            {getCartonRangeText(carton.pairSizes)}
          </p>
        )}

        {/* Price pushed to card bottom */}
        <div className="mt-auto flex flex-col gap-0.5 border-t border-[var(--artman-sand-soft)] pt-2 artman-tabular">
          <span className="text-[13px] font-bold leading-tight text-[var(--artman-ink)] sm:text-base">
            {formatToman(cartonPrice)}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-x-1 text-[10px] text-[var(--artman-ink-muted)] sm:text-xs">
            <span>هر جفت {formatToman(product.pairPrice)}</span>
            {product.isSamplePrice && (
              <span className="font-medium text-[var(--artman-forest)]">قیمت نمونه</span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
