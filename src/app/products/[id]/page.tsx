"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  AlertTriangle,
  Package,
  X,
  ZoomIn,
  ZoomOut,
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
import {
  ARTMAN_EASE,
  ColorCrossfade,
} from "@/components/artman/ArtmanMotion";
import {
  AnimatedNumber,
  CartPulseBeacon,
} from "@/components/artman/ArtmanFeedbackAnimations";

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
  const prefersReduced = useReducedMotion();

  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [selectedSizeId, setSelectedSizeId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [cartPulseCount, setCartPulseCount] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLightboxZoomed, setIsLightboxZoomed] = useState(false);
  const [lightboxOrigin, setLightboxOrigin] = useState({ x: 50, y: 50 });
  const [addedFeedback, setAddedFeedback] = useState<{
    cartons: number;
    pairs: number;
    color?: string;
  } | null>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);

  const galleryRef = useRef<HTMLDivElement>(null);
  const lightboxCloseBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyBar(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const safeImageIndex =
    currentImageIndex < images.length ? currentImageIndex : 0;
  const displayImage = images[safeImageIndex] || null;

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
    setIsLightboxZoomed(false);
    setLightboxOrigin({ x: 50, y: 50 });
  }, []);

  const openLightbox = useCallback(() => {
    if (!displayImage) return;
    setIsLightboxZoomed(false);
    setLightboxOrigin({ x: 50, y: 50 });
    setIsLightboxOpen(true);
  }, [displayImage]);

  // Lightbox keyboard dismissal, arrow navigation, and scroll lock
  useEffect(() => {
    if (!isLightboxOpen || typeof window === "undefined") return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const rafId = window.requestAnimationFrame(() => {
      lightboxCloseBtnRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeLightbox();
      } else if (images.length > 1 && event.key === "ArrowLeft") {
        setCurrentImageIndex((prev) => (prev + 1) % images.length);
        setIsLightboxZoomed(false);
      } else if (images.length > 1 && event.key === "ArrowRight") {
        setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
        setIsLightboxZoomed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLightboxOpen, closeLightbox, images.length]);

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
          setQuantity((prev) =>
            Math.min(Math.max(1, prev), Math.max(1, stillValid.stock)),
          );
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
        className="min-h-screen bg-[var(--artman-bg)] px-3 py-4 sm:px-6 sm:py-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-3 h-10 w-32 animate-pulse rounded-[14px] bg-[var(--artman-sand)]" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full animate-pulse rounded-[24px] bg-[var(--artman-media-bg)]" />
            </div>
            <div className="space-y-3 lg:col-span-6">
              <div className="h-28 animate-pulse rounded-[20px] bg-[var(--artman-card)]" />
              <div className="h-24 animate-pulse rounded-[20px] bg-[var(--artman-card)]" />
              <div className="h-44 animate-pulse rounded-[20px] bg-[var(--artman-card)]" />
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
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
      >
        <ArtmanEmptyState
          icon={<AlertTriangle className="h-6 w-6" aria-hidden="true" />}
          title="خطا در دریافت محصول"
          description="اطلاعات این مدل در دسترس نیست یا ممکن است حذف شده باشد."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-charcoal)] px-5 py-2.5 text-sm font-semibold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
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
      setCartPulseCount((c) => c + 1);
    }
  };

  const ctaDisabled =
    cartLoading ||
    !selectedSizeId ||
    Boolean(selectedPurchaseCheck && !selectedPurchaseCheck.allowed);

  const selectedColorName = currentVariant?.color || product.color || "";
  const selectedSwatch = COLOR_SWATCH_MAP[selectedColorName] || "#d5cbb8";
  const isSelectedSwatchLight =
    selectedColorName === "سفید" ||
    selectedColorName === "کرم" ||
    selectedColorName === "شنی";

  const stickyCtaLabel = cartLoading
    ? "در حال افزودن..."
    : variantBlockedReason
      ? "ناموجود"
      : availableSizes.length === 0
        ? "ناموجود"
        : selectedPurchaseCheck?.isPresale
          ? "افزودن پیش‌فروش"
          : "افزودن کارتن به سبد";

  const sectionEnter = (delay: number) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.36, delay, ease: ARTMAN_EASE },
        };

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] px-3 py-3 pb-[172px] sm:px-6 sm:py-5 md:pb-12"
    >
      <div className="mx-auto max-w-6xl">
        {/* Top bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {p.category && <ArtmanBadge tone="sand" label={p.category} />}
            {p.subCategory && <ArtmanBadge tone="sand" label={p.subCategory} />}
            {p.brand && (
              <span className="px-1.5 text-xs font-medium text-[var(--artman-ink-muted)]">
                {p.brand}
              </span>
            )}
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-3.5 py-2 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] sm:text-sm"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            بازگشت به کاتالوگ
          </Link>
        </div>

        {/* Main 2-column layout on desktop (RTL: gallery right, ordering left) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* Studio Gallery Column */}
          <div className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:col-span-6">
            <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] p-2.5 shadow-[var(--artman-shadow-soft)] sm:p-3">
              {/* Outer stage holds viewTransitionName so only one node carries it during ColorCrossfade */}
              <div
                ref={galleryRef}
                className="artman-zoom-stage relative overflow-hidden rounded-[24px] bg-[var(--artman-media-bg)]"
                style={
                  {
                    viewTransitionName: `product-img-${product.id}`,
                  } as React.CSSProperties
                }
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse" || !displayImage) return;
                  const el = galleryRef.current;
                  if (!el) return;
                  const rect = el.getBoundingClientRect();
                  const x = Math.min(
                    100,
                    Math.max(0, ((e.clientX - rect.left) / rect.width) * 100),
                  );
                  const y = Math.min(
                    100,
                    Math.max(0, ((e.clientY - rect.top) / rect.height) * 100),
                  );
                  el.style.setProperty("--zoom-x", `${x.toFixed(1)}%`);
                  el.style.setProperty("--zoom-y", `${y.toFixed(1)}%`);
                  el.dataset.zoomed = "true";
                }}
                onPointerLeave={() => {
                  const el = galleryRef.current;
                  if (el) delete el.dataset.zoomed;
                }}
              >
                <div
                  role={displayImage ? "button" : undefined}
                  tabIndex={displayImage ? 0 : undefined}
                  aria-label={
                    displayImage
                      ? `بزرگ‌نمایی تصویر ${product.name}`
                      : undefined
                  }
                  onClick={displayImage ? openLightbox : undefined}
                  onKeyDown={
                    displayImage
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openLightbox();
                          }
                        }
                      : undefined
                  }
                  className={
                    displayImage
                      ? "cursor-zoom-in rounded-[24px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--artman-gold)]"
                      : ""
                  }
                >
                  <ColorCrossfade
                    colorKey={`${currentVariant?.id ?? safeColorIndex}-${safeImageIndex}`}
                    duration={0.26}
                  >
                    <ProductImage
                      src={displayImage}
                      alt={
                        selectedColorName
                          ? `${product.name} — رنگ ${selectedColorName}`
                          : product.name
                      }
                      aspectClass="aspect-[4/3] max-h-[245px] md:max-h-none"
                      fit="contain"
                      priority
                      className="rounded-[24px] bg-[var(--artman-media-bg)]"
                      imgClassName="p-2 sm:p-4"
                    />
                  </ColorCrossfade>
                </div>

                {/* Persistent studio status badge */}
                <div className="pointer-events-none absolute top-3 right-3 z-10">
                  <ArtmanBadge
                    tone={getBadgeTone(availStatus)}
                    label={availLabel}
                    className="shadow-sm"
                  />
                </div>

                {/* Explicit zoom button for touch & keyboard accessibility */}
                {displayImage && (
                  <button
                    type="button"
                    onClick={openLightbox}
                    aria-label="باز کردن بزرگ‌نمایی تصویر"
                    className="absolute bottom-3 left-3 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/92 text-[var(--artman-ink)] shadow-[var(--artman-shadow-card)] backdrop-blur-sm transition-[transform,background-color,border-color] duration-200 hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-card)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)] motion-reduce:transition-none"
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                {/* Image count indicator when multiple photos exist */}
                {images.length > 1 && (
                  <span
                    aria-hidden="true"
                    className="artman-tabular pointer-events-none absolute right-3 bottom-3 z-10 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 px-2.5 py-1 text-[11px] font-semibold text-[var(--artman-ink)] backdrop-blur-sm"
                  >
                    {formatFaNumber(safeImageIndex + 1)} /{" "}
                    {formatFaNumber(images.length)}
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="artman-scroll-x mt-2.5 flex gap-2 px-0.5 pb-1">
                  {images.map((img: string, idx: number) => {
                    const active = safeImageIndex === idx;
                    return (
                      <button
                        key={`${safeColorIndex}-${idx}`}
                        type="button"
                        onClick={() => setCurrentImageIndex(idx)}
                        aria-label={`نمایش تصویر ${formatFaNumber(idx + 1)}`}
                        aria-pressed={active}
                        className={`relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-[14px] border-2 bg-[var(--artman-media-bg)] p-1 transition sm:h-16 sm:w-16 ${
                          active
                            ? "border-[var(--artman-charcoal)] ring-2 ring-[var(--artman-gold)]/50"
                            : "border-[var(--artman-border)] opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="h-full w-full object-contain object-center"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {p.description && (
              <ArtmanCard tone="soft" className="hidden p-3 sm:p-4 lg:block">
                <h2 className="mb-1.5 text-sm font-bold text-[var(--artman-ink)]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[var(--artman-ink-muted)]">
                  {p.description}
                </p>
              </ArtmanCard>
            )}
          </div>

          {/* Ordering & Summary Column */}
          <div className="min-w-0 space-y-3 lg:col-span-6">
            {/* Title, Prominent Carton Price & Secondary Pair Price */}
            <motion.div {...sectionEnter(0)}>
              <ArtmanCard className="p-3.5 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {p.brand && (
                      <p className="mb-0.5 text-xs font-medium text-[var(--artman-ink-muted)]">
                        برند {p.brand}
                      </p>
                    )}
                    <h1 className="text-lg leading-snug font-extrabold break-words text-[var(--artman-ink)] sm:text-2xl">
                      {product.name}
                    </h1>
                  </div>
                </div>

                <div className="artman-tabular mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-t border-[var(--artman-border)] pt-3">
                  {cartonUnitPrice !== null && pairsPerCarton !== null ? (
                    <>
                      <p className="text-xl font-extrabold text-[var(--artman-ink)] sm:text-2xl">
                        <AnimatedNumber
                          value={cartonUnitPrice}
                          suffix=" تومان"
                        />
                      </p>
                      <span className="text-xs font-semibold text-[var(--artman-gold-ink)]">
                        هر کارتن {formatFaNumber(pairsPerCarton)} جفتی
                      </span>
                      <span className="w-full text-xs text-[var(--artman-ink-muted)]">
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
                      <p className="text-xl font-extrabold text-[var(--artman-ink)] sm:text-2xl">
                        <AnimatedNumber
                          value={pricing.effectivePairPrice}
                          suffix=" تومان"
                        />
                      </p>
                      <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                        برای هر جفت
                      </span>
                      {pricing.hasActiveDiscount && (
                        <del className="text-xs text-[var(--artman-ink-muted)]">
                          {formatToman(pricing.basePairPrice)}
                        </del>
                      )}
                    </>
                  )}
                </div>

                {currentVariant?.allowPresale &&
                  currentVariant?.presaleLeadTime && (
                    <p className="mt-2.5 rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-2 text-xs font-medium text-[var(--artman-gold-ink)]">
                      پیش‌فروش مجاز • موعد تحویل:{" "}
                      {currentVariant.presaleLeadTime}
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
            </motion.div>

            {/* Color Selector with Live Stock per Color */}
            {variants.length > 0 && (
              <motion.div {...sectionEnter(0.05)}>
                <ArtmanCard className="p-3.5 sm:p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[var(--artman-ink)]">
                      انتخاب رنگ
                      {currentVariant?.color
                        ? `: ${currentVariant.color}`
                        : ""}
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pairsPerCarton !== null && (
                        <ArtmanBadge
                          tone="gold"
                          label={`کارتن ${formatFaNumber(pairsPerCarton)} جفتی (یک رنگ، سایزبندی متنوع)`}
                          className="px-2.5 py-0.5 text-[11px] font-bold"
                        />
                      )}
                      <span className="text-xs text-[var(--artman-ink-muted)]">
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
                          aria-label={`رنگ ${v.color}${
                            vBlocked
                              ? " - ناموجود"
                              : ` - موجودی ${formatFaNumber(vTotalStock)} کارتن`
                          }`}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[14px] border px-2.5 py-1.5 text-xs transition active:scale-[0.97] motion-reduce:transform-none ${
                            isActive
                              ? "border-[var(--artman-charcoal)] bg-[var(--artman-gold-soft)] text-[var(--artman-ink)] ring-1 ring-[var(--artman-gold)]"
                              : vBlocked
                                ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)] opacity-75"
                                : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:border-[var(--artman-charcoal)]"
                          }`}
                        >
                          <span
                            className={`h-5 w-5 shrink-0 rounded-full ${
                              isLight
                                ? "border border-[var(--artman-sand-strong)]"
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
              </motion.div>
            )}

            {/* Carton Options with Compact 2-Row SizeMixTable */}
            <motion.div {...sectionEnter(0.1)}>
              <ArtmanCard className="p-3 sm:p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--artman-ink)]">
                    ترکیب کارتن
                  </h2>
                  {availableSizes.length > 0 && (
                    <span className="text-xs text-[var(--artman-ink-muted)]">
                      {formatFaNumber(availableSizes.length)} گزینه
                    </span>
                  )}
                </div>

                {availableSizes.length === 0 ? (
                  <ArtmanEmptyState
                    icon={<Package className="h-5 w-5" aria-hidden="true" />}
                    title="ناموجود"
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
                            className={`w-full min-w-0 cursor-pointer rounded-[14px] border p-2.5 text-right transition active:scale-[0.99] motion-reduce:transform-none disabled:cursor-not-allowed sm:p-3 ${
                              !check.allowed
                                ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)] opacity-70"
                                : isSelected
                                  ? "border-[var(--artman-charcoal)] bg-[var(--artman-gold-soft)] ring-1 ring-[var(--artman-gold)]"
                                  : "border-[var(--artman-border)] bg-[var(--artman-card)] hover:border-[var(--artman-charcoal)]"
                            }`}
                          >
                            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="block text-sm font-bold break-words text-[var(--artman-ink)]">
                                  {s.size}
                                </span>
                                <span className="mt-0.5 block text-xs text-[var(--artman-ink-muted)]">
                                  {getCartonRangeText(s.pairSizes)}
                                </span>
                              </div>
                              <div className="artman-tabular shrink-0 text-left">
                                <span className="block text-sm font-bold text-[var(--artman-ink)]">
                                  {formatToman(unitPrice)}
                                </span>
                                <span
                                  className={`mt-0.5 inline-block text-[11px] font-medium ${
                                    !check.allowed
                                      ? "text-[var(--artman-status-danger-fg)]"
                                      : "text-[var(--artman-gold-ink)]"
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
            </motion.div>

            {/* Quantity Stepper + Live Animated Summary + In-Flow Primary CTA */}
            <motion.div {...sectionEnter(0.15)}>
              <ArtmanCard tone="forest" className="space-y-3 p-3.5 sm:p-4">
                {selectedSizeRow && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[var(--artman-ink)]">
                        تعداد کارتن
                      </p>
                      <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                        {isPresale
                          ? "ثبت سفارش به‌صورت پیش‌فروش"
                          : maxStock !== null
                            ? `حداکثر موجودی: ${formatFaNumber(maxStock)} کارتن`
                            : "تعداد کارتن انتخابی"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-card)] p-1 shadow-[var(--artman-shadow-soft)]">
                      <button
                        type="button"
                        onClick={handleDecrement}
                        disabled={
                          cartLoading ||
                          quantity <= 1 ||
                          Boolean(variantBlockedReason)
                        }
                        aria-label="کاهش تعداد کارتن"
                        className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--artman-sand)] active:scale-[0.94] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span
                        aria-live="polite"
                        className="artman-tabular min-w-[40px] text-center text-base font-extrabold text-[var(--artman-ink)]"
                      >
                        <AnimatedNumber value={quantity} duration={0.22} />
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
                        className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--artman-sand)] active:scale-[0.94] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Order Summary with AnimatedNumber */}
                {selectedSizeRow &&
                  pairsPerCarton !== null &&
                  totalPairs !== null &&
                  totalOrderPrice !== null && (
                    <div className="artman-tabular space-y-2 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-card)] p-3 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <ArtmanBadge
                          tone="dark"
                          label={`کارتن ${formatFaNumber(pairsPerCarton)} جفتی (یک رنگ، سایزبندی متنوع)`}
                          className="px-2.5 py-0.5 text-[11px] font-bold"
                        />
                        {currentVariant?.color && (
                          <span className="font-semibold text-[var(--artman-ink)]">
                            رنگ: {currentVariant.color}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-ink-muted)]">
                        <span>
                          {getCartonRangeText(selectedSizeRow.pairSizes)}
                        </span>
                        <span className="font-semibold text-[var(--artman-ink)]">
                          <AnimatedNumber value={quantity} duration={0.22} />{" "}
                          کارتن،{" "}
                          <AnimatedNumber value={totalPairs} duration={0.28} />{" "}
                          جفت
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-2">
                        <span className="font-semibold text-[var(--artman-ink)]">
                          جمع کل کارتن
                        </span>
                        <div className="text-left">
                          <span className="block text-base font-extrabold text-[var(--artman-ink)] sm:text-lg">
                            <AnimatedNumber
                              value={totalOrderPrice}
                              suffix=" تومان"
                              duration={0.32}
                            />
                          </span>
                          <span className="block text-xs font-medium text-[var(--artman-gold-ink)]">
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
                  className={
                    ctaDisabled
                      ? "!bg-[var(--artman-sand-strong)] !text-[var(--artman-ink-muted)]"
                      : ""
                  }
                >
                  <CartPulseBeacon
                    triggerKey={cartPulseCount}
                    label={`+${formatFaNumber(addedFeedback?.cartons ?? quantity)} کارتن`}
                    ringColor="var(--artman-charcoal)"
                  >
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  </CartPulseBeacon>
                  {cartLoading
                    ? "در حال افزودن..."
                    : variantBlockedReason
                      ? variantBlockedReason
                      : availableSizes.length
                        ? selectedPurchaseCheck?.isPresale
                          ? "افزودن به سبد خرید (پیش‌فروش)"
                          : "افزودن کارتن به سبد"
                        : "ناموجود"}
                </ArtmanButton>

                <AnimatePresence initial={false}>
                  {addedFeedback && (
                    <motion.div
                      key={`${addedFeedback.cartons}-${addedFeedback.pairs}-${addedFeedback.color ?? ""}-${cartPulseCount}`}
                      role="status"
                      initial={
                        prefersReduced
                          ? { opacity: 1 }
                          : { opacity: 0, y: 8, scale: 0.96 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, y: -4, scale: 0.98 }
                      }
                      transition={
                        prefersReduced
                          ? { duration: 0 }
                          : { duration: 0.28, ease: ARTMAN_EASE }
                      }
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-card)] p-3 text-xs sm:text-sm"
                    >
                      <span className="flex items-center gap-2 font-medium text-[var(--artman-ink)]">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                          aria-hidden="true"
                        />
                        <span>
                          {getCartonSummaryText(
                            addedFeedback.cartons,
                            addedFeedback.pairs,
                          )}
                          {addedFeedback.color
                            ? ` (${addedFeedback.color})`
                            : ""}{" "}
                          به سبد خرید اضافه شد.
                        </span>
                      </span>
                      <Link
                        href="/cart"
                        className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--artman-charcoal)] px-3.5 py-1.5 text-xs font-semibold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
                      >
                        مشاهده سبد خرید
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </ArtmanCard>
            </motion.div>

            {p.description && (
              <ArtmanCard tone="soft" className="p-3 sm:p-4 lg:hidden">
                <h2 className="mb-1.5 text-sm font-bold text-[var(--artman-ink)]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[var(--artman-ink-muted)]">
                  {p.description}
                </p>
              </ArtmanCard>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Add to Cart Bar on Mobile — only appears after scrolling past color selector */}
      <div
        aria-hidden={!showStickyBar}
        className={`fixed inset-x-2.5 z-30 transition-[transform,opacity] duration-250 motion-reduce:transition-none md:hidden ${
          showStickyBar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
        style={{
          bottom: "calc(78px + env(safe-area-inset-bottom))",
        }}
      >
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)]/95 px-2.5 py-2 shadow-[var(--artman-shadow-elevated)] backdrop-blur-lg">
          <div className="min-w-0 flex-1 pr-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--artman-ink-muted)]">
              {selectedColorName && (
                <>
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${
                      isSelectedSwatchLight
                        ? "border border-[var(--artman-sand-strong)]"
                        : "border border-black/15"
                    }`}
                    style={{ backgroundColor: selectedSwatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold text-[var(--artman-ink)]">
                    {selectedColorName}
                  </span>
                  <span aria-hidden="true" className="opacity-50">
                    •
                  </span>
                </>
              )}
              <span className="artman-tabular whitespace-nowrap">
                <AnimatedNumber value={quantity} duration={0.2} /> کارتن
              </span>
            </div>
            <p className="artman-tabular mt-0.5 truncate text-[13px] font-extrabold text-[var(--artman-ink)]">
              {totalOrderPrice !== null ? (
                <AnimatedNumber
                  value={totalOrderPrice}
                  suffix=" تومان"
                  duration={0.28}
                />
              ) : (
                `هر جفت ${formatToman(pricing.effectivePairPrice)}`
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={ctaDisabled}
            onClick={handleAddToCart}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-3 text-xs font-extrabold whitespace-nowrap shadow-[var(--artman-shadow-soft)] transition-[transform,opacity,background-color] duration-150 active:scale-[0.96] motion-reduce:transform-none disabled:cursor-not-allowed ${
              ctaDisabled
                ? "bg-[var(--artman-sand-strong)] text-[var(--artman-ink-muted)]"
                : "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
            }`}
          >
            <CartPulseBeacon
              triggerKey={cartPulseCount}
              showLabel={false}
              ringColor="var(--artman-charcoal)"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            </CartPulseBeacon>
            <span>{stickyCtaLabel}</span>
          </button>
        </div>
      </div>

      {/* Click-to-Zoom Lightbox Modal */}
      <AnimatePresence>
        {isLightboxOpen && displayImage && (
          <motion.div
            key="product-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
            className="fixed inset-0 z-50 flex flex-col bg-[var(--artman-inverse-bg)]/94 backdrop-blur-md"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.22, ease: ARTMAN_EASE }
            }
            onClick={closeLightbox}
          >
            {/* Top Toolbar */}
            <div
              className="flex items-center justify-between gap-3 px-4 py-3 text-[var(--artman-inverse-fg)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{product.name}</p>
                {selectedColorName && (
                  <p className="text-xs text-[var(--artman-inverse-fg)]/75">
                    رنگ: {selectedColorName}
                    {images.length > 1
                      ? ` • ${formatFaNumber(safeImageIndex + 1)} از ${formatFaNumber(images.length)}`
                      : ""}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsLightboxZoomed((prev) => !prev)}
                  aria-label={
                    isLightboxZoomed ? "بازنشانی بزرگ‌نمایی" : "بزرگ‌نمایی بیشتر"
                  }
                  className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-inverse-fg)]/25 bg-[var(--artman-inverse-fg)]/10 text-[var(--artman-inverse-fg)] transition-colors hover:bg-[var(--artman-inverse-fg)]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)]"
                >
                  {isLightboxZoomed ? (
                    <ZoomOut className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ZoomIn className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
                <button
                  ref={lightboxCloseBtnRef}
                  type="button"
                  onClick={closeLightbox}
                  aria-label="بستن بزرگ‌نمایی"
                  className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-gold)]/70 bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-inverse-fg)]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Lightbox Studio Stage */}
            <div className="relative flex flex-1 items-center justify-center p-3 sm:p-6">
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex(
                        (prev) => (prev - 1 + images.length) % images.length,
                      );
                      setIsLightboxZoomed(false);
                    }}
                    aria-label="تصویر قبلی"
                    className="absolute right-3 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-inverse-fg)]/35 bg-[var(--artman-inverse-bg)]/80 text-[var(--artman-inverse-fg)] transition-colors hover:bg-[var(--artman-inverse-bg)] sm:right-6"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex((prev) => (prev + 1) % images.length);
                      setIsLightboxZoomed(false);
                    }}
                    aria-label="تصویر بعدی"
                    className="absolute left-3 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-inverse-fg)]/35 bg-[var(--artman-inverse-bg)]/80 text-[var(--artman-inverse-fg)] transition-colors hover:bg-[var(--artman-inverse-bg)] sm:left-6"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}

              <motion.div
                className={`relative aspect-[4/3] w-full max-w-3xl overflow-hidden rounded-[24px] bg-[#F5F5F3] shadow-2xl ${
                  isLightboxZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
                }`}
                initial={
                  prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }
                }
                animate={{ opacity: 1, scale: 1 }}
                exit={
                  prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }
                }
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.25, ease: ARTMAN_EASE }
                }
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.min(
                    100,
                    Math.max(0, ((e.clientX - rect.left) / rect.width) * 100),
                  );
                  const y = Math.min(
                    100,
                    Math.max(0, ((e.clientY - rect.top) / rect.height) * 100),
                  );
                  setLightboxOrigin({ x, y });
                  setIsLightboxZoomed((prev) => !prev);
                }}
                onPointerMove={(e) => {
                  if (!isLightboxZoomed) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.min(
                    100,
                    Math.max(0, ((e.clientX - rect.left) / rect.width) * 100),
                  );
                  const y = Math.min(
                    100,
                    Math.max(0, ((e.clientY - rect.top) / rect.height) * 100),
                  );
                  setLightboxOrigin({ x, y });
                }}
              >
                <img
                  src={displayImage}
                  alt={
                    selectedColorName
                      ? `${product.name} — رنگ ${selectedColorName}`
                      : product.name
                  }
                  className="h-full w-full object-contain object-center p-4 transition-transform duration-200 ease-out motion-reduce:transition-none"
                  style={{
                    transformOrigin: `${lightboxOrigin.x.toFixed(1)}% ${lightboxOrigin.y.toFixed(1)}%`,
                    transform: isLightboxZoomed ? "scale(1.9)" : "scale(1)",
                  }}
                />
              </motion.div>
            </div>

            {/* Bottom Thumbnail Strip */}
            {images.length > 1 && (
              <div
                className="flex justify-center gap-2 overflow-x-auto px-4 pb-5"
                onClick={(e) => e.stopPropagation()}
              >
                {images.map((img: string, idx: number) => {
                  const active = safeImageIndex === idx;
                  return (
                    <button
                      key={`lb-${idx}`}
                      type="button"
                      onClick={() => {
                        setCurrentImageIndex(idx);
                        setIsLightboxZoomed(false);
                      }}
                      aria-label={`نمایش تصویر ${formatFaNumber(idx + 1)}`}
                      aria-pressed={active}
                      className={`h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-[12px] border-2 bg-[#F5F5F3] p-1 transition ${
                        active
                          ? "border-[var(--artman-gold)] ring-2 ring-[var(--artman-gold)]/50"
                          : "border-[var(--artman-inverse-fg)]/25 opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={img}
                        alt=""
                        className="h-full w-full object-contain object-center"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
