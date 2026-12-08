import Link from "next/link";
import { Compass, Home, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-12 text-center text-ink">
      <div className="w-full max-w-md rounded-sheet border border-border bg-surface-elevated p-7 shadow-soft">
        <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-pill bg-primary/15 text-primary">
          <Compass className="h-8 w-8" />
        </div>
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">
          404 · Off the map
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
          This stop isn&apos;t on the itinerary
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The trip or page link you followed may have moved or expired. Jump back home or explore
          the live Rajasthan demo.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href="/">
              <Home className="h-4 w-4" />
              Back to home
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/demo">
              <Sparkles className="h-4 w-4" />
              Try live demo
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
