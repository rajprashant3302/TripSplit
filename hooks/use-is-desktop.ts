"use client";

import * as React from "react";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

/**
 * Tracks Tailwind's `md` desktop breakpoint so responsive sheets render as a
 * centered Dialog on desktop and a thumb-reachable Drawer on phones.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isDesktop;
}
