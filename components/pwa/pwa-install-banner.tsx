"use client";

import * as React from "react";
import { Download, Share, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "tripsplit_a2hs_dismissed";

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported/restricted environments
      });
    }

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") {
        return;
      }
    } catch {
      // ignore
    }

    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const ua = window.navigator.userAgent;
    const isIosSafari = /iPad|iPhone|iPod/.test(ua) && !/CriOS|FxiOS/.test(ua) && /Safari/.test(ua);
    if (isIosSafari) {
      setIosHint(true);
      setDismissed(false);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  if (dismissed || (!deferredPrompt && !iosHint)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install TripSplit app"
      className="no-print fixed bottom-20 left-3 z-30 max-w-xs rounded-sheet border border-primary/25 bg-surface-elevated/95 p-3 shadow-float backdrop-blur-md md:bottom-5 md:left-5"
    >
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-primary text-xs font-extrabold text-primary-foreground">
          ₹
        </span>
        <div className="min-w-0 flex-1 text-xs">
          <p className="font-bold text-ink">Add to Home Screen</p>
          {deferredPrompt ? (
            <p className="mt-0.5 text-muted-foreground">
              Install TripSplit for quick access &amp; offline read of your last trip.
            </p>
          ) : (
            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-muted-foreground">
              Tap <Share className="inline h-3.5 w-3.5 text-primary" /> then{" "}
              <strong>Add to Home Screen</strong> for offline access.
            </p>
          )}
          {deferredPrompt ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleInstall()}
              className="mt-2 h-9 min-h-[36px] px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Install app
            </Button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss install hint"
          onClick={handleDismiss}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-muted-foreground hover:bg-secondary hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
