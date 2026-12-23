"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  AlertTriangle,
  Package,
} from "lucide-react";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";
import { useApi } from "@/hooks/useApi";
import { useCart } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  ArtmanEmptyState,
  COLOR_SWATCH_MAP,
  ProductImage,
  SizeMixTable,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
  getCartonRangeText,
  getCartonSummaryText,
} from "@/components/artman/ui";

const getBadgeTone = (
  status: VariantAvailabilityStatus,
): "forest" | "danger" | "pending" => {
  if (status === "OUT_OF_STOCK") return "danger";
  if (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") return "pending";
  return "forest";
};

export default function ProductPage() {
  const { id } = useParams();
  const productId = id ? parseInt(id as string, 10) : undefined;

  const { data: product, error, isLoading } = useApi.useProduct(productId!);
  const { addItem, loading: cartLoading } = useCart();
  const { showToast } = useToast();

  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [selectedSizeId, setSelectedSizeId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState<{
    cartons: number;
    pairs: number;
    color?: string;
  } | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const orderColRef = useRef<HTMLDivElement>(null);
  const addedBannerRef = useRef<HTMLDivElement>(null);
  const prevDisplayImageRef = useRef<string | null>(null);

  const variants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product],
  );
  const safeColorIndex =
    selectedColorIndex < variants.length ? selectedColorIndex : 0;
  const currentVariant = (variants[safeColorIndex] ?? null) as any;

  const availableSizes = useMemo(() => {
    const sizes: any[] = Array.isArray(currentVariant?.sizes)
      ? currentVariant.sizes
      : [];
    return sizes.filter((row: any) => validMix(row?.pairSizes));
  }, [currentVariant]);

  const images = useMemo(
    () =>
      currentVariant?.images?.map((i: any) => i.url).filter(Boolean) ||
      product?.images?.map((i: any) => i.url).filter(Boolean) ||
      [],
    [currentVariant, product],
  );

  const displayImage = images[currentImageIndex] || null;

  const productIdKey = product?.id ?? null;

  useEffect(() => {
    if (isLoading || !productIdKey || typeof window === "undefined") return;
    const col = orderColRef.current;
    if (!col) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    import("gsap").then(({ default: gsap }) => {
      if (cancelled || !orderColRef.current) return;
      const cards = orderColRef.current.querySelectorAll("[data-order-card]");
      if (cards.length > 0) {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.05,
            ease: "power2.out",
            clearProps: "transform,opacity",
          },
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isLoading, productIdKey]);

  useEffect(() => {
    if (!displayImage || typeof window === "undefined") return;
    if (prevDisplayImageRef.current === null) {
      prevDisplayImageRef.current = displayImage;
      return;
    }
    if (prevDisplayImageRef.current === displayImage) return;
    prevDisplayImageRef.current = displayImage;

    const img = galleryRef.current?.querySelector("img");
    if (!img) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    import("gsap").then(({ default: gsap }) => {
      if (cancelled) return;
      gsap.fromTo(
        img,
        { opacity: 0.4, scale: 1.13 },
        {
          opacity: 1,
          scale: 1.18,
          duration: 0.32,
          ease: "power2.out",
          clearProps: "opacity",
        },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [displayImage]);

  useEffect(() => {
    if (!addedFeedback || !addedBannerRef.current || typeof window === "undefined")
      return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const el = addedBannerRef.current;
    let cancelled = false;
    import("gsap").then(({ default: gsap }) => {
      if (cancelled || !el) return;
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.94, y: 8 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.35,
          ease: "back.out(1.6)",
          clearProps: "transform,opacity",
        },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [addedFeedback]);

  // Auto-select the first purchasable carton option when the variant loads/changes
  useEffect(() => {
    if (!currentVariant || availableSizes.length === 0) {
      setSelectedSizeId(null);
      setQuantity(1);
      return;
    }

    const stillValid = availableSizes.find((s: any) => s.id === selectedSizeId);
    if (stillValid) {
      const check = canPurchaseVariantCarton(
        currentVariant,
        Number(stillValid.stock) || 0,
        1,
      );
      if (check.allowed) {
        if (!check.isPresale && typeof stillValid.stock === "number") {
          setQuantity((prev) => Math.min(Math.max(1, prev), Math.max(1, stillValid.stock)));
        }
        return;
      }
    }

    const firstPurchasable = availableSizes.find(
      (s: any) =>
        canPurchaseVariantCarton(currentVariant, Number(s.stock) || 0, 1)
          .allowed,
    );
    setSelectedSizeId(firstPurchasable ? firstPurchasable.id : null);
    setQuantity(1);
  }, [currentVariant, availableSizes, selectedSizeId]);

  const handleSelectColor = (idx: number) => {
    setSelectedColorIndex(idx);
    setCurrentImageIndex(0);
    setAddedFeedback(null);
    const nextVariant = variants[idx] as any;
    const nextSizes: any[] = Array.isArray(nextVariant?.sizes)
      ? nextVariant.sizes.filter((row: any) => validMix(row?.pairSizes))
      : [];
    const firstPurchasable = nextSizes.find(
      (s: any) =>
        canPurchaseVariantCarton(nextVariant, Number(s.stock) || 0, 1).allowed,
    );
    setSelectedSizeId(firstPurchasable ? firstPurchasable.id : null);
    setQuantity(1);
  };

  const handleSelectSize = (s: {
    id: number;
    stock: number;
    pairSizes: number[];
  }) => {
    setSelectedSizeId(s.id);
    setAddedFeedback(null);
    const check = canPurchaseVariantCarton(currentVariant, s.stock, 1);
    if (!check.isPresale && s.stock > 0) {
      setQuantity((prev) => Math.min(Math.max(1, prev), s.stock));
    } else {
      setQuantity(1);
    }
  };

  if (isLoading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#FFFFFF] px-3 py-4 sm:px-6 sm:py-6"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-3 h-9 w-28 animate-pulse rounded-[12px] bg-[#ECEBE5]" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
            <div className="lg:col-span-6">
              <div className="aspect-[16/10] w-full animate-pulse rounded-[18px] bg-[#F6F6F5] sm:aspect-[4/3]" />
            </div>
            <div className="space-y-3 lg:col-span-6">
              <div className="h-24 animate-pulse rounded-[18px] bg-[#F6F6F5]" />
              <div className="h-20 animate-pulse rounded-[18px] bg-[#F6F6F5]" />
              <div className="h-40 animate-pulse rounded-[18px] bg-[#F6F6F5]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4 py-10"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <ArtmanEmptyState
          icon={<AlertTriangle className="h-6 w-6" aria-hidden="true" />}
          title="خطا در دریافت محصول"
          description="اطلاعات این مدل در دسترس نیست یا ممکن است حذف شده باشد."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#110F13", color: "#FFFFFF" }}
            >
              بازگشت به کاتالوگ
            </Link>
          }
        />
      </div>
    );
  }

  const p = product as any;
  const pricing = calculateEffectivePairPrice({
    price: Number(currentVariant?.price ?? p.price ?? 0),
    discountType: p.discountType,
    discountValue: p.discountValue,
    discountStartsAt: p.discountStartsAt,
    discountEndsAt: p.discountEndsAt,
  });

  const availStatus = (currentVariant?.availabilityStatus ??
    "AVAILABLE") as VariantAvailabilityStatus;
  const availLabel = VARIANT_AVAILABILITY_LABEL[availStatus] ?? "موجود";

  const selectedSizeRow = availableSizes.find(
    (s: any) => s.id === selectedSizeId,
  );
  const selectedPurchaseCheck = selectedSizeRow
    ? canPurchaseVariantCarton(
        currentVariant,
        Number(selectedSizeRow.stock) || 0,
        quantity,
      )
    : null;

  const isPresale = Boolean(selectedPurchaseCheck?.isPresale);
  const maxStock =
    !isPresale && selectedSizeRow && typeof selectedSizeRow.stock === "number"
      ? selectedSizeRow.stock
      : null;

  const pairsPerCarton = selectedSizeRow
    ? (selectedSizeRow.pairSizes as number[]).length
    : null;
  const cartonUnitPrice =
    pairsPerCarton !== null
      ? pricing.effectivePairPrice * pairsPerCarton
      : null;
  const totalPairs = pairsPerCarton !== null ? pairsPerCarton * quantity : null;
  const totalOrderPrice =
    cartonUnitPrice !== null ? cartonUnitPrice * quantity : null;

  const variantBlockedReason =
    availStatus === "OUT_OF_STOCK"
      ? "این رنگ در حال حاضر ناموجود است"
      : (availStatus === "IN_PRODUCTION" || availStatus === "MADE_TO_ORDER") &&
          !currentVariant?.allowPresale
        ? "این رنگ در حال تولید است و مجوز پیش‌فروش ندارد"
        : null;

  const handleDecrement = () => {
    setAddedFeedback(null);
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleIncrement = () => {
    setAddedFeedback(null);
    setQuantity((prev) => {
      if (maxStock !== null && prev >= maxStock) return prev;
      return prev + 1;
    });
  };

  const handleAddToCart = async () => {
    if (!selectedSizeId || !selectedSizeRow) {
      showToast({
        type: "error",
        message: "لطفاً کارتن را انتخاب کنید",
      });
      return;
    }

    if (selectedPurchaseCheck && !selectedPurchaseCheck.allowed) {
      showToast({
        type: "error",
        message: selectedPurchaseCheck.reason || "این کارتن قابل سفارش نیست",
      });
      return;
    }

    const ok = await addItem({
      productId: product.id,
      quantity,
      color: currentVariant?.color || product.color || undefined,
      sizeId: selectedSizeId,
    });

    if (ok !== false && pairsPerCarton !== null) {
      setAddedFeedback({
        cartons: quantity,
        pairs: quantity * pairsPerCarton,
        color: currentVariant?.color || product.color || undefined,
      });
    }
  };

  const ctaDisabled =
    cartLoading ||
    !selectedSizeId ||
    Boolean(selectedPurchaseCheck && !selectedPurchaseCheck.allowed);

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[#FFFFFF] px-3 py-3 pb-10 sm:px-6 sm:py-5"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="mx-auto max-w-6xl">
        {/* Top bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {p.category && (
              <ArtmanBadge tone="sand" label={p.category} />
            )}
            {p.subCategory && (
              <ArtmanBadge tone="sand" label={p.subCategory} />
            )}
            {p.brand && (
              <span className="px-1.5 text-xs font-medium text-[#4B494E]">
                {p.brand}
              </span>
            )}
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#110F13] transition-colors hover:bg-[#F6F6F5] sm:text-sm"
            style={{ backgroundColor: "#FFFFFF", borderColor: "#E4E3DE", color: "#110F13" }}
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            بازگشت به کاتالوگ
          </Link>
        </div>

        {/* Main 2-column layout on desktop (RTL: gallery right, ordering left) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* Gallery Column */}
          <div className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:col-span-6">
            <ArtmanCard className="p-2.5 sm:p-3">
              <div
                ref={galleryRef}
                className="artman-zoom-stage overflow-hidden rounded-[14px]"
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse") return;
                  const el = galleryRef.current;
                  if (!el) return;
                  const rect = el.getBoundingClientRect();
                  const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                  const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                  el.style.setProperty("--zoom-x", `${x.toFixed(1)}%`);
                  el.style.setProperty("--zoom-y", `${y.toFixed(1)}%`);
                  el.dataset.zoomed = "true";
                }}
                onPointerLeave={() => {
                  const el = galleryRef.current;
                  if (el) delete el.dataset.zoomed;
                }}
              >
                <ProductImage
                  src={displayImage}
                  alt={product.name}
                  aspectClass="aspect-[4/3]"
                  priority
                  badge={
                    <ArtmanBadge
                      tone={getBadgeTone(availStatus)}
                      label={availLabel}
                      className="shadow-sm"
                    />
                  }
                />
              </div>

              {images.length > 1 && (
                <div className="artman-scroll-x mt-2 flex gap-2 pb-1">
                  {images.map((img: string, idx: number) => {
                    const active = currentImageIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentImageIndex(idx)}
                        aria-label={`نمایش تصویر ${formatFaNumber(idx + 1)}`}
                        aria-pressed={active}
                        className={`relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-[12px] border-2 transition sm:h-14 sm:w-14 ${
                          active
                            ? "border-[#110F13] ring-2 ring-[#C9AF0F]/45"
                            : "border-[#E4E3DE] opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="h-full w-full scale-[1.18] object-cover object-[50%_40%]"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </ArtmanCard>

            {p.description && (
              <ArtmanCard tone="soft" className="hidden p-3 sm:p-4 lg:block">
                <h2 className="mb-1.5 text-sm font-bold text-[#110F13]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[#4B494E]">
                  {p.description}
                </p>
              </ArtmanCard>
            )}
          </div>

          {/* Ordering & Summary Column */}
          <div ref={orderColRef} className="min-w-0 space-y-3 lg:col-span-6">
            {/* Title, Price & Status Card */}
            <div data-order-card>
            <ArtmanCard className="p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {p.brand && (
                    <p className="mb-0.5 text-xs font-medium text-[#4B494E]">
                      برند {p.brand}
                    </p>
                  )}
                  <h1 className="text-lg leading-snug font-bold break-words text-[#110F13] sm:text-2xl">
                    {product.name}
                  </h1>
                </div>
                <ArtmanBadge tone={getBadgeTone(availStatus)} label={availLabel} />
              </div>

              <div className="artman-tabular mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-t border-[#E4E3DE] pt-2.5">
                {cartonUnitPrice !== null && pairsPerCarton !== null ? (
                  <>
                    <p className="text-lg font-bold text-[#110F13] sm:text-xl">
                      {formatToman(cartonUnitPrice)}
                    </p>
                    <span className="text-xs font-medium text-[#4B494E]">
                      هر کارتن {formatFaNumber(pairsPerCarton)} جفتی
                    </span>
                    <span className="w-full text-xs text-[#4B494E]">
                      هر جفت {formatToman(pricing.effectivePairPrice)}
                      {pricing.hasActiveDiscount && (
                        <del className="mr-2 opacity-75">
                          {formatToman(pricing.basePairPrice)}
                        </del>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-bold text-[#110F13] sm:text-xl">
                      {formatToman(pricing.effectivePairPrice)}
                    </p>
                    <span className="text-xs font-medium text-[#4B494E]">
                      برای هر جفت
                    </span>
                    {pricing.hasActiveDiscount && (
                      <del className="text-xs text-[#4B494E]">
                        {formatToman(pricing.basePairPrice)}
                      </del>
                    )}
                  </>
                )}
              </div>

              {currentVariant?.allowPresale &&
                currentVariant?.presaleLeadTime && (
                  <p className="mt-2.5 rounded-[12px] border border-[#E3D47E] bg-[#FBF7DF] px-3 py-2 text-xs font-medium text-[#725E00]">
                    پیش‌فروش مجاز • موعد تحویل: {currentVariant.presaleLeadTime}
                  </p>
                )}

              {variantBlockedReason && (
                <p
                  role="alert"
                  className="mt-2.5 rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                >
                  {variantBlockedReason}
                </p>
              )}
            </ArtmanCard>
            </div>

            {/* Color Selector */}
            {variants.length > 0 && (
              <div data-order-card>
              <ArtmanCard className="p-3 sm:p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#110F13]">
                    انتخاب رنگ
                    {currentVariant?.color ? `: ${currentVariant.color}` : ""}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {pairsPerCarton !== null && (
                      <ArtmanBadge
                        tone="gold"
                        label={`کارتن تک‌رنگ ${formatFaNumber(pairsPerCarton)} جفتی`}
                        className="px-2.5 py-0.5 text-[11px] font-bold"
                      />
                    )}
                    <span className="text-xs text-[#4B494E]">
                      {formatFaNumber(variants.length)} رنگ
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {variants.map((v: any, idx: number) => {
                    const isActive = safeColorIndex === idx;
                    const vSizes: any[] = Array.isArray(v?.sizes)
                      ? v.sizes.filter((s: any) => validMix(s?.pairSizes))
                      : [];
                    const vTotalStock = vSizes.reduce(
                      (sum, s) => sum + Math.max(0, Number(s?.stock) || 0),
                      0,
                    );
                    const vStatus = (v?.availabilityStatus ??
                      "AVAILABLE") as VariantAvailabilityStatus;
                    const vBlocked =
                      vStatus === "OUT_OF_STOCK" ||
                      ((vStatus === "IN_PRODUCTION" ||
                        vStatus === "MADE_TO_ORDER") &&
                        !v?.allowPresale) ||
                      (vSizes.length > 0 &&
                        vSizes.every(
                          (s: any) =>
                            !canPurchaseVariantCarton(
                              v,
                              Number(s?.stock) || 0,
                              1,
                            ).allowed,
                        ));
                    const swatch = COLOR_SWATCH_MAP[v.color] || "#d5cbb8";
                    const isLight =
                      v.color === "سفید" ||
                      v.color === "کرم" ||
                      v.color === "شنی";

                    return (
                      <button
                        key={v.id ?? idx}
                        type="button"
                        onClick={() => handleSelectColor(idx)}
                        aria-pressed={isActive}
                        aria-label={`رنگ ${v.color}${vBlocked ? " - ناموجود" : ""}`}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[14px] border px-2.5 py-1.5 text-xs transition ${
                          isActive
                            ? "border-[#110F13] bg-[#FBF7DF] text-[#110F13] ring-1 ring-[#C9AF0F]"
                            : vBlocked
                              ? "border-[#E4E3DE] bg-[#F6F6F5] text-[#4B494E] opacity-75"
                              : "border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] hover:border-[#110F13]"
                        }`}
                      >
                        <span
                          className={`h-5 w-5 shrink-0 rounded-full ${
                            isLight
                              ? "border border-[#E4E3DE]"
                              : "border border-black/15"
                          }`}
                          style={{ backgroundColor: swatch }}
                          aria-hidden="true"
                        />
                        <span className="flex flex-col items-start text-right leading-tight">
                          <span className="font-semibold">{v.color}</span>
                          <span className="artman-tabular text-[10px] opacity-85">
                            {vBlocked
                              ? "ناموجود"
                              : (vStatus === "IN_PRODUCTION" ||
                                    vStatus === "MADE_TO_ORDER") &&
                                  v?.allowPresale
                                ? "پیش‌فروش"
                                : `${formatFaNumber(vTotalStock)} کارتن`}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ArtmanCard>
              </div>
            )}

            {/* Carton Options with Compact SizeMixTable */}
            <div data-order-card>
            <ArtmanCard className="p-3 sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#110F13]">
                  ترکیب کارتن
                </h2>
                {availableSizes.length > 0 && (
                  <span className="text-xs text-[#4B494E]">
                    {formatFaNumber(availableSizes.length)} گزینه
                  </span>
                )}
              </div>

              {availableSizes.length === 0 ? (
                <ArtmanEmptyState
                  icon={<Package className="h-5 w-5" aria-hidden="true" />}
                  title="کارتن برای این رنگ تعریف نشده"
                  description="لطفاً رنگ دیگری را انتخاب کنید."
                  className="py-5"
                />
              ) : (
                <div className="space-y-2.5">
                  {availableSizes.map(
                    (s: {
                      id: number;
                      size: string;
                      stock: number;
                      pairSizes: number[];
                    }) => {
                      const check = canPurchaseVariantCarton(
                        currentVariant,
                        s.stock,
                        1,
                      );
                      const isSelected = selectedSizeId === s.id;
                      const capacity = s.pairSizes.length;
                      const unitPrice = pricing.effectivePairPrice * capacity;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={!check.allowed}
                          onClick={() => handleSelectSize(s)}
                          aria-pressed={isSelected}
                          className={`w-full min-w-0 cursor-pointer rounded-[14px] border p-2.5 text-right transition disabled:cursor-not-allowed sm:p-3 ${
                            !check.allowed
                              ? "border-[#E4E3DE] bg-[#F6F6F5] text-[#4B494E] opacity-70"
                              : isSelected
                                ? "border-[#110F13] bg-[#FBF7DF] ring-1 ring-[#C9AF0F]"
                                : "border-[#E4E3DE] bg-[#FFFFFF] hover:border-[#110F13]"
                          }`}
                        >
                          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="block text-sm font-bold break-words text-[#110F13]">
                                {s.size}
                              </span>
                              <span className="mt-0.5 block text-xs text-[#4B494E]">
                                {getCartonRangeText(s.pairSizes)}
                              </span>
                            </div>
                            <div className="artman-tabular shrink-0 text-left">
                              <span className="block text-sm font-bold text-[#110F13]">
                                {formatToman(unitPrice)}
                              </span>
                              <span
                                className={`mt-0.5 inline-block text-[11px] font-medium ${
                                  !check.allowed
                                    ? "text-[var(--artman-status-danger-fg)]"
                                    : "text-[#725E00]"
                                }`}
                              >
                                {check.isPresale
                                  ? `پیش‌فروش (${check.leadTime})`
                                  : s.stock > 0
                                    ? `موجودی: ${formatFaNumber(s.stock)} کارتن`
                                    : "ناموجود"}
                              </span>
                            </div>
                          </div>

                          <SizeMixTable
                            pairSizes={s.pairSizes}
                            capacity={capacity}
                            compact
                          />
                        </button>
                      );
                    },
                  )}
                </div>
              )}
            </ArtmanCard>
            </div>

            {/* Quantity Stepper + Live Pre-Add Summary + In-Flow Primary CTA */}
            <div data-order-card>
            <ArtmanCard tone="forest" className="space-y-3 p-3 sm:p-4">
              {selectedSizeRow && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#110F13]">
                      تعداد کارتن
                    </p>
                    <p className="artman-tabular text-xs text-[#4B494E]">
                      {isPresale
                        ? "ثبت سفارش به‌صورت پیش‌فروش"
                        : maxStock !== null
                          ? `حداکثر موجودی: ${formatFaNumber(maxStock)} کارتن`
                          : "تعداد کارتن انتخابی"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-[14px] border border-[#E3D47E] bg-[#FFFFFF] p-1">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      disabled={
                        cartLoading || quantity <= 1 || Boolean(variantBlockedReason)
                      }
                      aria-label="کاهش تعداد کارتن"
                      className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[#F6F6F5] text-[#110F13] transition-colors hover:bg-[#ECEBE5] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span
                      aria-live="polite"
                      className="artman-tabular min-w-[40px] text-center text-base font-bold text-[#110F13]"
                    >
                      {formatFaNumber(quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      disabled={
                        cartLoading ||
                        Boolean(variantBlockedReason) ||
                        (maxStock !== null && quantity >= maxStock)
                      }
                      aria-label="افزایش تعداد کارتن"
                      className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[#F6F6F5] text-[#110F13] transition-colors hover:bg-[#ECEBE5] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Live Order Summary (color, capacity, counts, size range, total price) */}
              {selectedSizeRow &&
                pairsPerCarton !== null &&
                totalPairs !== null &&
                totalOrderPrice !== null && (
                  <div className="artman-tabular space-y-2 rounded-[14px] border border-[#E3D47E] bg-[#FFFFFF] p-3 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <ArtmanBadge
                        tone="dark"
                        label={`کارتن تک‌رنگ ${formatFaNumber(pairsPerCarton)} جفتی`}
                        className="px-2.5 py-0.5 text-[11px] font-bold"
                      />
                      {currentVariant?.color && (
                        <span className="font-semibold text-[#110F13]">
                          رنگ: {currentVariant.color}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                      <span>{getCartonRangeText(selectedSizeRow.pairSizes)}</span>
                      <span className="font-semibold text-[#110F13]">
                        {getCartonSummaryText(quantity, totalPairs)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-2">
                      <span className="font-semibold text-[#110F13]">
                        جمع کل کارتن
                      </span>
                      <div className="text-left">
                        <span className="block text-base font-bold text-[#110F13] sm:text-lg">
                          {formatToman(totalOrderPrice)}
                        </span>
                        <span className="block text-xs font-medium text-[#725E00]">
                          {formatMillionsLabel(totalOrderPrice)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

              <ArtmanButton
                variant="primary"
                size="lg"
                fullWidth
                disabled={ctaDisabled}
                onClick={handleAddToCart}
                style={
                  ctaDisabled
                    ? { backgroundColor: "#D0CFC8", color: "#4B494E" }
                    : { backgroundColor: "#C9AF0F", color: "#110F13" }
                }
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                {cartLoading
                  ? "در حال افزودن..."
                  : variantBlockedReason
                    ? variantBlockedReason
                    : availableSizes.length
                      ? selectedPurchaseCheck?.isPresale
                        ? "افزودن به سبد خرید (پیش‌فروش)"
                        : "افزودن به سبد خرید"
                      : "کارتن برای این رنگ تعریف نشده"}
              </ArtmanButton>

              {addedFeedback && (
                <div
                  ref={addedBannerRef}
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-[#E3D47E] bg-[#FFFFFF] p-3 text-xs sm:text-sm"
                >
                  <span className="flex items-center gap-2 font-medium text-[#110F13]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#725E00]" aria-hidden="true" />
                    <span>
                      {getCartonSummaryText(
                        addedFeedback.cartons,
                        addedFeedback.pairs,
                      )}
                      {addedFeedback.color ? ` (${addedFeedback.color})` : ""} به
                      سبد خرید اضافه شد.
                    </span>
                  </span>
                  <Link
                    href="/cart"
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-[10px] px-3.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "#110F13", color: "#FFFFFF" }}
                  >
                    مشاهده سبد خرید
                  </Link>
                </div>
              )}
            </ArtmanCard>
            </div>

            {p.description && (
              <ArtmanCard tone="soft" className="p-3 sm:p-4 lg:hidden">
                <h2 className="mb-1.5 text-sm font-bold text-[#110F13]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[#4B494E]">
                  {p.description}
                </p>
              </ArtmanCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
