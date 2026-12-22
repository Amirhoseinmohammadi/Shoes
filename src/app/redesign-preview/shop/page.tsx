import React, { Suspense } from "react";
import { ShopPreviewApp } from "@/components/redesign-preview/shop/ShopPreviewApp";

function ShopPreviewFallback() {
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-4 px-3 py-6 sm:px-5">
      <div className="h-14 w-full animate-pulse rounded-[16px] bg-[var(--artman-sand)]" />
      <div className="h-28 w-full animate-pulse rounded-[20px] bg-[var(--artman-sand-soft)]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-64 animate-pulse rounded-[18px] bg-[var(--artman-sand-soft)]"
          />
        ))}
      </div>
    </div>
  );
}

export default function RedesignShopPreviewPage() {
  return (
    <Suspense fallback={<ShopPreviewFallback />}>
      <ShopPreviewApp />
    </Suspense>
  );
}
