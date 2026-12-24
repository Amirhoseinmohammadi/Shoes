"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

interface HeroSlide {
  image: string;
  title: string;
  subtitle: string;
  cta: string;
  ctaLink: string;
}

const heroSlides: HeroSlide[] = [
  {
    image: "/images/products/doKhat/doKhat-sefid-kerem.webp",
    title: "کفش‌های ورزشی مدرن",
    subtitle: "طراحی‌شده برای راحتی و سبکی",
    cta: "مشاهده مدل‌ها",
    ctaLink: "/products",
  },
  {
    image: "/images/products/jordan/jordan-tosi.webp",
    title: "مجموعه جردن",
    subtitle: "هر کارتن یک رنگ، با سایزبندی متنوع",
    cta: "مشاهده و ثبت سفارش",
    ctaLink: "/products?brand=jordan",
  },
  {
    image: "/images/products/lacoste/lacoste-sefid-abi.webp",
    title: "مدل لاکوست",
    subtitle: "مناسب فروش روزمره و ویترین فروشگاه",
    cta: "مشاهده مدل‌ها",
    ctaLink: "/products?brand=lacoste",
  },
];

const HeroSlider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setIsTransitioning(true);
      setTimeout(() => {
        setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
        setIsTransitioning(false);
      }, 500);
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  const handleDotClick = (index: number) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentSlide(index);
      setIsTransitioning(false);
    }, 500);
  };

  const slide = heroSlides[currentSlide];

  return (
    <div
      className="relative w-full overflow-hidden bg-[var(--artman-inverse-bg)]"
      style={{ minHeight: "500px" }}
    >
      <div className="absolute inset-0">
        <Image
          src={slide.image}
          alt={slide.title}
          fill
          className={`object-cover transition-opacity duration-500 ${
            isTransitioning ? "scale-105 opacity-30" : "scale-100 opacity-100"
          }`}
          priority
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--artman-inverse-bg)]/85 via-[var(--artman-inverse-bg)]/55 to-transparent"></div>
      </div>

      <div className="relative z-10 flex h-full flex-col items-start justify-center px-6 py-12 md:px-12 md:py-16">
        <div className="w-full text-[var(--artman-inverse-fg)] md:w-2/3">
          <h1
            className={`mb-4 text-4xl leading-tight font-extrabold transition-all duration-700 md:text-5xl ${
              isTransitioning
                ? "translate-y-4 opacity-0"
                : "translate-y-0 opacity-100"
            }`}
          >
            {slide.title}
          </h1>

          <p
            className={`mb-8 text-lg text-[var(--artman-inverse-fg)]/90 transition-all delay-100 duration-700 ${
              isTransitioning
                ? "translate-y-4 opacity-0"
                : "translate-y-0 opacity-100"
            }`}
          >
            {slide.subtitle}
          </p>

          <Link
            href={slide.ctaLink}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] shadow-md transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            {slide.cta}
          </Link>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 z-20 flex -translate-x-1/2 gap-3">
        {heroSlides.map((_, index) => (
          <button
            key={index}
            onClick={() => handleDotClick(index)}
            className={`h-3 rounded-full transition-all duration-300 ${
              currentSlide === index
                ? "w-8 bg-[var(--artman-gold)]"
                : "w-3 bg-[var(--artman-inverse-fg)]/50 hover:bg-[var(--artman-inverse-fg)]/70"
            }`}
            aria-label={`رفتن به اسلاید ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
};

export default HeroSlider;
