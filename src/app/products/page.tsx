"use client";

import Shoes from "@/components/Products";
import { useAuth } from "@/contexts/AuthContext";

const ProductsPage = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <section
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4 py-12"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بررسی دسترسی...
          </p>
        </div>
      </section>
    );
  }

  return <Shoes telegramUser={user} />;
};

export default ProductsPage;
