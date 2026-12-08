"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { safeExternalHref } from "@/lib/security";

export interface ShareTripCardProps {
  tripId: string;
  tripName: string;
  joinCode: string;
  showOpenTrip?: boolean;
}

/** Shareable invite card with 6-char code, /join/[code] URL, QR code, Copy, and WhatsApp share. */
export function ShareTripCard({
  tripId,
  tripName,
  joinCode,
  showOpenTrip = true,
}: ShareTripCardProps) {
  const [copied, setCopied] = React.useState(false);
  const [origin, setOrigin] = React.useState("");

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const joinPath = `/join/${joinCode}`;
  const fullUrl = origin ? `${origin}${joinPath}` : joinPath;
  const shareText = `Join my trip "${tripName}" on TripSplit! Code: ${joinCode} — ${fullUrl}`;
  const whatsappUrl = safeExternalHref(`https://wa.me/?text=${encodeURIComponent(shareText)}`, [
    "https:",
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast.success("Invite link copied!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft sm:p-6">
      <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:gap-6 sm:text-left">
        <div className="shrink-0 rounded-card border border-border bg-white p-3 shadow-sm">
          <QRCodeSVG value={fullUrl} size={132} level="M" includeMargin={false} />
        </div>

        <div className="mt-4 flex-1 space-y-3 sm:mt-0">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Invite Code
            </p>
            <p className="mt-1 inline-block rounded-card bg-primary/10 px-4 py-1.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-primary">
              {joinCode}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground">Share link</p>
            <p className="mt-0.5 break-all font-mono text-xs text-ink">{fullUrl}</p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap">
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4 text-positive" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </Button>

            <Button type="button" variant="accent" asChild>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <Share2 className="h-4 w-4" />
                Share on WhatsApp
              </a>
            </Button>

            {showOpenTrip ? (
              <Button asChild className="shadow-float">
                <Link href={`/trip/${tripId}`}>
                  Open trip
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
