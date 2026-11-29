import React from 'react';
import IndustrialHeroCarousel from './IndustrialHeroCarousel.jsx';
import IndustrialImageBackground from './IndustrialImageBackground.jsx';
import { IndustrialFeatureCardGroup } from './IndustrialFeatureCard.jsx';

export default function AnimatedHeroSection() {
  return (
    <div className="auth-hero-pane">
      <IndustrialImageBackground carouselSlot={<IndustrialHeroCarousel />}>
        <div className="hero-pane-inner">

          {/* Top Brand Header */}
          <div className="hero-brand-header">
            <div className="brand-wrapper">
              <div className="brand-logo-mark">
                <span className="brand-t">T</span>
                <span className="brand-360">360</span>
              </div>
              <div className="brand-text">
                <span className="brand-title" style={{ color: '#FFFFFF' }}>TRIVECTOR 360</span>
                <span className="brand-subtitle" style={{ color: '#93C5FD' }}>INDUSTRIAL AUTOMATION ERP</span>
              </div>
            </div>

            <div className="hero-top-badge">
              <span className="live-pulse-dot" />
              <span>INDUSTRY 4.0 PLATFORM</span>
            </div>
          </div>

          {/* Main Headline & Narrative */}
          <div className="auth-hero-content">
            <div className="page-eyebrow" style={{ color: '#93C5FD', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="sparkle-icon">✦</span>
              <span>PREMIUM ENTERPRISE PLATFORM</span>
            </div>

            <h1 className="auth-hero-title">
              Precision Automation.<br />
              <em>Intelligent Operations.</em>
            </h1>

            <p className="auth-hero-desc">
              Connect your entire industrial enterprise lifecycle — Leads, Commercial Quotations, Sales Orders,
              Multi-Level BOMs, Warehouses, GST Invoicing, Delivery Challans, and Grounded RAG AI.
            </p>

            {/* Industrial Capability Metrics */}
            <div className="auth-stats-grid">
              <div className="auth-stat-item">
                <div className="stat-glow-bar" style={{ background: '#38BDF8' }} />
                <b>360°</b>
                <span>Lifecycle Visibility</span>
              </div>
              <div className="auth-stat-item">
                <div className="stat-glow-bar" style={{ background: '#A855F7' }} />
                <b>100%</b>
                <span>GST Compliant</span>
              </div>
              <div className="auth-stat-item">
                <div className="stat-glow-bar" style={{ background: '#34D399' }} />
                <b>AI+</b>
                <span>Grounded RAG</span>
              </div>
            </div>
          </div>

          {/* 3 Animated Floating Industrial Feature Cards */}
          <div className="hero-feature-cards-section">
            <IndustrialFeatureCardGroup />
          </div>

          {/* Footer Telemetry */}
          <div className="hero-footer-bar">
            <div className="footer-company-meta">
              <span className="meta-dot" />
              <span>TRIVECTOR SOLUTIONS · BANGALORE & PUNE</span>
            </div>
            <div className="footer-demo-indicator">
              <span className="demo-env-badge">
                <span className="dot-live" /> LIVE SYSTEM PREVIEW
              </span>
            </div>
          </div>

        </div>
      </IndustrialImageBackground>
    </div>
  );
}
