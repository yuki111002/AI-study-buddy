"use client";

export function BookOpeningOverlay({
  exiting = false,
  label = "Opening your study desk...",
}: {
  exiting?: boolean;
  label?: string;
}) {
  return (
    <div
      data-testid="book-opening-overlay"
      role="status"
      aria-live="polite"
      className={`animate-backdrop-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm transition-opacity duration-200 ease-out ${
        exiting ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="book-transition-scene">
        <div className="relative h-48 w-36 sm:h-56 sm:w-44">
          {/* Bright cream ruled inner pages clearly visible in Light & Dark modes */}
          <div className="book-inner-pages absolute inset-0 rounded-r-xl rounded-l-sm border-2 border-[#e2d9c5] shadow-2xl" />
          {/* Turning inner page */}
          <div
            aria-hidden="true"
            className="book-page book-inner-pages absolute inset-y-1 right-1 left-2.5 rounded-r-lg border border-[#d6ccb5] shadow-md"
          />
          {/* Hinged primary-colored front cover with subtle spine */}
          <div
            aria-hidden="true"
            className="book-cover absolute inset-0 flex flex-col items-center justify-center rounded-r-xl rounded-l-sm border-2 border-white/30 bg-primary text-on-primary shadow-2xl"
          >
            <div className="absolute inset-y-0 left-0 w-3.5 rounded-l-sm bg-black/20" />
            <span className="rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
              Q00
            </span>
            <span className="mt-2 text-sm font-semibold tracking-wide">
              StudyBuddy
            </span>
          </div>
        </div>
      </div>
      <p className="mt-6 rounded-full border border-border bg-card/95 px-4 py-1.5 text-sm font-medium text-foreground shadow-md">
        {label}
      </p>
    </div>
  );
}
