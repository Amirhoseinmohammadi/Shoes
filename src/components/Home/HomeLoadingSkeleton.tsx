import React from "react";

export default function HomeLoadingSkeleton() {
  return (
    <div className="min-h-screen w-full bg-[var(--artman-bg)] py-4 transition-colors sm:py-6">
      <div className="artman-home-container">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-6">
          <div className="h-72 animate-pulse rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] sm:h-80 sm:rounded-[32px] md:col-span-6 lg:h-[430px]" />
          <div className="h-64 animate-pulse rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-sand)] sm:h-80 sm:rounded-[32px] md:col-span-6 lg:h-[430px]" />
        </div>

        <div className="mt-6 h-12 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-[24px] bg-[var(--artman-soft)] sm:rounded-[26px]"
            />
          ))}
        </div>

        <div className="mt-10">
          <div className="mb-6 h-8 w-52 animate-pulse rounded-full bg-[var(--artman-sand)]" />
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex flex-col rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-2.5 sm:rounded-[28px] sm:p-4"
              >
                <div className="aspect-[1/0.9] w-full animate-pulse rounded-[18px] bg-[var(--artman-soft)] sm:aspect-[1/0.86] sm:rounded-[22px]" />
                <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-[var(--artman-sand)] sm:h-5" />
                <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[var(--artman-soft)]" />
                <div className="mt-4 h-6 w-1/2 animate-pulse rounded bg-[var(--artman-sand)]" />
                <div className="mt-3.5 h-11 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
