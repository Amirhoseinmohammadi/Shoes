"use client";

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { ARTMAN_EASE } from "@/components/artman/ArtmanMotion";

export default function PageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const hasMountedRef = useRef(false);

  useEffect(() => {
    hasMountedRef.current = true;
  }, []);

  const skipAnimation = Boolean(prefersReduced || !hasMountedRef.current);

  return (
    <motion.div
      key={pathname}
      initial={skipAnimation ? false : { opacity: 0.86, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        skipAnimation
          ? { duration: 0 }
          : { duration: 0.2, ease: ARTMAN_EASE }
      }
      className="min-h-screen w-full overflow-x-clip"
    >
      {children}
    </motion.div>
  );
}
