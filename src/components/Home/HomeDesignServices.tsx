const SERVICES = [
  "طراحی مدل‌های ورزشی، اسپرت و صندل",
  "قالب‌سازی صنعتی و دستی",
  "طراحی شابلون و ساخت مدل",
] as const;

export default function HomeDesignServices() {
  return (
    <section
      aria-labelledby="home-design-services-title"
      className="w-full pt-8 pb-8 sm:pt-10 sm:pb-10"
    >
      <div className="artman-home-container">
        <div className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] px-6 py-8 text-[var(--artman-inverse-fg)] sm:rounded-[32px] sm:px-10 sm:py-10">
          <h2
            id="home-design-services-title"
            className="text-[24px] leading-snug font-black text-[var(--artman-btn-bg)] sm:text-[30px]"
          >
            طراحی و مدلسازی کفش
          </h2>

          <ul className="mt-4 flex flex-col gap-2 text-[14px] leading-7 font-medium text-[var(--artman-inverse-fg)] opacity-90 sm:flex-row sm:flex-wrap sm:gap-x-8 sm:gap-y-2 sm:text-[15px]">
            {SERVICES.map((service) => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
