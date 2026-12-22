"use client";

import Shoes from "@/components/Products";
import { useAuth } from "@/contexts/AuthContext";

const ProductsPage = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <section className="min-h-screen bg-gray-100 py-12 dark:bg-[#101113]">
        <div className="container mx-auto px-4">
          <div className="flex min-h-96 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-lime-300 border-t-transparent" />
              <p className="text-gray-600 dark:text-[#afb1b8]">
                در حال بررسی دسترسی...
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return <Shoes telegramUser={user} />;
};

export default ProductsPage;
