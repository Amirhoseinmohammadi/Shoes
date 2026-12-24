import type { Metadata } from "next";
import AdminPreviewApp from "@/components/redesign-preview/admin/AdminPreviewApp";

export const metadata: Metadata = {
  title: "پیش‌نمایش پنل مدیریت — آرتمن شوز",
  description:
    "پیش‌نمایش تعاملی صف سفارش‌های عمده، بررسی وضعیت و ثبت ارسال باربری آرتمن شوز",
};

export default function AdminPreviewPage() {
  return <AdminPreviewApp />;
}
