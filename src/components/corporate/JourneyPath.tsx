import React from 'react';

interface JourneyPathProps {
  pathRef: React.RefObject<SVGPathElement | null>;
  mobileBarRef: React.RefObject<SVGLineElement | null>;
  activeIndex: number;
  isRtl: boolean;
}

/**
 * Winding architectural SVG spine connecting the 4 Client Journey stages.
 * Desktop uses a balanced alternating S-curve; mobile collapses cleanly to a straight vertical line.
 */
export const JourneyPath: React.FC<JourneyPathProps> = ({
  pathRef,
  mobileBarRef,
  activeIndex,
  isRtl,
}) => {
  // Desktop S-curve weaving gently between x=74 and x=166 in a 240x1000 canvas
  const desktopPathD = isRtl
    ? 'M 120 0 C 120 55, 168 72, 168 125 C 168 195, 72 285, 72 375 C 72 465, 168 535, 168 625 C 168 715, 72 785, 72 875 C 72 935, 120 960, 120 1000'
    : 'M 120 0 C 120 55, 72 72, 72 125 C 72 195, 168 285, 168 375 C 168 465, 72 535, 72 625 C 72 715, 168 785, 168 875 C 168 935, 120 960, 120 1000';

  const nodeCoords = [
    { x: isRtl ? 168 : 72, y: 125, num: '01' },
    { x: isRtl ? 72 : 168, y: 375, num: '02' },
    { x: isRtl ? 168 : 72, y: 625, num: '03' },
    { x: isRtl ? 72 : 168, y: 875, num: '04' },
  ];

  return (
    <>
      {/* Desktop winding SVG spine */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden md:block absolute inset-y-0 left-1/2 -translate-x-1/2 w-[240px] h-full"
      >
        <svg
          viewBox="0 0 240 1000"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          {/* Base architectural track */}
          <path
            d={desktopPathD}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* Scroll-drawn active corporate blue path */}
          <path
            ref={pathRef}
            d={desktopPathD}
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            data-testid="journey-svg-progress-path"
          />
        </svg>

        {/* Crisp HTML-positioned anchor rings so circles never stretch vertically */}
        {nodeCoords.map((node, idx) => {
          const isReached = idx <= activeIndex;
          const isCurrent = idx === activeIndex;
          const leftPct = (node.x / 240) * 100;
          const topPct = (node.y / 1000) * 100;
          return (
            <div
              key={node.num}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            >
              <span
                className={`absolute h-10 w-10 rounded-full border transition-all duration-300 ${
                  isCurrent
                    ? 'scale-100 border-[#2563EB]/35 bg-[#2563EB]/8 opacity-100'
                    : 'scale-75 border-transparent bg-transparent opacity-0'
                }`}
              />
              <span
                className={`relative h-5 w-5 rounded-full border-2 transition-all duration-300 flex items-center justify-center ${
                  isReached
                    ? 'bg-[#1D4ED8] border-white shadow-[0_0_0_3px_rgba(29,78,216,0.2)] scale-105'
                    : 'bg-white border-[#CBD5E1] scale-100'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                    isReached ? 'bg-white' : 'bg-[#CBD5E1]'
                  }`}
                />
              </span>
            </div>
          );
        })}
      </div>

      {/* Mobile clean single-column vertical rail */}
      <div
        aria-hidden="true"
        className="pointer-events-none md:hidden absolute top-0 bottom-0 start-4 w-5 -translate-x-1/2 rtl:translate-x-1/2"
      >
        <svg viewBox="0 0 20 1000" preserveAspectRatio="none" className="w-full h-full">
          <line
            x1="10"
            y1="0"
            x2="10"
            y2="1000"
            stroke="#E2E8F0"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          <line
            ref={mobileBarRef}
            x1="10"
            y1="0"
            x2="10"
            y2="1000"
            stroke="#1D4ED8"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </>
  );
};
