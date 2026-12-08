import type * as React from "react";

import { TripShell } from "@/components/trips/trip-shell";

export default function TripLayout({ children }: { children: React.ReactNode }) {
  return <TripShell>{children}</TripShell>;
}
