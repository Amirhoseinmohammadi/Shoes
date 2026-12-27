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
  ImageOff,
  Package,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { validMix } from "@/lib/cartons";
import { resolveTransparentProductImage } from "@/lib/product-images";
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
  ArtmanEmptyState,
  COLOR_SWATCH_MAP,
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

const getOverlayBadgeClass = (status: VariantAvailabilityStatus): string => {
  if (status === "OUT_OF_STOCK") {
    return "border-[var(--artman-status-danger-border)] bg-[var(--artman-card)] text-[var(--artman-status-danger-fg)]";
  }
  if (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") {
    return "border-[var(--artman-status-pending-border)] bg-[var(--artman-card)] text-[var(--artman-status-pending-fg)]";
  }
  return "border-[var(--artman-status-delivered-border)] bg-[var(--artman-card)] text-[var(--artman-status-delivered-fg)]";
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
  const [failedTransparentUrls, setFailedTransparentUrls] = useState<
    Record<string, boolean>
  >({});
  const [failedOriginalUrls, setFailedOriginalUrls] = useState<
    Record<string, boolean>
  >({});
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

  const getProductImageState = (rawUrl: string | null | undefined) => {
    if (!rawUrl) {
      return { src: null, isTransparent: false, failed: false };
    }
    const transparentUrl = resolveTransparentProductImage(rawUrl);
    const canUseTransparent =
      Boolean(transparentUrl) &&
      transparentUrl !== rawUrl &&
      !failedTransparentUrls[rawUrl];
    return {
      src: canUseTransparent ? transparentUrl! : rawUrl,
      isTransparent: canUseTransparent,
      failed: !canUseTransparent && Boolean(failedOriginalUrls[rawUrl]),
    };
  };

  const handleProductImageError = (
    rawUrl: string | null | undefined,
    isTransparent: boolean,
  ) => {
    if (!rawUrl) return;
    if (isTransparent) {
      setFailedTransparentUrls((prev) =>
        prev[rawUrl] ? prev : { ...prev, [rawUrl]: true },
      );
    } else {
      setFailedOriginalUrls((prev) =>
        prev[rawUrl] ? prev : { ...prev, [rawUrl]: true },
      );
    }
  };

  const displayImageState = getProductImageState(displayImage);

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
        className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] py-5 pb-[calc(112px+env(safe-area-inset-bottom))] sm:py-8 md:pb-16"
      >
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-20 animate-pulse rounded-full bg-[var(--artman-soft)]" />
              <div className="h-7 w-16 animate-pulse rounded-full bg-[var(--artman-soft)]" />
            </div>
            <div className="h-11 w-36 animate-pulse rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-3 lg:col-span-6">
              <div className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] p-3 sm:p-4">
                <div className="aspect-[4/3] w-full animate-pulse rounded-[20px] bg-[var(--artman-soft)]" />
                <div className="mt-3 flex gap-2">
                  <div className="h-14 w-14 animate-pulse rounded-[16px] bg-[var(--artman-soft)] sm:h-16 sm:w-16" />
                  <div className="h-14 w-14 animate-pulse rounded-[16px] bg-[var(--artman-soft)] sm:h-16 sm:w-16" />
                  <div className="h-14 w-14 animate-pulse rounded-[16px] bg-[var(--artman-soft)] sm:h-16 sm:w-16" />
                </div>
              </div>
              <div className="hidden h-28 animate-pulse rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] lg:block" />
            </div>
            <div className="space-y-4 lg:col-span-6">
              <div className="h-36 animate-pulse rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)]" />
              <div className="h-28 animate-pulse rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)]" />
              <div className="h-48 animate-pulse rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)]" />
              <div className="h-36 animate-pulse rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    const isNotFound = !error && (!productId || Number.isNaN(productId) || !product);
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] py-12 pb-[calc(112px+env(safe-area-inset-bottom))] md:pb-16"
      >
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-xl rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-6">
            <ArtmanEmptyState
              icon={
                isNotFound ? (
                  <Package className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                )
              }
              title={isNotFound ? "این مدل پیدا نشد" : "خطا در دریافت محصول"}
              description={
                isNotFound
                  ? "ممکن است این محصول حذف شده باشد یا آدرس وارد‌شده نادرست باشد."
                  : "اطلاعات این مدل در حال حاضر در دسترس نیست. لطفاً دوباره تلاش کنید یا به کاتالوگ برگردید."
              }
              className="rounded-[20px] border-[var(--artman-border)] bg-[var(--artman-soft)]"
              action={
                <Link
                  href="/products"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--artman-charcoal)] px-6 py-2.5 text-sm font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  بازگشت به کاتالوگ
                </Link>
              }
            />
          </div>
        </div>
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
  const selectedSwatch =
    COLOR_SWATCH_MAP[selectedColorName] || "var(--artman-sand-strong)";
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
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] py-4 pb-[calc(188px+env(safe-area-inset-bottom,0px))] sm:py-6 md:pb-16"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {p.category && <ArtmanBadge tone="sand" label={p.category} />}
            {p.subCategory && <ArtmanBadge tone="sand" label={p.subCategory} />}
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 py-2 text-xs font-bold text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:text-sm"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            بازگشت به کاتالوگ
          </Link>
        </div>

        {/* Main 2-column layout on desktop (RTL: gallery right, ordering left) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Studio Gallery Column */}
          <div className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:col-span-6">
            <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] p-2.5 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-4">
              {/* Outer stage holds viewTransitionName so only one node carries it during ColorCrossfade */}
              <div
                ref={galleryRef}
                className="artman-zoom-stage relative overflow-hidden rounded-[20px] bg-[var(--artman-media-bg)] sm:rounded-[24px]"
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
                      ? "cursor-zoom-in rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:rounded-[24px]"
                      : ""
                  }
                >
                  <ColorCrossfade
                    colorKey={`${currentVariant?.id ?? safeColorIndex}-${safeImageIndex}`}
                    duration={0.26}
                  >
                    <div className="relative aspect-[4/3] min-h-[240px] w-full overflow-hidden rounded-[20px] bg-[var(--artman-media-bg)] sm:rounded-[24px]">
                      {displayImageState.src && !displayImageState.failed ? (
                        <img
                          src={displayImageState.src}
                          alt={
                            selectedColorName
                              ? `${product.name} — رنگ ${selectedColorName}`
                              : product.name
                          }
                          width={960}
                          height={720}
                          loading="eager"
                          decoding="sync"
                          fetchPriority="high"
                          onError={() =>
                            handleProductImageError(
                              displayImage,
                              displayImageState.isTransparent,
                            )
                          }
                          className={`h-full w-full object-contain object-center p-2 transition-transform duration-300 motion-reduce:transition-none sm:p-4 ${
                            displayImageState.isTransparent
                              ? ""
                              : "artman-home-photo-blend"
                          }`}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[var(--artman-media-bg)] px-3 pt-8 pb-3 text-center text-[var(--artman-ink-muted)] sm:pt-6">
                          <ImageOff
                            className="h-6 w-6 opacity-70 sm:h-7 sm:w-7"
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-medium sm:text-xs">
                            تصویر این مدل ثبت نشده
                          </span>
                        </div>
                      )}
                    </div>
                  </ColorCrossfade>
                </div>

                {/* Persistent studio status badge — opaque surface readable over light photos in both themes */}
                <div className="pointer-events-none absolute top-3 right-3 z-10">
                  <span
                    className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold shadow-sm ${getOverlayBadgeClass(availStatus)}`}
                  >
                    {availLabel}
                  </span>
                </div>

                {/* Explicit zoom button for touch & keyboard accessibility */}
                {displayImage && (
                  <button
                    type="button"
                    onClick={openLightbox}
                    aria-label="باز کردن بزرگ‌نمایی تصویر"
                    className="absolute bottom-3 left-3 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-sm transition-[transform,background-color,border-color] duration-200 hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-soft)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] motion-reduce:transition-none"
                  >
                    <ZoomIn
                      className="h-5 w-5 text-[var(--artman-ink)]"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </button>
                )}

                {/* Image count indicator when multiple photos exist */}
                {images.length > 1 && (
                  <span
                    aria-hidden="true"
                    className="artman-tabular pointer-events-none absolute right-3 bottom-3 z-10 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-1 text-[11px] font-bold text-[var(--artman-ink)] shadow-sm"
                  >
                    {formatFaNumber(safeImageIndex + 1)} /{" "}
                    {formatFaNumber(images.length)}
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="artman-scroll-x mt-3 flex gap-2 px-0.5 pb-1">
                  {images.map((img: string, idx: number) => {
                    const active = safeImageIndex === idx;
                    return (
                      <button
                        key={`${safeColorIndex}-${idx}`}
                        type="button"
                        onClick={() => setCurrentImageIndex(idx)}
                        aria-label={`نمایش تصویر ${formatFaNumber(idx + 1)}`}
                        aria-pressed={active}
                        className={`relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-[16px] border-2 bg-[var(--artman-media-bg)] p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:h-16 sm:w-16 ${
                          active
                            ? "border-[var(--artman-focus-ring,var(--artman-charcoal))] ring-2 ring-[var(--artman-focus-ring,var(--artman-gold))]/50"
                            : "border-[var(--artman-border)] opacity-80 hover:opacity-100"
                        }`}
                      >
                        {(() => {
                          const thumbState = getProductImageState(img);
                          return (
                            <img
                              src={thumbState.src ?? img}
                              alt=""
                              onError={() =>
                                handleProductImageError(
                                  img,
                                  thumbState.isTransparent,
                                )
                              }
                              className={`h-full w-full object-contain object-center ${
                                thumbState.isTransparent
                                  ? ""
                                  : "artman-home-photo-blend"
                              }`}
                            />
                          );
                        })()}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {p.description && (
              <div className="hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5 lg:block">
                <h2 className="mb-2 text-sm font-bold text-[var(--artman-ink)]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[var(--artman-ink-muted)]">
                  {p.description}
                </p>
              </div>
            )}
          </div>

          {/* Ordering & Summary Column */}
          <div className="min-w-0 space-y-4 lg:col-span-6">
            {/* Title, Clear Pair Price + Carton Price Hierarchy */}
            <motion.div {...sectionEnter(0)}>
              <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h1 className="text-xl leading-snug font-black break-words text-[var(--artman-ink)] sm:text-2xl lg:text-[28px]">
                      {product.name}
                    </h1>
                  </div>
                  <ArtmanBadge
                    tone={getBadgeTone(availStatus)}
                    label={availLabel}
                    className="shrink-0"
                  />
                </div>

                <div className="artman-tabular mt-4 flex flex-col gap-2 border-t border-[var(--artman-border)] pt-4">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <p className="text-2xl font-black text-[var(--artman-ink)] sm:text-[30px]">
                      <AnimatedNumber value={pricing.effectivePairPrice} />
                    </p>
                    <span className="text-xs font-semibold text-[var(--artman-ink-muted)] sm:text-sm">
                      تومان/جفت
                    </span>
                    {pricing.hasActiveDiscount && (
                      <del className="mr-1 text-xs text-[var(--artman-ink-muted)] opacity-75 sm:text-sm">
                        {formatToman(pricing.basePairPrice)}
                      </del>
                    )}
                  </div>

                  {cartonUnitPrice !== null && pairsPerCarton !== null && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
                        کارتن:{" "}
                        <AnimatedNumber
                          value={cartonUnitPrice}
                          suffix=" تومان"
                        />
                      </span>
                      <span className="text-xs font-semibold text-[var(--artman-gold-ink)]">
                        ({formatFaNumber(pairsPerCarton)} جفتی)
                      </span>
                    </div>
                  )}
                </div>

                {currentVariant?.allowPresale &&
                  currentVariant?.presaleLeadTime && (
                    <p className="mt-3 rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--artman-gold-ink)]">
                      پیش‌فروش مجاز • موعد تحویل:{" "}
                      {currentVariant.presaleLeadTime}
                    </p>
                  )}

                {variantBlockedReason && (
                  <p
                    role="alert"
                    className="mt-3 rounded-[16px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--artman-status-danger-fg)]"
                  >
                    {variantBlockedReason}
                  </p>
                )}
              </div>
            </motion.div>

            {/* Color Selector with Live Stock per Color */}
            {variants.length > 0 && (
              <motion.div {...sectionEnter(0.05)}>
                <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                      <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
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
                      const swatch =
                        COLOR_SWATCH_MAP[v.color] || "var(--artman-sand-strong)";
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
                          className={`flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-[16px] border px-3 py-2 text-xs transition active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] motion-reduce:transform-none ${
                            isActive
                              ? "border-[var(--artman-focus-ring,var(--artman-charcoal))] bg-[var(--artman-gold-soft)] text-[var(--artman-ink)] ring-2 ring-[var(--artman-focus-ring,var(--artman-gold))]"
                              : vBlocked
                                ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)] opacity-75"
                                : "border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:border-[var(--artman-charcoal)]"
                          }`}
                        >
                          <span
                            className={`h-5 w-5 shrink-0 rounded-full ${
                              isLight
                                ? "border border-[var(--artman-sand-strong)]"
                                : "border border-[var(--artman-ink)]/15"
                            }`}
                            style={{ backgroundColor: swatch }}
                            aria-hidden="true"
                          />
                          <span className="flex flex-col items-start text-right leading-tight">
                            <span className="font-bold">{v.color}</span>
                            <span className="artman-tabular text-[11px] opacity-85">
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
                </div>
              </motion.div>
            )}

            {/* Carton Options with Compact 2-Row SizeMixTable */}
            <motion.div {...sectionEnter(0.1)}>
              <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--artman-ink)]">
                    ترکیب کارتن
                  </h2>
                  {availableSizes.length > 0 && (
                    <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                      {formatFaNumber(availableSizes.length)} گزینه
                    </span>
                  )}
                </div>

                {availableSizes.length === 0 ? (
                  <ArtmanEmptyState
                    icon={<Package className="h-5 w-5" aria-hidden="true" />}
                    title="ناموجود"
                    description="لطفاً رنگ دیگری را انتخاب کنید."
                    className="rounded-[16px] border-[var(--artman-border)] bg-[var(--artman-soft)] py-6"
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
                            className={`w-full min-w-0 cursor-pointer rounded-[16px] border p-3 text-right transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] motion-reduce:transform-none disabled:cursor-not-allowed sm:p-3.5 ${
                              !check.allowed
                                ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)] opacity-70"
                                : isSelected
                                  ? "border-[var(--artman-focus-ring,var(--artman-charcoal))] bg-[var(--artman-gold-soft)] ring-2 ring-[var(--artman-focus-ring,var(--artman-gold))]"
                                  : "border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] hover:border-[var(--artman-charcoal)]"
                            }`}
                          >
                            <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="block text-sm font-bold text-[var(--artman-ink)]">
                                  کارتن {formatFaNumber(capacity)} جفتی
                                </span>
                                <span className="mt-0.5 block text-xs text-[var(--artman-ink-muted)]">
                                  {getCartonRangeText(s.pairSizes)}
                                </span>
                              </div>
                              <div className="artman-tabular shrink-0 text-left">
                                <span className="block text-sm font-extrabold text-[var(--artman-ink)]">
                                  {formatToman(unitPrice)}
                                </span>
                                <span
                                  className={`mt-0.5 inline-block text-[11px] font-semibold ${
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
              </div>
            </motion.div>

            {/* Quantity Stepper + Live Animated Summary + In-Flow Primary CTA */}
            <motion.div {...sectionEnter(0.15)}>
              <div className="space-y-4 rounded-[24px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-4 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-5">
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

                    <div className="flex items-center gap-2 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] p-1 shadow-[var(--artman-shadow-soft)]">
                      <button
                        type="button"
                        onClick={handleDecrement}
                        disabled={
                          cartLoading ||
                          quantity <= 1 ||
                          Boolean(variantBlockedReason)
                        }
                        aria-label="کاهش تعداد کارتن"
                        className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--artman-sand)] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span
                        aria-live="polite"
                        className="artman-tabular min-w-[40px] text-center text-base font-black text-[var(--artman-ink)]"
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
                        className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--artman-sand)] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-45"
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
                    <div className="artman-tabular space-y-2.5 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-3.5 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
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
                        <span className="font-bold text-[var(--artman-ink)]">
                          <AnimatedNumber value={quantity} duration={0.22} />{" "}
                          کارتن،{" "}
                          <AnimatedNumber value={totalPairs} duration={0.28} />{" "}
                          جفت
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-2.5">
                        <span className="font-bold text-[var(--artman-ink)]">
                          جمع کل کارتن
                        </span>
                        <div className="text-left">
                          <span className="block text-base font-black text-[var(--artman-ink)] sm:text-lg">
                            <AnimatedNumber
                              value={totalOrderPrice}
                              suffix=" تومان"
                              duration={0.32}
                            />
                          </span>
                          <span className="block text-xs font-semibold text-[var(--artman-gold-ink)]">
                            {formatMillionsLabel(totalOrderPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                <button
                  type="button"
                  disabled={ctaDisabled}
                  onClick={handleAddToCart}
                  className={`inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border px-6 py-3 text-sm font-extrabold shadow-[var(--artman-shadow-soft)] transition-[background-color,border-color,color,transform,box-shadow] duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-charcoal))] motion-reduce:transform-none disabled:cursor-not-allowed sm:min-h-[52px] sm:text-base ${
                    ctaDisabled
                      ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]"
                      : "artman-btn-brand border-transparent bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
                  }`}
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
                </button>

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
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-card)] p-3 text-xs sm:text-sm"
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
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--artman-charcoal)] px-4 py-2 text-xs font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                      >
                        مشاهده سبد خرید
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            {p.description && (
              <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] lg:hidden">
                <h2 className="mb-2 text-sm font-bold text-[var(--artman-ink)]">
                  مشخصات مدل
                </h2>
                <p className="text-sm leading-relaxed break-words text-[var(--artman-ink-muted)]">
                  {p.description}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Add to Cart Bar on Mobile — floats cleanly ABOVE Floating Bottom Navigation */}
      <div
        aria-hidden={!showStickyBar}
        className={`artman-sticky-purchase fixed right-4 left-4 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] z-[35] transition-[transform,opacity] duration-250 motion-reduce:transition-none md:hidden ${
          showStickyBar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-[460px] items-center justify-between gap-2.5 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)]/95 p-2 pr-3.5 shadow-[var(--artman-shadow-elevated)] backdrop-blur-xl">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--artman-ink-muted)]">
              {selectedColorName && (
                <>
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${
                      isSelectedSwatchLight
                        ? "border border-[var(--artman-sand-strong)]"
                        : "border border-[var(--artman-ink)]/15"
                    }`}
                    style={{ backgroundColor: selectedSwatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-bold text-[var(--artman-ink)]">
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
            <p className="artman-tabular mt-0.5 truncate text-[13px] font-black text-[var(--artman-ink)]">
              {totalOrderPrice !== null ? (
                <AnimatedNumber
                  value={totalOrderPrice}
                  suffix=" تومان"
                  duration={0.28}
                />
              ) : (
                `${formatToman(pricing.effectivePairPrice)} / جفت`
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={ctaDisabled}
            onClick={handleAddToCart}
            className={`inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold whitespace-nowrap shadow-[var(--artman-shadow-soft)] transition-[transform,opacity,background-color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-charcoal))] motion-reduce:transform-none disabled:cursor-not-allowed ${
              ctaDisabled
                ? "border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]"
                : "artman-btn-brand bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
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

      {/* Click-to-Zoom Lightbox Modal — themed for both light and dark modes */}
      <AnimatePresence>
        {isLightboxOpen && displayImage && (
          <motion.div
            key="product-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
            className="fixed inset-0 z-50 flex flex-col bg-[var(--artman-bg)]/96 text-[var(--artman-ink)] backdrop-blur-xl"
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
              className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-[var(--artman-ink)] sm:text-base">
                  {product.name}
                </p>
                {selectedColorName && (
                  <p className="text-xs font-medium text-[var(--artman-ink-muted)]">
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
                  className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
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
                  className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-charcoal))]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Lightbox Studio Stage */}
            <div className="relative flex flex-1 items-center justify-center px-4 py-3 sm:px-6 sm:py-6">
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
                    className="absolute right-4 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/95 text-[var(--artman-ink)] shadow-[var(--artman-shadow-card)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:right-6"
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
                    className="absolute left-4 z-10 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/95 text-[var(--artman-ink)] shadow-[var(--artman-shadow-card)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:left-6"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}

              <motion.div
                className={`relative aspect-[4/3] w-full max-w-3xl overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] shadow-[var(--artman-shadow-elevated)] ${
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
                  src={displayImageState.src ?? displayImage}
                  alt={
                    selectedColorName
                      ? `${product.name} — رنگ ${selectedColorName}`
                      : product.name
                  }
                  onError={() =>
                    handleProductImageError(
                      displayImage,
                      displayImageState.isTransparent,
                    )
                  }
                  className={`h-full w-full object-contain object-center p-4 transition-transform duration-200 ease-out motion-reduce:transition-none sm:p-6 ${
                    displayImageState.isTransparent
                      ? ""
                      : "artman-home-photo-blend"
                  }`}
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
                className="flex justify-center gap-2 overflow-x-auto px-4 pb-6"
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
                      className={`h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-[16px] border-2 bg-[var(--artman-media-bg)] p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:h-16 sm:w-16 ${
                        active
                          ? "border-[var(--artman-focus-ring,var(--artman-gold))] ring-2 ring-[var(--artman-focus-ring,var(--artman-gold))]/50"
                          : "border-[var(--artman-border)] opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={img}
                        alt=""
                        className="artman-home-photo-blend h-full w-full object-contain object-center"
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
