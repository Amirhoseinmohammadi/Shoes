import type { Metadata } from "next";
import AdminPreviewApp from "@/components/redesign-preview/admin/AdminPreviewApp";

export const metadata: Metadata = {
  title: "پیش‌نمایش پنل مدیریت — آرتمان شوز",
  description:
    "پیش‌نمایش تعاملی صف سفارش‌های عمده، بررسی وضعیت و ثبت ارسال باربری آرتمان شوز",
};

export default function AdminPreviewPage() {
  return <AdminPreviewApp />;
}
