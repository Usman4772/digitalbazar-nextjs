/**
 * Brand spinner + centered page loader. Server-safe (no hooks) so it can be
 * used from loading.tsx files, Suspense fallbacks and client components.
 */
type SpinnerProps = {
  size?: "sm" | "md" | "lg";
  /** Visually hidden label announced to screen readers. */
  label?: string;
  className?: string;
};

export function Spinner({ size = "md", label, className }: SpinnerProps) {
  return (
    <span
      className={`sj-spinner is-${size}${className ? ` ${className}` : ""}`}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className="sj-spinner-track" cx="22" cy="22" r="18" />
        <circle className="sj-spinner-arc" cx="22" cy="22" r="18" />
      </svg>
    </span>
  );
}

type PageLoaderProps = {
  label?: string;
  /** "page" fills most of the viewport; "block" is for in-card sections. */
  variant?: "page" | "block" | "inline";
};

export function PageLoader({ label = "Loading…", variant = "page" }: PageLoaderProps) {
  return (
    <div className={`sj-page-loader is-${variant}`} role="status" aria-live="polite">
      <Spinner size={variant === "inline" ? "sm" : variant === "block" ? "md" : "lg"} />
      <span className="sj-page-loader-label">{label}</span>
    </div>
  );
}

export default PageLoader;
