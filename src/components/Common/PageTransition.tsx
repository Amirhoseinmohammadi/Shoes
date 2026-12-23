"use client";

import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";

export default function PageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0.92 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0.85 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="min-h-screen w-full overflow-x-clip"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
