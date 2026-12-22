import React from "react";
import { OrderStatus } from "@/types/order";
import { ArtmanBadge } from "@/components/artman/ui";

interface StatusBadgeProps {
  status: OrderStatus;
  size?: "sm" | "md";
}

export default function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  return (
    <ArtmanBadge
      status={status}
      className={size === "sm" ? "px-2.5 py-0.5 text-[11px]" : undefined}
    />
  );
}
