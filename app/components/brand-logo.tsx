import Image from "next/image";

type BrandLogoProps = {
  /** "ink" for light backgrounds, "light" for dark backgrounds (charcoal parts recoloured to off-white). */
  variant?: "ink" | "light";
  /** Switch from the full logo to the M-only mark at or below this width (px). */
  swap?: "none" | "480" | "900";
  className?: string;
  priority?: boolean;
};

/**
 * Sakoon Mart logo. Sizes come from CSS (`--logo-h`, `--logo-mark-h`) on the
 * element or a parent so each placement can pick its own height.
 */
export default function BrandLogo({ variant = "ink", swap = "none", className, priority }: BrandLogoProps) {
  const suffix = variant === "light" ? "-light" : "";
  return (
    <span className={`sj-logo swap-${swap}${className ? ` ${className}` : ""}`}>
      <Image
        className="sj-logo-full"
        src={`/brand/logo-full${suffix}.png`}
        alt="Sakoon Mart"
        width={640}
        height={328}
        priority={priority}
      />
      <Image
        className="sj-logo-mark"
        src={`/brand/logo-mark${suffix}.png`}
        alt="Sakoon Mart"
        width={320}
        height={320}
      />
    </span>
  );
}
