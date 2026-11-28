export function Skeleton({ className = "" }: { className?: string }) {
  const hasRadius = /\brounded(?:-[^\s]+)?\b/.test(className);
  return (
    <div
      data-testid="skeleton"
      aria-hidden="true"
      className={`skeleton-shimmer ${hasRadius ? "" : "rounded-xl "}${className}`}
    />
  );
}
