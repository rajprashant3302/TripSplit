"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function GlobalSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("TripSplit segment error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-12 text-center text-ink">
      <div className="w-full max-w-md rounded-sheet border border-border bg-surface-elevated p-6 shadow-soft">
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-pill bg-negative/15 text-negative">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink">We hit a bumpy stretch</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error.message ||
            "Something unexpected interrupted this view. Your saved trip data is safe."}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button type="button" onClick={() => reset()}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">
              <Home className="h-4 w-4" />
              Back to home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
