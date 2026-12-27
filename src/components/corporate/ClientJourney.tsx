import React, { useEffect, useRef, useState } from 'react';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';
import { ensureGsapRegistered, prefersReducedMotion } from '../../lib/corporateMotion';
import { computeJourneyStepProgress } from '../../utils/corporateExperience';
import { JourneyPath } from './JourneyPath';
import { JourneyStep } from './JourneyStep';

interface ClientJourneyProps {
  config: CorporateExperienceConfig;
  lang: 'ar' | 'en';
}

export const ClientJourney: React.FC<ClientJourneyProps> = ({ config, lang }) => {
  const ar = lang === 'ar';
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const mobileBarRef = useRef<SVGLineElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const stages = config.journeyStages.slice(0, 4);

  useEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    const { gsap, ScrollTrigger } = ensureGsapRegistered();
    const reduced = prefersReducedMotion();
    const desktopPath = pathRef.current;
    const mobileLine = mobileBarRef.current;

    if (reduced) {
      if (desktopPath) {
        desktopPath.style.strokeDasharray = 'none';
        desktopPath.style.strokeDashoffset = '0';
      }
      if (mobileLine) {
        mobileLine.style.strokeDasharray = 'none';
        mobileLine.style.strokeDashoffset = '0';
      }
      setActiveIndex(stages.length - 1);
      return;
    }

    const ctx = gsap.context(() => {
      if (desktopPath && typeof desktopPath.getTotalLength === 'function') {
        const len = desktopPath.getTotalLength();
        gsap.set(desktopPath, {
          strokeDasharray: len,
          strokeDashoffset: len,
        });
        gsap.to(desktopPath, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: trackEl,
            start: 'top 72%',
            end: 'bottom 68%',
            scrub: 0.4,
            onUpdate: (self) => {
              setActiveIndex(computeJourneyStepProgress(self.progress, stages.length));
            },
          },
        });
      }

      if (mobileLine && typeof mobileLine.getTotalLength === 'function') {
        const mLen = mobileLine.getTotalLength();
        gsap.set(mobileLine, {
          strokeDasharray: mLen,
          strokeDashoffset: mLen,
        });
        gsap.to(mobileLine, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: trackEl,
            start: 'top 76%',
            end: 'bottom 72%',
            scrub: 0.4,
            onUpdate: (self) => {
              setActiveIndex(computeJourneyStepProgress(self.progress, stages.length));
            },
          },
        });
      }

      // Subtle card lift-in on scroll (always ends at opacity: 1)
      const cards = gsap.utils.toArray<HTMLElement>('[data-journey-step]', trackEl);
      cards.forEach((card) => {
        gsap.fromTo(
          card,
          { opacity: 0.35, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 86%',
              end: 'top 58%',
              scrub: 0.25,
            },
          }
        );
      });
    }, sectionRef);

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 180);

    return () => {
      window.clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [stages.length, ar]);

  return (
    <section
      id="client-journey"
      ref={sectionRef}
      aria-labelledby="client-journey-heading"
      className="relative bg-white py-20 lg:py-28 border-b border-[#E2E8F0] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-16 lg:mb-24">
          <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
            {ar ? 'كيف تسير شراكتنا' : 'How Engagement Works'}
          </p>
          <h2
            id="client-journey-heading"
            className="font-display text-3xl sm:text-4xl font-bold text-[#0B192C] leading-tight text-balance"
          >
            {ar ? config.journeyHeadlineAr : config.journeyHeadlineEn}
          </h2>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {ar ? config.journeySubtitleAr : config.journeySubtitleEn}
          </p>
        </div>

        {/* Scroll-Driven Winding Journey Track */}
        <div ref={trackRef} className="relative py-6 lg:py-10">
          <JourneyPath
            pathRef={pathRef}
            mobileBarRef={mobileBarRef}
            activeIndex={activeIndex}
            isRtl={ar}
          />

          <div className="relative z-10 flex flex-col gap-10 md:gap-16 lg:gap-20">
            {stages.map((stage, idx) => (
              <JourneyStep
                key={stage.id}
                stage={stage}
                lang={lang}
                index={idx}
                isReached={idx <= activeIndex}
                isCurrent={idx === activeIndex}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
