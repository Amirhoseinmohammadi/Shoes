import type { Metadata } from "next";
import "@/components/redesign-preview/artman-theme.css";
import PreviewShell from "@/components/redesign-preview/PreviewShell";

export const metadata: Metadata = {
  title: "پیش‌نمایش بازطراحی — آرتمان شوز",
  description: "پیش‌نمایش تعاملی محلی فروشگاه عمده و پنل مدیریت آرتمان شوز",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RedesignPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="artman-surface min-h-screen w-full" dir="rtl">
      <PreviewShell>{children}</PreviewShell>
    </div>
  );
}
