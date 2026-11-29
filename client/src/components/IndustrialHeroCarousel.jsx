import React, { useState, useEffect, useRef } from 'react';

export const INDUSTRIAL_SLIDES = [
  {
    src: '/images/industrial/smart-factory.webp',
    alt: 'Smart Factory Manufacturing Facility',
    title: 'Industry 4.0 Smart Facility',
    tag: 'CONNECTED SHOPFLOOR',
    category: 'Advanced Manufacturing'
  },
  {
    src: '/images/industrial/industrial-robotics.webp',
    alt: 'Industrial Robotics and Automation Cell',
    title: 'Precision Robotic Systems',
    tag: '6-AXIS ARTICULATED',
    category: 'Robotics & Drives'
  },
  {
    src: '/images/industrial/plc-control-panel.webp',
    alt: 'Industrial PLC & MCC Cabinets',
    title: 'PLC Control & Automation Cabinets',
    tag: 'IEC 61439 STANDARD',
    category: 'Control Engineering'
  },
  {
    src: '/images/industrial/manufacturing-line.webp',
    alt: 'High-Throughput Production Cell',
    title: 'Synchronized Assembly Lines',
    tag: 'CONTINUOUS OPERATIONS',
    category: 'Shopfloor Automation'
  },
  {
    src: '/images/industrial/warehouse-operations.webp',
    alt: 'Multi-Site Logistics and Warehousing',
    title: 'Multi-Site Logistics & Dispatch',
    tag: 'AUTOMATED MATERIAL FLOW',
    category: 'Fulfilment & ERP'
  },
  {
    src: '/images/industrial/electrical-engineering.webp',
    alt: 'Engineering & Quality Assurance',
    title: 'Precision Engineering & Commissioning',
    tag: 'FIELD TESTED & PROVEN',
    category: 'Systems Engineering'
  }
];

export default function IndustrialHeroCarousel({
  slides = INDUSTRIAL_SLIDES,
  duration = 7000,
  transitionMs = 1000
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef(null);

  // Check prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Preload images
  useEffect(() => {
    slides.forEach((slide) => {
      const img = new Image();
      img.src = slide.src;
    });
  }, [slides]);

  // Slideshow timer with Page Visibility support
  useEffect(() => {
    function startTimer() {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % slides.length);
      }, duration);
    }

    function handleVisibility() {
      if (document.hidden) {
        if (timerRef.current) clearInterval(timerRef.current);
      } else {
        startTimer();
      }
    }

    startTimer();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [slides.length, duration]);

  // Gentle desktop parallax handler
  const handleMouseMove = (e) => {
    if (reducedMotion || window.innerWidth < 1024) return;
    const { clientX, clientY } = e;
    const { innerWidth, innerHeight } = window;
    const x = ((clientX / innerWidth) - 0.5) * 16;
    const y = ((clientY / innerHeight) - 0.5) * 16;
    setParallax({ x, y });
  };

  return (
    <div
      className="industrial-carousel-container"
      onMouseMove={handleMouseMove}
      aria-label="Industrial Technology Showcase"
    >
      {slides.map((slide, idx) => {
        const isActive = idx === currentIndex;
        return (
          <div
            key={slide.src}
            className={`industrial-carousel-slide ${isActive ? 'active' : ''}`}
            style={{
              transition: `opacity ${transitionMs}ms cubic-bezier(0.4, 0, 0.2, 1)`,
              opacity: isActive ? 1 : 0,
              zIndex: isActive ? 2 : 1
            }}
          >
            <img
              src={slide.src}
              alt={slide.alt}
              className={`industrial-carousel-img ${isActive && !reducedMotion ? 'ken-burns' : ''}`}
              style={{
                transform: !reducedMotion
                  ? `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(${isActive ? 1.06 : 1})`
                  : 'none',
                transition: !reducedMotion
                  ? `transform ${duration + 500}ms cubic-bezier(0.25, 1, 0.5, 1)`
                  : 'none'
              }}
              loading={idx === 0 ? 'eager' : 'lazy'}
            />
          </div>
        );
      })}

      {/* Slide live telemetry indicator */}
      <div className="carousel-telemetry-strip">
        <div className="telemetry-tag">
          <span className="telemetry-dot" />
          <span>{slides[currentIndex]?.tag}</span>
        </div>
        <div className="telemetry-counter">
          <span>0{currentIndex + 1}</span>
          <span className="telemetry-slash">/</span>
          <span>0{slides.length}</span>
        </div>
      </div>

      {/* Progress pill dots */}
      <div className="carousel-indicators">
        {slides.map((s, idx) => (
          <button
            key={idx}
            type="button"
            className={`carousel-indicator-bar ${idx === currentIndex ? 'active' : ''}`}
            onClick={() => setCurrentIndex(idx)}
            aria-label={`Go to slide ${idx + 1}: ${s.title}`}
          >
            <span
              className="carousel-indicator-fill"
              style={{
                animationDuration: `${duration}ms`
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
