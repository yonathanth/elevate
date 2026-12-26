"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal, preconnect } from "react-dom";
import { lockScroll } from "@/lib/scroll";

// The tour is an unlisted YouTube video: YouTube picks the quality for each visitor's
// connection, and nothing is loaded from it until someone goes to press play.
const TOUR_ID = "RAiAunvmBNQ";
const TOUR_SRC = `https://www.youtube-nocookie.com/embed/${TOUR_ID}?autoplay=1&playsinline=1&rel=0`;
const TOUR_POSTER = `https://i.ytimg.com/vi/${TOUR_ID}/hqdefault.jpg`;

// Open the connections early, so the video starts sooner after the click.
function warmUp() {
  preconnect("https://www.youtube-nocookie.com");
  preconnect("https://i.ytimg.com");
}

function RotatingPlay({ onClick }: { onClick: () => void }) {
  const pathId = useId();
  return (
    <button
      onClick={onClick}
      onPointerEnter={warmUp}
      onFocus={warmUp}
      aria-label="Watch the gym tour"
      aria-haspopup="dialog"
      className="group relative grid h-28 w-28 place-items-center"
    >
      <svg
        viewBox="0 0 100 100"
        className="animate-spin-slow absolute inset-0 h-full w-full"
      >
        <defs>
          <path
            id={pathId}
            d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"
          />
        </defs>
        <text className="fill-white text-[9.5px] font-medium uppercase tracking-[0.3em]">
          <textPath href={`#${pathId}`} textLength="236">
            Gym tour · Play video · Gym tour ·
          </textPath>
        </text>
      </svg>
      {/* Pulse rings */}
      <span className="pulse-ring absolute h-12 w-12 rounded-full bg-brand" />
      <span
        className="pulse-ring absolute h-12 w-12 rounded-full bg-brand"
        style={{ animationDelay: "1s" }}
      />
      <span className="pulse-core bg-gradient-brand relative grid h-12 w-12 place-items-center rounded-full text-black transition-transform group-hover:scale-110">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 4l14 8-14 8z" />
        </svg>
      </span>
    </button>
  );
}

function TourPlayer({ onClose }: { onClose: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    lockScroll(true);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
      opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  // Portaled to <body> so it sits above the hero text and header
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Elevate Gym video tour"
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-3 backdrop-blur-sm sm:p-6"
    >
      {/* As wide as fits while the whole 16:9 video and the close button stay on screen,
          which matters on a phone held sideways */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-in w-[min(100%,80rem,calc((100svh_-_6.5rem)*16/9))]"
      >
        {/* Above the video, clear of YouTube's own controls */}
        <div className="mb-3 flex justify-end">
          <button
            ref={closeRef}
            onClick={onClose}
            className="glass flex h-11 items-center gap-2 rounded-full px-5 text-[15px] text-white transition-colors hover:bg-brand hover:text-black"
          >
            Close
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2.5"
              fill="none"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div
          className="relative aspect-video overflow-hidden rounded-xl bg-black bg-cover bg-center sm:rounded-2xl"
          style={{ backgroundImage: `url(${TOUR_POSTER})` }}
        >
          {!loaded && (
            <div role="status" className="absolute inset-0 grid place-items-center bg-black/40">
              <span className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-brand" />
              <span className="sr-only">Loading video</span>
            </div>
          )}
          <iframe
            src={TOUR_SRC}
            title="Elevate Gym video tour"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoaded(true)}
            className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function VideoTour() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <RotatingPlay onClick={() => setOpen(true)} />
      {open && <TourPlayer onClose={close} />}
    </>
  );
}
