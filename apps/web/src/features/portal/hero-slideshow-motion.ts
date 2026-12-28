import gsap from "gsap";

export const PARALLAX_BG_PERCENT = 30;
export const PARALLAX_CONTENT_OUT_PERCENT = 18;
export const PARALLAX_CONTENT_IN_PERCENT = 24;

export interface SlideLayerElements {
  frame: HTMLDivElement;
  bg: HTMLElement | null;
  content: HTMLElement | null;
}

export function getSlideLayers(
  frame: HTMLDivElement | undefined,
): SlideLayerElements | null {
  if (!frame) return null;
  return {
    frame,
    bg: frame.querySelector<HTMLElement>("[data-slide-bg]"),
    content: frame.querySelector<HTMLElement>("[data-slide-content]"),
  };
}

export function resetLayerTransforms(layers: SlideLayerElements | null): void {
  if (!layers) return;
  gsap.set(layers.frame, { xPercent: 0, opacity: 1, clearProps: "zIndex" });
  if (layers.bg) {
    gsap.set(layers.bg, { xPercent: 0 });
  }
  if (layers.content) {
    gsap.set(layers.content, { xPercent: 0, opacity: 1 });
  }
}

export function applyParallaxScrub(
  activeLayers: SlideLayerElements,
  peekLayers: SlideLayerElements | null,
  progress: number,
  direction: 1 | -1,
): void {
  gsap.set(activeLayers.frame, {
    xPercent: -100 * direction * progress,
    opacity: 1,
    zIndex: 1,
  });
  if (activeLayers.bg) {
    gsap.set(activeLayers.bg, {
      xPercent: PARALLAX_BG_PERCENT * direction * progress,
    });
  }
  if (activeLayers.content) {
    gsap.set(activeLayers.content, {
      xPercent: -PARALLAX_CONTENT_OUT_PERCENT * direction * progress,
      opacity: Math.max(0, 1 - progress * 1.5),
    });
  }

  if (peekLayers) {
    gsap.set(peekLayers.frame, {
      xPercent: 100 * direction * (1 - progress),
      opacity: 1,
      zIndex: 2,
    });
    if (peekLayers.bg) {
      gsap.set(peekLayers.bg, {
        xPercent: -PARALLAX_BG_PERCENT * direction * (1 - progress),
      });
    }
    if (peekLayers.content) {
      gsap.set(peekLayers.content, {
        xPercent: PARALLAX_CONTENT_IN_PERCENT * direction * (1 - progress),
        opacity: Math.min(1, Math.max(0, (progress - 0.15) / 0.85)),
      });
    }
  }
}

export function runParallaxTransition({
  outgoingLayers,
  incomingLayers,
  direction,
  prefersReducedMotion,
  onComplete,
}: {
  outgoingLayers: SlideLayerElements;
  incomingLayers: SlideLayerElements;
  direction: 1 | -1;
  prefersReducedMotion: boolean;
  onComplete: () => void;
}): gsap.core.Timeline {
  if (prefersReducedMotion) {
    gsap.set(outgoingLayers.frame, { xPercent: 0, opacity: 1, zIndex: 1 });
    gsap.set(incomingLayers.frame, { xPercent: 0, opacity: 0, zIndex: 2 });
    if (outgoingLayers.bg) gsap.set(outgoingLayers.bg, { xPercent: 0 });
    if (incomingLayers.bg) gsap.set(incomingLayers.bg, { xPercent: 0 });
    if (outgoingLayers.content) {
      gsap.set(outgoingLayers.content, { xPercent: 0, opacity: 1 });
    }
    if (incomingLayers.content) {
      gsap.set(incomingLayers.content, { xPercent: 0, opacity: 1 });
    }

    const tl = gsap.timeline({ onComplete });
    tl.to(incomingLayers.frame, {
      opacity: 1,
      duration: 0.15,
      ease: "power1.out",
    });
    return tl;
  }

  gsap.set(outgoingLayers.frame, { xPercent: 0, opacity: 1, zIndex: 1 });
  gsap.set(incomingLayers.frame, {
    xPercent: 100 * direction,
    opacity: 1,
    zIndex: 2,
  });

  if (outgoingLayers.bg) gsap.set(outgoingLayers.bg, { xPercent: 0 });
  if (incomingLayers.bg) {
    gsap.set(incomingLayers.bg, {
      xPercent: -PARALLAX_BG_PERCENT * direction,
    });
  }

  if (outgoingLayers.content) {
    gsap.set(outgoingLayers.content, { xPercent: 0, opacity: 1 });
  }
  if (incomingLayers.content) {
    gsap.set(incomingLayers.content, {
      xPercent: PARALLAX_CONTENT_IN_PERCENT * direction,
      opacity: 0,
    });
  }

  const tl = gsap.timeline({ onComplete });

  // Outgoing slide
  tl.to(
    outgoingLayers.frame,
    { xPercent: -100 * direction, duration: 0.75, ease: "power3.inOut" },
    0,
  );
  if (outgoingLayers.bg) {
    tl.to(
      outgoingLayers.bg,
      {
        xPercent: PARALLAX_BG_PERCENT * direction,
        duration: 0.75,
        ease: "power3.inOut",
      },
      0,
    );
  }
  if (outgoingLayers.content) {
    tl.to(
      outgoingLayers.content,
      {
        xPercent: -PARALLAX_CONTENT_OUT_PERCENT * direction,
        opacity: 0,
        duration: 0.35,
        ease: "power2.out",
      },
      0,
    );
  }

  // Incoming slide
  tl.to(
    incomingLayers.frame,
    { xPercent: 0, duration: 0.75, ease: "power3.inOut" },
    0,
  );
  if (incomingLayers.bg) {
    tl.to(
      incomingLayers.bg,
      { xPercent: 0, duration: 0.75, ease: "power3.inOut" },
      0,
    );
  }
  if (incomingLayers.content) {
    tl.to(
      incomingLayers.content,
      {
        xPercent: 0,
        opacity: 1,
        duration: 0.6,
        delay: 0.12,
        ease: "power3.out",
      },
      0,
    );
  }

  return tl;
}

