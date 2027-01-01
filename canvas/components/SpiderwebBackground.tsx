import React from 'react';

interface SpiderwebBackgroundProps {
  className?: string;
  /** Subtle intensity preset: 'default' for full pages, 'studio' for IDE workspace */
  variant?: 'default' | 'studio';
}

/**
 * Handcrafted organic spiderweb & geometric silk-mesh ambient layer.
 * - Pure deep black (#000000) dark mode: faint ghostly silver/white silk shimmer.
 * - Pure crisp white (#ffffff) daylight mode: delicate fine charcoal/slate ink shimmer.
 * - Varying radial density masks keep focal edges atmospheric while keeping reading zones ultra-clean.
 */
export const SpiderwebBackground: React.FC<SpiderwebBackgroundProps> = ({
  className = '',
  variant = 'default',
}) => {
  // Generate concentric scalloped silk rings around an anchor point (cx, cy)
  const buildWebPaths = (
    cx: number,
    cy: number,
    maxRadius: number,
    spokes: number,
    rings: number,
    angleOffset = 0,
    sagFactor = 0.085
  ) => {
    const spokePaths: string[] = [];
    const ringPaths: string[] = [];
    const nodes: Array<{ x: number; y: number; r: number }> = [];

    const angles: number[] = [];
    for (let i = 0; i < spokes; i++) {
      // Slight organic variation in spoke spacing
      const jitter = Math.sin(i * 2.3 + angleOffset) * 0.03;
      const a = angleOffset + (i * Math.PI * 2) / spokes + jitter;
      angles.push(a);
      const x2 = cx + Math.cos(a) * maxRadius;
      const y2 = cy + Math.sin(a) * maxRadius;
      spokePaths.push(`M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    }

    for (let rIdx = 1; rIdx <= rings; rIdx++) {
      // Non-linear ring spacing (tighter near hub, airier outward)
      const t = Math.pow(rIdx / rings, 1.28);
      const rad = maxRadius * t;
      let d = '';
      for (let i = 0; i < spokes; i++) {
        const a1 = angles[i];
        const a2 = angles[(i + 1) % spokes];
        const x1 = cx + Math.cos(a1) * rad;
        const y1 = cy + Math.sin(a1) * rad;
        const x2 = cx + Math.cos(a2) * rad;
        const y2 = cy + Math.sin(a2) * rad;

        // Gentle inward catenary sag between spokes
        const midA = a1 + (((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / 2;
        const sagRad = rad * (1 - sagFactor * (0.7 + 0.4 * Math.sin(i + rIdx)));
        const qx = cx + Math.cos(midA) * sagRad;
        const qy = cy + Math.sin(midA) * sagRad;

        if (i === 0) d += `M ${x1.toFixed(1)} ${y1.toFixed(1)} `;
        d += `Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} `;

        // Delicate dewdrop anchor nodes on selective intersections
        if ((i + rIdx) % 3 === 0 && rIdx >= 2 && rIdx <= rings - 1) {
          nodes.push({ x: x1, y: y1, r: rIdx % 2 === 0 ? 1.35 : 0.9 });
        }
      }
      d += 'Z';
      ringPaths.push(d);
    }

    return { spokePaths, ringPaths, nodes };
  };

  // Three asymmetric webs with varying density across the viewport
  const webTopLeft = React.useMemo(() => buildWebPaths(170, 120, 560, 14, 9, 0.18, 0.09), []);
  const webBottomRight = React.useMemo(() => buildWebPaths(1340, 810, 620, 16, 10, 0.42, 0.08), []);
  const webUpperRight = React.useMemo(() => buildWebPaths(1260, 130, 390, 11, 6, 0.75, 0.1), []);

  const opacityClass =
    variant === 'studio'
      ? 'opacity-[0.075] dark:opacity-[0.11]'
      : 'opacity-[0.10] dark:opacity-[0.15]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none ${className}`}
    >
      {/* Subtle atmospheric depth shimmer (keeps pure #000000 / #ffffff base) */}
      <div className="absolute -top-40 -left-40 w-[680px] h-[680px] rounded-full bg-slate-900/[0.03] dark:bg-white/[0.025] blur-3xl" />
      <div className="absolute -bottom-48 -right-40 w-[760px] h-[760px] rounded-full bg-slate-900/[0.03] dark:bg-white/[0.02] blur-3xl" />

      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full text-slate-900 dark:text-white transition-opacity duration-500 ${opacityClass}`}
      >
        <defs>
          {/* Varying density masks: sharper near organic hubs, softly dissolving toward reading areas */}
          <radialGradient id="brainary-web-mask-tl" cx="12%" cy="14%" r="48%">
            <stop offset="0%" stopColor="white" stopOpacity="0.95" />
            <stop offset="45%" stopColor="white" stopOpacity="0.55" />
            <stop offset="80%" stopColor="white" stopOpacity="0.16" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="brainary-web-mask-br" cx="92%" cy="90%" r="52%">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="42%" stopColor="white" stopOpacity="0.48" />
            <stop offset="78%" stopColor="white" stopOpacity="0.14" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="brainary-web-mask-tr" cx="88%" cy="14%" r="32%">
            <stop offset="0%" stopColor="white" stopOpacity="0.7" />
            <stop offset="55%" stopColor="white" stopOpacity="0.28" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="mask-tl">
            <rect width="1440" height="900" fill="url(#brainary-web-mask-tl)" />
          </mask>
          <mask id="mask-br">
            <rect width="1440" height="900" fill="url(#brainary-web-mask-br)" />
          </mask>
          <mask id="mask-tr">
            <rect width="1440" height="900" fill="url(#brainary-web-mask-tr)" />
          </mask>
        </defs>

        {/* Web 1: Upper-Left organic web */}
        <g mask="url(#mask-tl)" fill="none" stroke="currentColor">
          {webTopLeft.spokePaths.map((d, idx) => (
            <path key={`tl-s-${idx}`} d={d} strokeWidth="0.75" strokeOpacity="0.75" />
          ))}
          {webTopLeft.ringPaths.map((d, idx) => (
            <path
              key={`tl-r-${idx}`}
              d={d}
              strokeWidth={idx % 2 === 0 ? '0.7' : '0.45'}
              strokeOpacity={idx < 4 ? '0.85' : '0.55'}
            />
          ))}
          {webTopLeft.nodes.map((n, idx) => (
            <circle key={`tl-n-${idx}`} cx={n.x} cy={n.y} r={n.r} fill="currentColor" fillOpacity="0.65" stroke="none" />
          ))}
        </g>

        {/* Web 2: Lower-Right atmospheric web */}
        <g mask="url(#mask-br)" fill="none" stroke="currentColor">
          {webBottomRight.spokePaths.map((d, idx) => (
            <path key={`br-s-${idx}`} d={d} strokeWidth="0.75" strokeOpacity="0.7" />
          ))}
          {webBottomRight.ringPaths.map((d, idx) => (
            <path
              key={`br-r-${idx}`}
              d={d}
              strokeWidth={idx % 2 === 0 ? '0.7' : '0.45'}
              strokeOpacity={idx < 5 ? '0.8' : '0.5'}
            />
          ))}
          {webBottomRight.nodes.map((n, idx) => (
            <circle key={`br-n-${idx}`} cx={n.x} cy={n.y} r={n.r} fill="currentColor" fillOpacity="0.6" stroke="none" />
          ))}
        </g>

        {/* Web 3: Softer Upper-Right secondary silk cluster */}
        <g mask="url(#mask-tr)" fill="none" stroke="currentColor">
          {webUpperRight.spokePaths.map((d, idx) => (
            <path key={`tr-s-${idx}`} d={d} strokeWidth="0.6" strokeOpacity="0.65" />
          ))}
          {webUpperRight.ringPaths.map((d, idx) => (
            <path key={`tr-r-${idx}`} d={d} strokeWidth="0.55" strokeOpacity="0.6" />
          ))}
          {webUpperRight.nodes.map((n, idx) => (
            <circle key={`tr-n-${idx}`} cx={n.x} cy={n.y} r={n.r} fill="currentColor" fillOpacity="0.5" stroke="none" />
          ))}
        </g>

        {/* Delicate bridging silk threads connecting focal regions */}
        <g fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.5">
          <path d="M 380 80 Q 720 190 1090 110" />
          <path d="M 260 410 Q 700 520 1120 670" />
          <path d="M 110 660 Q 520 790 980 830" />
        </g>
      </svg>
    </div>
  );
};

export default SpiderwebBackground;
