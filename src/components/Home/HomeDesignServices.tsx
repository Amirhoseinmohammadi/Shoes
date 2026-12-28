"use client";

import { useEffect, useRef, useState } from "react";
import { Layers, PenTool, Phone, Ruler } from "lucide-react";
import {
  HOME_CONTACT_FALLBACK_PHONE,
  formatTelHref,
} from "@/lib/home-catalog";

const SERVICES = [
  {
    title: "طراحی مدل‌های ورزشی، اسپرت و صندل",
    Icon: PenTool,
  },
  {
    title: "قالب‌سازی صنعتی و دستی",
    Icon: Layers,
  },
  {
    title: "طراحی شابلون و ساخت مدل",
    Icon: Ruler,
  },
] as const;

interface HomeDesignServicesProps {
  telHref?: string;
}

type DrawState = "idle" | "pending" | "drawn";

export default function HomeDesignServices({
  telHref = formatTelHref(HOME_CONTACT_FALLBACK_PHONE),
}: HomeDesignServicesProps) {
  const blueprintRef = useRef<SVGSVGElement>(null);
  const [drawState, setDrawState] = useState<DrawState>("idle");

  useEffect(() => {
    const el = blueprintRef.current;
    if (!el || typeof window === "undefined") return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      return;
    }

    setDrawState("pending");

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setDrawState("drawn");
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      aria-labelledby="home-design-services-title"
      className="w-full pt-8 pb-8 sm:pt-10 sm:pb-10"
    >
      <div className="artman-home-container">
        <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[var(--artman-inverse-bg)] px-5 py-7 text-white shadow-[var(--artman-shadow-elevated)] sm:rounded-[32px] sm:px-10 sm:py-10 lg:px-12 lg:py-12">
          {/* Subtle architectural accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#F5C518]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-24 h-56 w-56 rounded-full bg-white/[0.04] blur-2xl"
          />

          <div className="relative z-10 grid grid-cols-1 items-center gap-8 md:grid-cols-12 lg:gap-12">
            {/* Right column (RTL start): Editorial copy & CTA */}
            <div className="min-w-0 md:col-span-7">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#F5C518]/30 bg-[#F5C518]/10 px-3.5 py-1 text-[12px] font-semibold text-[#F5C518] sm:text-[13px]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#F5C518]"
                />
                آتلیه طراحی و قالب‌سازی
              </span>

              <h2
                id="home-design-services-title"
                className="mt-4 text-[1.7rem] leading-[1.25] font-black tracking-[-0.02em] text-white sm:text-[2.25rem] lg:text-[2.6rem]"
              >
                طراحی و مدلسازی کفش
              </h2>

              <ul className="mt-6 flex flex-col gap-3 sm:mt-7 sm:gap-3.5">
                {SERVICES.map(({ title, Icon }) => (
                  <li
                    key={title}
                    className="flex items-center gap-3 text-[14px] leading-6 font-medium text-white/90 sm:text-[15.5px]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-[#F5C518]">
                      <Icon
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="min-w-0">{title}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 sm:mt-8">
                <a
                  href={telHref}
                  className="artman-pressable inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-[#F5C518] px-6 py-2.5 text-[14px] font-extrabold text-[#1E1C1F] hover:bg-[#ffcf2c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C518] sm:px-7 sm:text-[15px]"
                >
                  <Phone
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>مشاوره طراحی و تولید</span>
                </a>
              </div>
            </div>

            {/* Left column (RTL end): Footwear engineering blueprint SVG */}
            <div className="flex items-center justify-center md:col-span-5">
              <div className="relative flex w-full max-w-[420px] items-center justify-center rounded-[22px] border border-white/10 bg-black/20 p-4 sm:rounded-[26px] sm:p-5">
                <svg
                  ref={blueprintRef}
                  data-draw-state={drawState}
                  viewBox="0 0 420 260"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="artman-blueprint-svg h-auto w-full max-w-[420px] select-none"
                >
                  {/* Subtle drafting grid */}
                  <g stroke="rgba(255,255,255,0.06)" strokeWidth="0.75">
                    <line x1="20" y1="44" x2="400" y2="44" />
                    <line x1="20" y1="88" x2="400" y2="88" />
                    <line x1="20" y1="132" x2="400" y2="132" />
                    <line x1="20" y1="176" x2="400" y2="176" />
                    <line x1="20" y1="220" x2="400" y2="220" />
                    <line x1="68" y1="18" x2="68" y2="238" />
                    <line x1="126" y1="18" x2="126" y2="238" />
                    <line x1="184" y1="18" x2="184" y2="238" />
                    <line x1="242" y1="18" x2="242" y2="238" />
                    <line x1="300" y1="18" x2="300" y2="238" />
                    <line x1="358" y1="18" x2="358" y2="238" />
                  </g>

                  {/* Drafting compass arcs */}
                  <circle
                    cx="154"
                    cy="152"
                    r="112"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="0.9"
                    strokeDasharray="3 5"
                  />
                  <path
                    d="M 284 42 A 140 140 0 0 1 368 188"
                    stroke="#F5C518"
                    strokeOpacity="0.35"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <path
                    d="M 88 214 A 92 92 0 0 1 68 88"
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth="0.85"
                  />

                  {/* Baseline & caliper ruler ticks */}
                  <g stroke="rgba(255,255,255,0.28)" strokeWidth="0.9">
                    <line x1="42" y1="204" x2="378" y2="204" />
                    <line x1="68" y1="204" x2="68" y2="210" />
                    <line x1="97" y1="204" x2="97" y2="208" />
                    <line x1="126" y1="204" x2="126" y2="212" />
                    <line x1="155" y1="204" x2="155" y2="208" />
                    <line x1="184" y1="204" x2="184" y2="212" />
                    <line x1="213" y1="204" x2="213" y2="208" />
                    <line x1="242" y1="204" x2="242" y2="212" />
                    <line x1="271" y1="204" x2="271" y2="208" />
                    <line x1="300" y1="204" x2="300" y2="212" />
                    <line x1="329" y1="204" x2="329" y2="208" />
                    <line x1="358" y1="204" x2="358" y2="210" />
                  </g>

                  {/* Corner registration marks */}
                  <g stroke="rgba(245,197,24,0.45)" strokeWidth="1">
                    <path d="M 18 30 L 18 18 L 30 18" />
                    <path d="M 390 18 L 402 18 L 402 30" />
                    <path d="M 18 230 L 18 242 L 30 242" />
                    <path d="M 390 242 L 402 242 L 402 230" />
                  </g>

                  {/* Secondary construction silhouette (upper & heel reference) */}
                  <path
                    d="M 80 148 C 72 114, 92 78, 128 72 C 150 68, 162 94, 184 96 C 216 98, 244 128, 286 144 C 318 156, 354 156, 358 178 C 360 190, 348 198, 330 200 L 96 200 C 80 200, 74 188, 76 172 Z"
                    fill="rgba(245,197,24,0.045)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1"
                    strokeDasharray="5 4"
                  />

                  {/* Primary stylized shoe last / side silhouette */}
                  <path
                    d="M 74 176 C 72 152, 82 126, 92 104 C 102 80, 118 68, 138 68 C 152 68, 158 88, 178 96 C 204 106, 224 128, 260 144 C 294 158, 336 160, 350 176 C 356 183, 352 192, 340 195 C 308 202, 264 202, 212 200 C 170 198, 126 202, 92 200 C 80 199, 75 190, 74 176 Z"
                    stroke="#F5C518"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    pathLength={1}
                    className="artman-draw-path"
                    style={{ ["--draw-delay" as string]: "0ms" }}
                  />

                  {/* Sole & toe-spring profile */}
                  <path
                    d="M 78 184 C 122 188, 172 182, 224 184 C 274 186, 318 184, 348 174"
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    pathLength={1}
                    className="artman-draw-path"
                    style={{ ["--draw-delay" as string]: "180ms" }}
                  />
                  <path
                    d="M 88 192 C 132 195, 180 191, 228 193 C 274 195, 314 192, 342 186"
                    stroke="#F5C518"
                    strokeOpacity="0.6"
                    strokeWidth="1"
                    strokeLinecap="round"
                    pathLength={1}
                    className="artman-draw-path"
                    style={{ ["--draw-delay" as string]: "260ms" }}
                  />

                  {/* Internal pattern / panel seam lines */}
                  <path
                    d="M 102 184 C 118 164, 134 142, 138 112"
                    stroke="rgba(255,255,255,0.4)"
                    strokeWidth="1.1"
                    pathLength={1}
                    className="artman-draw-path"
                    style={{ ["--draw-delay" as string]: "340ms" }}
                  />
                  <path
                    d="M 152 184 C 166 156, 184 134, 218 122"
                    stroke="#F5C518"
                    strokeOpacity="0.65"
                    strokeWidth="1.1"
                    pathLength={1}
                    className="artman-draw-path"
                    style={{ ["--draw-delay" as string]: "420ms" }}
                  />
                  <path
                    d="M 192 106 L 236 138"
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />

                  {/* Vertical heel height dimension line */}
                  <g stroke="rgba(255,255,255,0.48)" strokeWidth="0.9">
                    <line x1="46" y1="68" x2="46" y2="200" />
                    <line x1="40" y1="68" x2="54" y2="68" />
                    <line x1="40" y1="200" x2="54" y2="200" />
                    <line
                      x1="54"
                      y1="68"
                      x2="132"
                      y2="68"
                      strokeDasharray="2 3"
                      strokeOpacity="0.4"
                    />
                  </g>

                  {/* Horizontal length dimension line */}
                  <g stroke="#F5C518" strokeOpacity="0.72" strokeWidth="0.9">
                    <line x1="74" y1="228" x2="352" y2="228" />
                    <line x1="74" y1="222" x2="74" y2="234" />
                    <line x1="352" y1="222" x2="352" y2="234" />
                    <line
                      x1="74"
                      y1="196"
                      x2="74"
                      y2="222"
                      strokeDasharray="2 3"
                      strokeOpacity="0.45"
                    />
                    <line
                      x1="352"
                      y1="184"
                      x2="352"
                      y2="222"
                      strokeDasharray="2 3"
                      strokeOpacity="0.45"
                    />
                  </g>

                  {/* Precision crosshair & key geometry nodes */}
                  <g>
                    <circle cx="138" cy="68" r="3" fill="#F5C518" />
                    <circle cx="178" cy="96" r="2.5" fill="white" />
                    <circle cx="260" cy="144" r="2.5" fill="white" />
                    <circle
                      cx="350"
                      cy="176"
                      r="5"
                      stroke="#F5C518"
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />
                    <circle cx="350" cy="176" r="2" fill="#F5C518" />
                    {/* Compass center crosshair */}
                    <line
                      x1="146"
                      y1="152"
                      x2="162"
                      y2="152"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="0.85"
                    />
                    <line
                      x1="154"
                      y1="144"
                      x2="154"
                      y2="160"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="0.85"
                    />
                  </g>

                  {/* Technical CAD annotations */}
                  <g
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                    fontSize="9"
                    letterSpacing="0.08em"
                  >
                    <text
                      x="213"
                      y="243"
                      textAnchor="middle"
                      fill="#F5C518"
                      fillOpacity="0.85"
                    >
                      LAST-01 · 268MM
                    </text>
                    <text
                      x="38"
                      y="138"
                      textAnchor="middle"
                      fill="rgba(255,255,255,0.58)"
                      transform="rotate(-90 38 138)"
                    >
                      H 92MM
                    </text>
                    <text
                      x="332"
                      y="52"
                      textAnchor="end"
                      fill="rgba(255,255,255,0.52)"
                    >
                      R42 / ±0.5
                    </text>
                    <text
                      x="332"
                      y="65"
                      textAnchor="end"
                      fill="#F5C518"
                      fillOpacity="0.72"
                    >
                      SCALE 1:1
                    </text>
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
