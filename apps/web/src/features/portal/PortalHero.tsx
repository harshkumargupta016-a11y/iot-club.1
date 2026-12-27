import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import {
  DEFAULT_HOME_PAGE_CONFIG,
  type HeroMode,
  type HeroSlideDto,
  type HomePageConfigDto,
} from "@iot-club/shared";
import arduinoImg from "../../assets/portal/arduino_uno.webp";
import blueBg from "../../assets/portal/blue_bg.webp";
import multimeterImg from "../../assets/portal/multimeter.webp";
import tornPageImg from "../../assets/portal/torn_page.webp";
import { resolveAssetUrl } from "../../components/media/media-utils";

function formatSlideDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const datePart = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = date
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
  return `${datePart}, ${timePart}`;
}

export function PortalHero({
  hero,
  effectiveHeroMode = "default",
  heroSlides = [],
}: {
  hero: HomePageConfigDto["hero"];
  effectiveHeroMode?: HeroMode;
  heroSlides?: HeroSlideDto[];
}) {
  const eyebrow = hero.eyebrow.trim() || DEFAULT_HOME_PAGE_CONFIG.hero.eyebrow;
  const titleTop =
    hero.titleTop.trim() || DEFAULT_HOME_PAGE_CONFIG.hero.titleTop;
  const titleBottom =
    hero.titleBottom.trim() || DEFAULT_HOME_PAGE_CONFIG.hero.titleBottom;

  const isFeaturedSlideshow =
    effectiveHeroMode === "featured" && heroSlides.length > 0;
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex =
    heroSlides.length > 0 ? activeIndex % heroSlides.length : 0;
  const currentSlide = isFeaturedSlideshow ? heroSlides[safeIndex] : undefined;

  useEffect(() => {
    if (!isFeaturedSlideshow || heroSlides.length <= 1 || paused) {
      return undefined;
    }
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => {
      window.clearInterval(timer);
    };
  }, [isFeaturedSlideshow, heroSlides.length, paused]);

  const resolvedCoverUrl = currentSlide
    ? resolveAssetUrl(currentSlide.coverImageUrl)
    : null;

  return (
    <section
      id="home"
      tabIndex={-1}
      className="portal-hero"
      aria-labelledby="home-heading"
    >
      <div
        className={`portal-hero__blue-stage ${
          isFeaturedSlideshow ? "portal-hero__blue-stage--slideshow" : ""
        }`.trim()}
        onMouseEnter={() => {
          if (isFeaturedSlideshow) setPaused(true);
        }}
        onMouseLeave={() => {
          if (isFeaturedSlideshow) setPaused(false);
        }}
        onFocusCapture={() => {
          if (isFeaturedSlideshow) setPaused(true);
        }}
        onBlurCapture={() => {
          if (isFeaturedSlideshow) setPaused(false);
        }}
      >
        {isFeaturedSlideshow && currentSlide ? (
          <>
            <img
              src={resolvedCoverUrl ?? blueBg}
              alt=""
              className="portal-hero__blue-bg portal-hero__slide-bg"
              aria-hidden="true"
              draggable={false}
            />
            <div className="portal-hero__slide-scrim" aria-hidden="true" />

            <div className="portal-hero__slide-content">
              <span className="portal-hero__slide-badge">
                {currentSlide.badge}
              </span>
              <h1 id="home-heading" className="portal-hero__slide-title">
                {currentSlide.title}
              </h1>
              <p className="portal-hero__slide-meta tabular-nums">
                {formatSlideDateTime(currentSlide.startsAt)} &bull;{" "}
                {currentSlide.venue}
              </p>
              <Link to={currentSlide.ctaPath} className="portal-hero__slide-cta">
                <span>{currentSlide.ctaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {heroSlides.length > 1 ? (
              <>
                <button
                  type="button"
                  className="portal-hero__slide-arrow portal-hero__slide-arrow--prev"
                  aria-label="Previous slide"
                  onClick={() => {
                    setActiveIndex(
                      (prev) =>
                        (prev - 1 + heroSlides.length) % heroSlides.length,
                    );
                  }}
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="portal-hero__slide-arrow portal-hero__slide-arrow--next"
                  aria-label="Next slide"
                  onClick={() => {
                    setActiveIndex((prev) => (prev + 1) % heroSlides.length);
                  }}
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <div
                  className="portal-hero__slide-dots"
                  role="tablist"
                  aria-label="Hero slides"
                >
                  {heroSlides.map((slide, index) => (
                    <button
                      key={`${slide.targetType}:${slide.id}`}
                      type="button"
                      role="tab"
                      aria-selected={index === safeIndex}
                      aria-label={`Go to slide ${index + 1}: ${slide.title}`}
                      className={`portal-hero__slide-dot ${
                        index === safeIndex ? "is-active" : ""
                      }`.trim()}
                      onClick={() => {
                        setActiveIndex(index);
                      }}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </>
        ) : (
          <>
            <img
              src={blueBg}
              alt=""
              className="portal-hero__blue-bg"
              aria-hidden="true"
              draggable={false}
            />

            <div
              className="portal-hero__prop portal-hero__prop--multimeter"
              aria-hidden="true"
            >
              <img src={multimeterImg} alt="" draggable={false} />
            </div>
            <div
              className="portal-hero__prop portal-hero__prop--arduino"
              aria-hidden="true"
            >
              <img src={arduinoImg} alt="" draggable={false} />
            </div>

            <div className="portal-hero__content">
              <p className="portal-hero__eyebrow">{eyebrow}</p>

              <h1 id="home-heading" className="portal-hero__title">
                <span className="portal-hero__title-top">{titleTop}</span>
                <span className="portal-hero__title-bottom">{titleBottom}</span>
              </h1>
            </div>

            <div className="portal-torn-edge" aria-hidden="true">
              <img
                src={tornPageImg}
                alt=""
                className="portal-torn-edge__img"
                draggable={false}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
