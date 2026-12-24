import Link from "next/link";
import { ArrowLeft, Compass, Home, PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <section
      dir="rtl"
      className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4 py-12 text-[#110F13]"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-[#E4E3DE] bg-[#F6F6F5] p-6 text-center shadow-[0_14px_40px_rgba(17,15,19,0.05)] sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[4px]"
          style={{
            background:
              "linear-gradient(110deg, #C9AF0F 0%, #C9AF0F 58%, #110F13 58%, #110F13 100%)",
          }}
        />

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E3D47E] bg-[#FBF7DF] text-[#725E00]">
          <Compass className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="artman-tabular mb-2 text-sm font-extrabold tracking-widest text-[#725E00]">
          خطای ۴۰۴
        </p>
        <h1 className="mb-3 text-2xl font-extrabold text-[#110F13] sm:text-3xl">
          این صفحه پیدا نشد
        </h1>
        <p className="mx-auto mb-8 max-w-md text-sm leading-7 text-[#4B494E]">
          ممکن است نشانی صفحه تغییر کرده باشد یا این محصول دیگر در کاتالوگ فعال
          نباشد. می‌توانید از صفحهٔ اصلی یا فهرست مدل‌ها ادامه دهید.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/products"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-[#C9AF0F] px-6 py-3 text-sm font-bold text-[#110F13] shadow-[0_8px_20px_rgba(201,175,15,0.28)] transition-colors hover:bg-[#B7A11A]"
          >
            <PackageSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>مشاهدهٔ کاتالوگ مدل‌ها</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#110F13] transition-colors hover:border-[#110F13] hover:bg-[#110F13] hover:text-[#FFFFFF]"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت به صفحهٔ اصلی</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
