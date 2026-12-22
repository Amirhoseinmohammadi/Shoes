import Image from "next/image";
import Link from "next/link";

export default function WholesaleHero() {
  return (
    <section
      dir="rtl"
      className="mx-auto mt-5 grid max-w-6xl items-center overflow-hidden rounded-3xl bg-[#1c1e21] text-white sm:grid-cols-2"
    >
      <div className="px-8 py-9 md:px-12">
        <p className="mb-3 text-sm text-lime-300">
          Artmanshoes • فروش عمده کفش
        </p>
        <h1 className="text-4xl leading-snug font-black md:text-5xl">
          هر قدم،
          <br />
          <span className="text-lime-300">به سبک خودت</span>
        </h1>
        <p className="my-5 text-gray-200">
          کارتن‌های تک‌رنگ ۱۰ و ۱۲ جفتی با ترکیب سایز مشخص
        </p>
        <Link
          href="#catalog"
          className="inline-block rounded-xl bg-lime-300 px-5 py-3 font-bold text-black"
        >
          مشاهدهٔ مدل‌ها ←
        </Link>
      </div>
      <div className="relative h-52 sm:h-96">
        <Image
          src="/images/products/jordan/jordan-kerem.webp"
          alt="کفش جردن کرم"
          fill
          priority
          sizes="(max-width:640px) 100vw, 50vw"
          className="object-cover mix-blend-lighten"
        />
      </div>
    </section>
  );
}
