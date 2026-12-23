import React from "react";

export interface ArtmanLogoProps {
  variant?: "full" | "mono" | "mark";
  inverted?: boolean;
  className?: string;
  decorative?: boolean;
}

export function ArtmanLogo({
  variant = "full",
  inverted = false,
  className,
  decorative = false,
}: ArtmanLogoProps) {
  const ink = inverted ? "#FFFFFF" : "#110F13";
  const muted = inverted ? "#E4E3DE" : "#4B494E";
  const gold = variant === "mono" ? ink : "#C9AF0F";
  const divider = inverted ? "rgba(255,255,255,0.2)" : "#E4E3DE";
  const pivotFill = variant === "mono" ? (inverted ? "#110F13" : "#FFFFFF") : "#C9AF0F";
  const pencilFill = inverted ? "#110F13" : "#FFFFFF";
  const nibFill = variant === "mono" ? ink : "#C9AF0F";

  if (variant === "mark") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : "Artman Shoes"}
        aria-hidden={decorative ? true : undefined}
        className={className}
      >
        {!decorative && <title>Artman Shoes</title>}
        <g stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 10 L17 42" strokeWidth="3.2" />
          <path d="M32 10 L47 42" strokeWidth="3.2" />
          <path d="M32 6 V10" strokeWidth="2.6" />
          <path d="M22.5 31 Q32 35.5 41.5 31" strokeWidth="2.2" />
          <circle
            cx="32"
            cy="14"
            r="3.4"
            fill={pivotFill}
            stroke={ink}
            strokeWidth="2"
          />
        </g>
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M12 49 C20 49 27 45 33 43 C38 41.5 43 44.5 48 46.5 C51.5 47.8 53 49.5 52 51.5 C51 53 46 53 38 53 H14 C11 53 10 51 12 49 Z"
            stroke={ink}
            strokeWidth="2.2"
          />
          <path d="M15 56 H49" stroke={gold} strokeWidth="2.8" />
          <path
            d="M31.5 44 L34 45.8 M35.5 43 L37.8 45"
            stroke={ink}
            strokeWidth="1.6"
          />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 360 112"
      fill="none"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "ARTMAN Shoes Designer"}
      aria-hidden={decorative ? true : undefined}
      className={className}
    >
      {!decorative && <title>ARTMAN Shoes Designer</title>}

      <g transform="translate(8, 12)" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M12 63 C10 55 13 43 18 37 C21 33 25 34 29 40 C34 46 42 47 50 40 C54 37 59 38 64 43 C72 51 82 54 91 57 C97 59 99 63 97 67 C95 70 89 70 76 70 H19 C13 70 11 67 12 63 Z"
          stroke={ink}
          strokeWidth="2.1"
        />
        <path
          d="M12.5 64.5 C26 65.5 68 65.5 96.5 64"
          stroke={ink}
          strokeWidth="1.6"
        />
        <path
          d="M21 53 C30 57 44 56 54 48"
          stroke={ink}
          strokeWidth="1.4"
        />
        <path
          d="M56 41 L61 44 M60 44.5 L65 47.5 M64 48 L69 51"
          stroke={ink}
          strokeWidth="1.5"
        />

        <g transform="translate(56, 2)">
          <path
            d="M30 8 L8 31 L12.5 34 L34.5 11 Z"
            fill={pencilFill}
            stroke={ink}
            strokeWidth="1.7"
          />
          <path
            d="M8 31 L5 37 L12.5 34"
            fill={nibFill}
            stroke={ink}
            strokeWidth="1.6"
          />
          <path d="M26 12 L30.5 15" stroke={gold} strokeWidth="2.1" />
          <path
            d="M23 19 C28 19 32 16 36 16 C40 16 42 19 39 22 C35 26 28 28 24 27"
            stroke={ink}
            strokeWidth="1.6"
          />
          <path
            d="M34 11 C36 6 42 5 46 8"
            stroke={ink}
            strokeWidth="1.5"
          />
        </g>

        <path d="M12 77 H86 L92 71" stroke={gold} strokeWidth="2.8" />
        <path d="M12 81.5 H52" stroke={ink} strokeWidth="1.6" />
      </g>

      <path d="M118 22 V88" stroke={divider} strokeWidth="1.2" />

      <g
        transform="translate(132, 22)"
        stroke={ink}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Drafting compass A (پرگار) */}
        <path d="M16 4 L2 42" strokeWidth="3.6" />
        <path d="M16 4 L30 42" strokeWidth="3.6" />
        <path d="M16 0 V4" strokeWidth="2.6" />
        <path d="M7.5 29 Q16 33.5 24.5 29" strokeWidth="2.2" />
        <circle
          cx="16"
          cy="9"
          r="3.4"
          fill={pivotFill}
          stroke={ink}
          strokeWidth="2"
        />

        {/* R */}
        <path
          d="M40 42 V5 H54 C60.5 5 64 9 64 14.5 C64 20 60 24 53.5 24 H40 M51 24 L64.5 42"
          strokeWidth="3.4"
        />
        {/* T */}
        <path d="M74 5 H98 M86 5 V42" strokeWidth="3.4" />
        {/* M */}
        <path d="M108 42 V5 L123 28 L138 5 V42" strokeWidth="3.4" />
        {/* A */}
        <path d="M148 42 L162 5 L176 42 M153.5 29 H170.5" strokeWidth="3.4" />
        {/* N */}
        <path d="M186 42 V5 L210 42 V5" strokeWidth="3.4" />
      </g>

      <text
        x="240"
        y="86"
        textAnchor="middle"
        fill={variant === "mono" ? ink : muted}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontSize="16"
        letterSpacing="1.4"
        aria-hidden={decorative ? true : undefined}
      >
        Shoes Designer
      </text>
      <path d="M134 81 H166" stroke={gold} strokeWidth="2" strokeLinecap="round" />
      <path d="M314 81 H342" stroke={gold} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default ArtmanLogo;
