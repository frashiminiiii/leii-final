import React, { useEffect, useState } from "react";

const AUTO_SLIDE_MS = 4500;

export default function ImageCarousel({ slides = [] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const slideCount = slides.length;
  const safeIndex = slideCount > 0 ? currentIndex % slideCount : 0;

  useEffect(() => {
    if (slideCount <= 1) return undefined;

    const intervalId = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(intervalId);
  }, [slideCount]);

  if (!slides || slideCount === 0) return null;

  return (
    <section className="w-full py-4 sm:py-6">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/85 shadow-lg">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <article key={idx} className="w-full shrink-0">
              <div className="relative flex min-h-[220px] sm:min-h-[300px] lg:min-h-[380px] items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-white">
                <img
                  src={slide.image}
                  alt={slide.alt || `Slide ${idx + 1}`}
                  className="h-[220px] sm:h-[300px] lg:h-[380px] w-full object-contain"
                />
                {slide.quote && (
                  <p className="absolute bottom-3 left-3 right-3 rounded-lg bg-slate-900/65 px-3 py-2 text-sm text-white sm:bottom-4 sm:left-4 sm:right-4">
                    {slide.quote}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>

        {slides.length > 1 && (
          <div className="pointer-events-none absolute bottom-3 left-0 right-0 flex items-center justify-center gap-2">
            {slides.map((_, idx) => (
              <span
                key={idx}
                className={`h-2.5 rounded-full transition-all ${
                  safeIndex === idx
                    ? "w-6 bg-slate-800"
                    : "w-2.5 bg-slate-400/70"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
