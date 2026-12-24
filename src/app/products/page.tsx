"use client";

import Shoes from "@/components/Products";
import { useAuth } from "@/contexts/AuthContext";

const ProductsPage = () => {
  const { user } = useAuth();

  return <Shoes telegramUser={user} />;
};

export default ProductsPage;
