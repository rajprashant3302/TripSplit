import { cn } from "@/lib/utils";

export interface TripSplitLogoProps {
  className?: string;
}

/**
 * Exact TripSplit brand mark matching `/public/icons/icon.svg` (favicon & PWA icon):
 * rounded indigo badge (#4F46E5), white S-curve route, white origin node, coral destination node (#FF6B4A).
 */
export function TripSplitLogo({ className }: TripSplitLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0 shadow-soft", className)}
    >
      <rect width="512" height="512" rx="112" fill="#4F46E5" />
      <path
        d="M168 336 C210 250, 290 262, 336 176"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <circle cx="168" cy="336" r="44" fill="#FFFFFF" />
      <circle cx="336" cy="176" r="52" fill="#FF6B4A" />
    </svg>
  );
}
