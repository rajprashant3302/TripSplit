"use client";

import * as React from "react";

/**
 * Monitors browser connectivity transitions so trip views can surface offline
 * read-only indicators without coupling DOM listeners into layout components.
 */
export function useOnlineStatus(): boolean {
  const [isOffline, setIsOffline] = React.useState(false);

  React.useEffect(() => {
    setIsOffline(!navigator.onLine);
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  return !isOffline;
}