export function runDragReleaseAnimation({
  activeLayers,
  peekLayers,
  direction,
  shouldCommit,
  progress,
  onComplete,
}: {
  activeLayers: SlideLayerElements;
  peekLayers: SlideLayerElements;
  direction: 1 | -1;
  shouldCommit: boolean;
  progress: number;
  onComplete: () => void;
}): gsap.core.Timeline {
  const tl = gsap.timeline({ onComplete });

  if (shouldCommit) {
    const duration = Math.max(0.25, 0.55 * (1 - progress));
    tl.to(
      activeLayers.frame,
      { xPercent: -100 * direction, duration, ease: "power3.out" },
      0,
    );
    if (activeLayers.bg) {
      tl.to(
        activeLayers.bg,
        {
          xPercent: PARALLAX_BG_PERCENT * direction,
          duration,
          ease: "power3.out",
        },
        0,
      );
    }
    if (activeLayers.content) {
      tl.to(
        activeLayers.content,
        {
          xPercent: -PARALLAX_CONTENT_OUT_PERCENT * direction,
          opacity: 0,
          duration: Math.min(0.25, duration),
          ease: "power2.out",
        },
        0,
      );
    }

    tl.to(peekLayers.frame, { xPercent: 0, duration, ease: "power3.out" }, 0);
    if (peekLayers.bg) {
      tl.to(peekLayers.bg, { xPercent: 0, duration, ease: "power3.out" }, 0);
    }
    if (peekLayers.content) {
      tl.to(
        peekLayers.content,
        { xPercent: 0, opacity: 1, duration, ease: "power3.out" },
        0,
      );
    }
  } else {
    const duration = 0.35;
    tl.to(activeLayers.frame, { xPercent: 0, duration, ease: "power3.out" }, 0);
    if (activeLayers.bg) {
      tl.to(activeLayers.bg, { xPercent: 0, duration, ease: "power3.out" }, 0);
    }
    if (activeLayers.content) {
      tl.to(
        activeLayers.content,
        { xPercent: 0, opacity: 1, duration, ease: "power3.out" },
        0,
      );
    }

    tl.to(
      peekLayers.frame,
      { xPercent: 100 * direction, duration, ease: "power3.out" },
      0,
    );
    if (peekLayers.bg) {
      tl.to(
        peekLayers.bg,
        {
          xPercent: -PARALLAX_BG_PERCENT * direction,
          duration,
          ease: "power3.out",
        },
        0,
      );
    }
    if (peekLayers.content) {
      tl.to(
        peekLayers.content,
        {
          xPercent: PARALLAX_CONTENT_IN_PERCENT * direction,
          opacity: 0,
          duration: 0.25,
          ease: "power2.out",
        },
        0,
      );
    }
  }

  return tl;
}
