import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import {
  resolveHomeHeroImage,
  type HomeProduct,
  type HomeVariantSnapshot,
} from "@/lib/home-catalog";

interface HomeHeroProps {
  featured: { product: HomeProduct; snapshot: HomeVariantSnapshot } | null;
  telHref: string;
}

export default function HomeHero({ featured, telHref }: HomeHeroProps) {
  const { imageUrl: heroImage, isTransparentCutout } =
    resolveHomeHeroImage(featured);
  const heroAlt = featured
    ? `${featured.product.name}${featured.snapshot.color ? ` - رنگ ${featured.snapshot.color}` : ""} | آرتمن شوز`
    : "محصول منتخب آرتمن شوز";

  return (
    <section
      aria-label="معرفی آرتمن شوز"
      className="w-full overflow-x-clip pt-2 pb-4 sm:pt-3 sm:pb-8"
    >
      <div className="artman-home-container">
        <div className="grid grid-cols-1 items-stretch gap-3.5 sm:gap-5 md:grid-cols-12 md:gap-6">
          {/* Right column (RTL start): Surface editorial hero card */}
          <div className="artman-hero-card relative z-20 flex flex-col justify-center rounded-[26px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 sm:rounded-[32px] sm:p-9 md:col-span-6 lg:p-12">
            <span className="w-fit rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-[11.5px] font-medium text-[var(--artman-ink)] sm:px-3.5 sm:py-1.5 sm:text-[13px]">
              فروش عمده • تولیدی هیدج
            </span>

            <h1 className="artman-hero-title mt-2.5 text-[1.625rem] leading-[1.22] font-black tracking-[-0.02em] text-[var(--artman-ink)] min-[400px]:text-[1.8rem] sm:mt-6 sm:text-[2.9rem] lg:text-[3.5rem]">
              <span className="block">قدم‌های کوچک،</span>
              <span className="artman-hero-highlight mt-1 inline-block rounded-[10px] bg-[var(--artman-btn-bg)] px-2.5 py-0.5 leading-[1.2] text-[var(--artman-btn-fg)] sm:mt-1.5 sm:px-3.5">
                فروش بزرگ.
              </span>
            </h1>

            <p className="mt-2.5 max-w-[430px] text-[13.5px] leading-6 font-normal text-[var(--artman-ink-muted)] sm:mt-6 sm:text-[17px] sm:leading-8">
              کفش بچگانه کارتنی، مستقیم از تولیدی. هر کارتن یک رنگ، ۱۰ یا ۱۲ جفت.
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:mt-7 sm:gap-3">
              <a
                href="#catalog"
                className="artman-btn-brand artman-pressable inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-5 py-2 text-[13.5px] font-extrabold text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)] sm:min-h-[48px] sm:px-7 sm:py-2.5 sm:text-[15px]"
              >
                دیدن قیمت‌ها
              </a>
              <a
                href={telHref}
                className="artman-btn-outline-pill artman-pressable inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 py-2 text-[13.5px] font-bold text-[var(--artman-ink)] hover:bg-[var(--artman-soft)] sm:min-h-[48px] sm:px-7 sm:py-2.5 sm:text-[15px]"
              >
                تماس با فروش
              </a>
            </div>
          </div>

          {/* Left column (RTL end): Dark frame with yellow diagonal cuts */}
          <div className="artman-home-hero-frame relative z-10 flex min-h-[220px] items-center justify-center overflow-visible rounded-[26px] border border-[var(--artman-border)] p-3 sm:min-h-[370px] sm:rounded-[32px] sm:p-6 md:col-span-6 lg:min-h-[430px] lg:p-7">
            {featured && heroImage ? (
              <Link
                href={`/products/${featured.product.id}`}
                aria-label={`مشاهده جزئیات ${featured.product.name}`}
                className="artman-hero-stage artman-hero-stage-link relative z-10 flex h-full min-h-[200px] w-full flex-col items-center justify-center overflow-visible sm:min-h-[310px]"
              >
                <div className="artman-hero-shoe-enter relative flex h-full min-h-[190px] w-full items-center justify-center sm:min-h-[290px]">
                  <div className="artman-hero-shoe-hover relative h-full min-h-[190px] w-full sm:min-h-[290px]">
                    <Image
                      src={heroImage}
                      alt={heroAlt}
                      fill
                      priority
                      fetchPriority="high"
                      sizes="(max-width: 767px) 92vw, (max-width: 1200px) 48vw, 600px"
                      className={
                        isTransparentCutout
                          ? "artman-hero-shoe-img scale-[1.24] object-contain sm:scale-[1.3] lg:scale-[1.36] lg:-translate-x-2"
                          : "artman-hero-shoe-img scale-[1.06] object-contain"
                      }
                    />
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="artman-hero-shadow pointer-events-none relative z-0 -mt-3 h-5 w-[64%] max-w-[340px] rounded-full sm:-mt-5 sm:h-6"
                />
              </Link>
            ) : (
              <div className="artman-hero-stage relative z-10 flex h-full min-h-[196px] w-full flex-col items-center justify-center gap-2 rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-hero-stage-bg)] p-6 text-center text-[var(--artman-ink-muted)] sm:min-h-[310px] sm:rounded-[26px]">
                <ImageOff className="h-9 w-9 opacity-60" aria-hidden="true" />
                <span className="text-sm font-medium">
                  تصویر محصول منتخب پس از ثبت کالا نمایش داده می‌شود.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
