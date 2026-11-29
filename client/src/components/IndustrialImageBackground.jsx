import React from 'react';

export default function IndustrialImageBackground({
  children,
  carouselSlot,
  overlayOpacity = 0.86
}) {
  return (
    <div className="industrial-image-bg-root">
      {/* Layer 1: Carousel / Photographic Base */}
      <div className="industrial-layer-photo">
        {carouselSlot}
      </div>

      {/* Layer 2: Deep Blue-Purple Gradient Overlay */}
      <div
        className="industrial-layer-gradient"
        style={{ opacity: overlayOpacity }}
      />

      {/* Layer 3: Soft Lighting and Radial Accents */}
      <div className="industrial-layer-lighting">
        <div className="light-orb orb-top-right" />
        <div className="light-orb orb-bottom-left" />
        <div className="light-orb orb-center" />
      </div>

      {/* Layer 4: Tech Grid Pattern */}
      <div className="industrial-layer-grid" />

      {/* Layer 5: Foreground Content */}
      <div className="industrial-layer-content">
        {children}
      </div>
    </div>
  );
}
