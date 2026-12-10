import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

export function TalassicoLogoMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-white ring-1 ring-[var(--t-border-strong)]/45 shadow-xs overflow-hidden shrink-0 ${className}`}
      aria-hidden="true"
    >
      <img
        src="/assets/aistudio/Ocean_Wave_Marine_Analytics_Emblem_39e8b7f5.png"
        alt=""
        className="w-full h-full object-contain scale-[1.42] select-none pointer-events-none"
      />
    </span>
  );
}

export const AquaLogoMark = TalassicoLogoMark;

const HELIX_PAIRS: Array<{ left: string; right: string; y: number }> = [
  { left: 'A', right: 'T', y: 58 },
  { left: 'G', right: 'C', y: 92 },
  { left: 'C', right: 'G', y: 126 },
  { left: 'T', right: 'A', y: 160 },
  { left: 'A', right: 'T', y: 194 },
  { left: 'G', right: 'C', y: 228 },
  { left: 'T', right: 'A', y: 262 },
  { left: 'C', right: 'G', y: 296 },
];

const CURRENT_BUBBLES: Array<{ cx: number; cy: number; r: number; delay: number }> = [
  { cx: 162, cy: 290, r: 2.4, delay: 0 },
  { cx: 215, cy: 248, r: 1.8, delay: 1.2 },
  { cx: 274, cy: 296, r: 2.1, delay: 0.6 },
  { cx: 398, cy: 268, r: 2.3, delay: 1.8 },
  { cx: 432, cy: 196, r: 1.9, delay: 0.4 },
];

export function HeroMarineScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  // Unconditional MotionValue transforms (Rules of Hooks compliant)
  const unzipSpread = useTransform(scrollYProgress, [0, 0.7], [0, 26]);
  const leftStrandX = useTransform(unzipSpread, (v) => -v * 0.45);
  const rightStrandX = useTransform(unzipSpread, (v) => v * 0.45);
  const leftBaseX = useTransform(unzipSpread, (v) => -v * 0.55);
  const rightBaseX = useTransform(unzipSpread, (v) => v * 0.55);
  const baseOpacity = useTransform(scrollYProgress, [0.05, 0.55], [0.55, 1]);
  const bondDash = useTransform(scrollYProgress, [0, 0.6], [1, 0.25]);
  const helixTilt = useTransform(scrollYProgress, [0, 1], [0, 7]);

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 sm:p-5 transition-colors duration-200"
      aria-label="Scientific line-art illustration of marine fauna, kelp, and an unzipping DNA helix"
    >
      {/* Editorial plate header inside illustration frame */}
      <div className="mb-3 flex items-center justify-between border-b border-[var(--t-border)] pb-2 text-xs text-[var(--t-ink-muted)] font-mono">
        <span>Plate I — Marine Biodiversity &amp; Molecular Diagnostics</span>
        <span>COI / 16S Reference</span>
      </div>

      <svg
        viewBox="0 0 640 380"
        className="w-full h-auto block"
        role="img"
        aria-label="Animated line art of swaying kelp, drifting fish, pulsing jellyfish, and DNA helix"
      >
        {/* Subtle scientific coordinate grid */}
        <defs>
          <pattern id="plateGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="var(--t-grid-line)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="640" height="380" fill="url(#plateGrid)" />

        {/* Baseline depth contour lines */}
        <path
          d="M 16 334 Q 160 320 320 338 T 624 330"
          fill="none"
          stroke="var(--t-ink)"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        <path
          d="M 16 348 Q 180 358 360 344 T 624 352"
          fill="none"
          stroke="var(--t-ink)"
          strokeOpacity="0.12"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Gentle rising water-column particles */}
        {CURRENT_BUBBLES.map((b) => (
          <motion.circle
            key={`${b.cx}-${b.cy}`}
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill="var(--t-surface)"
            stroke="var(--t-accent)"
            strokeOpacity="0.55"
            strokeWidth="1"
            animate={
              shouldReduceMotion
                ? undefined
                : { y: [0, -28, -48], opacity: [0.15, 0.7, 0.1] }
            }
            transition={{
              duration: 7.5,
              delay: b.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* Swaying Kelp Fronds */}
        <motion.g
          style={{ transformOrigin: '86px 350px' }}
          animate={shouldReduceMotion ? undefined : { rotate: [-2.4, 2.4, -2.4] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M 86 352 C 74 295, 102 250, 80 190 C 64 146, 95 106, 78 64"
            fill="none"
            stroke="var(--t-secondary)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M 83 280 C 52 266, 44 242, 66 234 C 78 246, 82 264, 83 280 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.4"
          />
          <path
            d="M 86 226 C 118 214, 128 190, 106 182 C 92 194, 88 210, 86 226 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.4"
          />
          <path
            d="M 80 156 C 48 142, 42 120, 64 114 C 75 124, 79 140, 80 156 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.4"
          />
          <path
            d="M 82 104 C 112 94, 118 74, 98 68 C 88 78, 84 90, 82 104 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.4"
          />
        </motion.g>

        <motion.g
          style={{ transformOrigin: '132px 350px' }}
          animate={shouldReduceMotion ? undefined : { rotate: [2.2, -2.6, 2.2] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M 132 352 C 145 305, 118 260, 138 214 C 150 182, 128 150, 140 122"
            fill="none"
            stroke="var(--t-secondary)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M 134 294 C 160 284, 166 264, 148 258 C 138 268, 136 282, 134 294 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.3"
          />
          <path
            d="M 131 238 C 106 228, 102 210, 120 204 C 128 214, 130 226, 131 238 Z"
            fill="var(--t-secondary-bg)"
            stroke="var(--t-secondary)"
            strokeWidth="1.3"
          />
        </motion.g>

        {/* Line-Art Fish */}
        <motion.g
          style={{ transformOrigin: '280px 154px' }}
          animate={
            shouldReduceMotion
              ? undefined
              : { x: [0, 18, 0, -10, 0], y: [0, -7, 2, -4, 0], rotate: [0, -1.2, 0.8, -0.6, 0] }
          }
          transition={{ duration: 10.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M 186 154 C 220 112, 294 114, 338 148 C 354 134, 372 122, 382 118 C 374 138, 374 168, 382 188 C 370 182, 354 170, 338 158 C 294 194, 222 196, 186 154 Z"
            fill="var(--t-surface)"
            stroke="var(--t-ink)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M 244 123 C 258 98, 286 96, 304 124"
            fill="var(--t-surface-tint)"
            fillOpacity="0.8"
            stroke="var(--t-ink)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M 248 183 C 254 202, 272 204, 282 184"
            fill="none"
            stroke="var(--t-ink)"
            strokeWidth="1.5"
          />
          <motion.path
            style={{ transformOrigin: '234px 164px' }}
            animate={shouldReduceMotion ? undefined : { rotate: [0, 5, 0] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            d="M 232 158 C 244 166, 248 176, 238 182 C 230 176, 228 166, 232 158 Z"
            fill="var(--t-accent)"
            fillOpacity="0.28"
            stroke="var(--t-ink)"
            strokeWidth="1.4"
          />
          <path
            d="M 224 132 C 234 146, 234 164, 222 176"
            fill="none"
            stroke="var(--t-accent)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="206" cy="148" r="4.2" fill="var(--t-surface)" stroke="var(--t-ink)" strokeWidth="1.8" />
          <circle cx="206" cy="148" r="1.7" fill="var(--t-ink)" />
          <path
            d="M 238 150 Q 286 144 334 152"
            fill="none"
            stroke="var(--t-ink)"
            strokeOpacity="0.45"
            strokeWidth="1.1"
            strokeDasharray="3 3"
          />
          <line x1="348" y1="150" x2="374" y2="132" stroke="var(--t-ink)" strokeOpacity="0.5" strokeWidth="1" />
          <line x1="348" y1="154" x2="376" y2="154" stroke="var(--t-ink)" strokeOpacity="0.5" strokeWidth="1" />
          <line x1="348" y1="158" x2="374" y2="174" stroke="var(--t-ink)" strokeOpacity="0.5" strokeWidth="1" />
        </motion.g>

        {/* Line-Art Jellyfish */}
        <motion.g
          style={{ transformOrigin: '336px 245px' }}
          animate={
            shouldReduceMotion
              ? undefined
              : { y: [0, -14, 0], x: [0, 5, 0], scaleX: [1, 0.94, 1.03, 1], scaleY: [1, 1.06, 0.96, 1] }
          }
          transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M 304 252 C 304 214, 368 214, 368 252 C 352 246, 320 246, 304 252 Z"
            fill="var(--t-accent)"
            fillOpacity="0.2"
            stroke="var(--t-ink)"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M 336 223 L 336 247" stroke="var(--t-accent)" strokeWidth="1.4" />
          <path d="M 322 227 C 318 236, 318 244, 318 249" fill="none" stroke="var(--t-ink)" strokeOpacity="0.45" strokeWidth="1.1" />
          <path d="M 350 227 C 354 236, 354 244, 354 249" fill="none" stroke="var(--t-ink)" strokeOpacity="0.45" strokeWidth="1.1" />
          <path
            d="M 314 250 C 308 272, 322 290, 314 314"
            fill="none"
            stroke="var(--t-ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M 328 248 C 334 274, 320 296, 329 322"
            fill="none"
            stroke="var(--t-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 344 248 C 338 272, 352 292, 344 318"
            fill="none"
            stroke="var(--t-ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M 358 250 C 364 268, 354 288, 360 308"
            fill="none"
            stroke="var(--t-ink)"
            strokeOpacity="0.7"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </motion.g>

        {/* DNA Helix */}
        <motion.g
          style={{
            rotate: shouldReduceMotion ? 0 : helixTilt,
            transformOrigin: '520px 180px',
          }}
        >
          <motion.g
            animate={shouldReduceMotion ? undefined : { y: [-3, 3, -3] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.path
              d="M 484 42 C 556 76, 484 126, 520 176 C 556 226, 484 276, 520 324"
              fill="none"
              stroke="var(--t-ink)"
              strokeWidth="2.4"
              strokeLinecap="round"
              style={{ x: shouldReduceMotion ? 0 : leftStrandX }}
            />
            <motion.path
              d="M 556 42 C 484 76, 556 126, 520 176 C 484 226, 556 276, 520 324"
              fill="none"
              stroke="var(--t-accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              style={{ x: shouldReduceMotion ? 0 : rightStrandX }}
            />

            {HELIX_PAIRS.map((pair, idx) => {
              const offset = idx % 2 === 0 ? 18 : 14;
              return (
                <g key={pair.y}>
                  <motion.line
                    x1={520 - offset}
                    y1={pair.y}
                    x2={520 + offset}
                    y2={pair.y}
                    stroke="var(--t-ink)"
                    strokeWidth="1.4"
                    strokeDasharray="3 3"
                    style={{ opacity: shouldReduceMotion ? 0.65 : bondDash }}
                  />
                  <motion.circle
                    cx={520}
                    cy={pair.y}
                    r="2"
                    fill={idx % 2 === 0 ? 'var(--t-secondary)' : 'var(--t-accent)'}
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: [0.25, 0.9, 0.25], scale: [0.85, 1.25, 0.85] }
                    }
                    transition={{
                      duration: 3.2,
                      delay: idx * 0.28,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                  <motion.text
                    x={520 - offset - 11}
                    y={pair.y + 4}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    fill="var(--t-ink)"
                    style={{
                      opacity: shouldReduceMotion ? 0.95 : baseOpacity,
                      x: shouldReduceMotion ? 0 : leftBaseX,
                    }}
                  >
                    {pair.left}
                  </motion.text>
                  <motion.text
                    x={520 + offset + 4}
                    y={pair.y + 4}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    fill="var(--t-accent-text)"
                    style={{
                      opacity: shouldReduceMotion ? 0.95 : baseOpacity,
                      x: shouldReduceMotion ? 0 : rightBaseX,
                    }}
                  >
                    {pair.right}
                  </motion.text>
                </g>
              );
            })}
          </motion.g>
        </motion.g>

        <text x="20" y="366" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="var(--t-ink-muted)">
          fig. 1a: teleostei · fig. 1b: cnidaria · fig. 1c: macroalgae · fig. 1d: nucleotide strand
        </text>
      </svg>
    </div>
  );
}

export function DeveloperAvatarArt({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Illustrative monogram avatar for Parimi Gayatri Srivarshini"
    >
      <rect width="120" height="120" rx="12" fill="var(--t-surface-tint)" stroke="var(--t-ink)" strokeWidth="1.5" />
      <circle cx="60" cy="46" r="18" fill="var(--t-surface)" stroke="var(--t-ink)" strokeWidth="1.8" />
      <path
        d="M28 102C28 82.1177 42.3269 68 60 68C77.6731 68 92 82.1177 92 102"
        fill="var(--t-surface)"
        stroke="var(--t-ink)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M42 44C42 32 50 25 60 25C70 25 78 32 78 44"
        stroke="var(--t-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="75" cy="34" r="4" fill="var(--t-accent)" />
      <path
        d="M18 18C24 14 30 22 36 18"
        stroke="var(--t-secondary)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <text
        x="60"
        y="94"
        textAnchor="middle"
        fontSize="11"
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="600"
        fill="var(--t-ink)"
      >
        PGS
      </text>
    </svg>
  );
}

export function EmptySpecimenDishSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="34" fill="var(--t-surface)" stroke="var(--t-ink)" strokeWidth="1.5" />
      <circle cx="48" cy="48" r="26" stroke="var(--t-border-strong)" strokeWidth="1.2" strokeDasharray="3 3" />
      <path
        d="M36 48C41 42 55 42 60 48C55 54 41 54 36 48Z"
        stroke="var(--t-accent)"
        strokeWidth="1.6"
        fill="var(--t-accent)"
        fillOpacity="0.14"
      />
      <circle cx="48" cy="48" r="3" fill="var(--t-ink)" />
    </svg>
  );
}
