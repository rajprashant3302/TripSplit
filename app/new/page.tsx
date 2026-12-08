"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronsUpDown,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { useIdentity } from "@/components/auth/identity-provider";
import { ShareTripCard } from "@/components/trips/share-trip-card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ThemeToggle } from "@/components/ui-kit";
import { useCreateTripMutation, type TripRow } from "@/lib/queries/trips";
import { cn } from "@/lib/utils";

const CURRENCIES = [
  { code: "INR", label: "Indian Rupee (₹)" },
  { code: "USD", label: "US Dollar ($)" },
  { code: "EUR", label: "Euro (€)" },
  { code: "GBP", label: "British Pound (£)" },
  { code: "SGD", label: "Singapore Dollar (S$)" },
  { code: "AED", label: "UAE Dirham (AED)" },
  { code: "THB", label: "Thai Baht (฿)" },
  { code: "JPY", label: "Japanese Yen (¥)" },
  { code: "AUD", label: "Australian Dollar (A$)" },
  { code: "CAD", label: "Canadian Dollar (C$)" },
  { code: "NPR", label: "Nepalese Rupee (NPR)" },
  { code: "LKR", label: "Sri Lankan Rupee (LKR)" },
];

const POPULAR_CITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Goa", lat: 15.2993, lng: 74.124 },
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Udaipur", lat: 24.5854, lng: 73.7125 },
  { name: "Jodhpur", lat: 26.2389, lng: 73.0243 },
  { name: "Kochi", lat: 9.9312, lng: 76.2673 },
  { name: "Munnar", lat: 10.0889, lng: 77.0595 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Manali", lat: 32.2432, lng: 77.1892 },
  { name: "Rishikesh", lat: 30.0869, lng: 78.2676 },
  { name: "Leh", lat: 34.1526, lng: 77.5771 },
];

const AVATAR_COLORS = ["#4F46E5", "#FF6B4A", "#10B981", "#F59E0B", "#0EA5E9", "#EC4899"];

const basicsSchema = z
  .object({
    name: z.string().trim().min(2, "Trip name must be at least 2 characters").max(60),
    currency: z.string().min(3, "Choose a base currency"),
    startDate: z.date().optional(),
    endDate: z.date().optional(),
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

const routeSchema = z.object({
  origin: z.string().trim().min(2, "Origin must be at least 2 characters").max(60),
  destination: z.string().trim().min(2, "Destination must be at least 2 characters").max(60),
});

const inviteSchema = z.object({
  creatorName: z.string().trim().min(2, "Enter your display name (min 2 chars)").max(40),
});

function lookupCoords(place: string): { lat: number; lng: number } | null {
  const lower = place.trim().toLowerCase();
  const match = POPULAR_CITIES.find((c) => lower.includes(c.name.toLowerCase()));
  return match ? { lat: match.lat, lng: match.lng } : null;
}

export default function NewTripWizardPage() {
  const { displayName, avatarColor, saveIdentity } = useIdentity();
  const createTripMutation = useCreateTripMutation();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [createdTrip, setCreatedTrip] = React.useState<TripRow | null>(null);

  // Step 1: Basics
  const [name, setName] = React.useState("");
  const [startDate, setStartDate] = React.useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = React.useState<Date | undefined>(undefined);
  const [currency, setCurrency] = React.useState("INR");
  const [currencyOpen, setCurrencyOpen] = React.useState(false);
  const [currencySearch, setCurrencySearch] = React.useState("");

  // Step 2: Route
  const [origin, setOrigin] = React.useState("");
  const [destination, setDestination] = React.useState("");

  // Step 3: Invite / Organizer
  const [creatorName, setCreatorName] = React.useState("");
  const [creatorColor, setCreatorColor] = React.useState("#4F46E5");

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (displayName && !creatorName) {
      setCreatorName(displayName);
    }
    if (avatarColor) {
      setCreatorColor(avatarColor);
    }
  }, [displayName, avatarColor, creatorName]);

  const filteredCurrencies = React.useMemo(() => {
    const q = currencySearch.trim().toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter(
      (c) => c.code.toLowerCase().includes(q) || c.label.toLowerCase().includes(q)
    );
  }, [currencySearch]);

  const handleNextFromStep1 = () => {
    const res = basicsSchema.safeParse({ name, currency, startDate, endDate });
    if (!res.success) {
      const errs: Record<string, string> = {};
      for (const issue of res.error.issues) {
        const key = String(issue.path[0] ?? "form");
        errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    const res = routeSchema.safeParse({ origin, destination });
    if (!res.success) {
      const errs: Record<string, string> = {};
      for (const issue of res.error.issues) {
        const key = String(issue.path[0] ?? "form");
        errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setStep(3);
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteSchema.safeParse({ creatorName });
    if (!res.success) {
      const errs: Record<string, string> = {};
      for (const issue of res.error.issues) {
        errs[String(issue.path[0] ?? "creatorName")] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    try {
      await saveIdentity(creatorName.trim(), creatorColor);
      const trip = await createTripMutation.mutateAsync({
        name: name.trim(),
        origin: origin.trim(),
        destination: destination.trim(),
        originCoords: lookupCoords(origin),
        destinationCoords: lookupCoords(destination),
        startDate: startDate ? format(startDate, "yyyy-MM-dd") : null,
        endDate: endDate ? format(endDate, "yyyy-MM-dd") : null,
        currency,
        creatorName: creatorName.trim(),
        creatorColor,
      });
      setCreatedTrip(trip);
      toast.success(`"${trip.name}" created with stops for ${origin} → ${destination}!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create trip");
    }
  };

  const selectedCurrency = CURRENCIES.find((c) => c.code === currency);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-20 border-b border-border bg-surface-elevated/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" asChild>
              <Link href="/" aria-label="Back to home">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-base font-bold text-ink">Create a Trip</h1>
              <p className="text-xs text-muted-foreground">
                {createdTrip ? "Share with your crew" : `Step ${step} of 3`}
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-2xl px-4 py-6 focus:outline-none sm:py-10"
      >
        {createdTrip ? (
          <div className="space-y-5">
            <div className="rounded-sheet border border-positive/30 bg-positive/10 p-4 text-sm">
              <p className="font-bold text-ink">Your trip room is live!</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {createdTrip.origin} and {createdTrip.destination} were added as your first two
                route stops.
              </p>
            </div>

            <ShareTripCard
              tripId={createdTrip.id}
              tripName={createdTrip.name}
              joinCode={createdTrip.join_code}
            />
          </div>
        ) : (
          <div className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft sm:p-6">
            {/* Step Progress Indicator */}
            <div className="mb-6 grid grid-cols-3 gap-2">
              {[
                { num: 1, label: "Basics" },
                { num: 2, label: "Route" },
                { num: 3, label: "Invite" },
              ].map((item) => {
                const active = step === item.num;
                const done = step > item.num;
                return (
                  <div
                    key={item.num}
                    className={cn(
                      "flex items-center gap-2 rounded-card border px-3 py-2 text-xs font-semibold transition-colors",
                      active && "border-primary bg-primary/10 text-primary",
                      done && "border-positive/30 bg-positive/10 text-positive",
                      !active && !done && "border-border bg-surface text-muted-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold",
                        active && "bg-primary text-white",
                        done && "bg-positive text-white",
                        !active && !done && "bg-secondary text-muted-foreground"
                      )}
                    >
                      {done ? <Check className="h-3 w-3" /> : item.num}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>

            {step === 1 ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="wizard-name">Trip name</Label>
                  <Input
                    id="wizard-name"
                    placeholder="e.g. Rajasthan Road Trip"
                    value={name}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? "wizard-name-error" : undefined}
                    onChange={(e) => setName(e.target.value)}
                  />
                  {fieldErrors.name ? (
                    <p
                      id="wizard-name-error"
                      role="alert"
                      className="text-xs font-medium text-negative"
                    >
                      {fieldErrors.name}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Start date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start font-normal">
                          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                          {startDate ? format(startDate, "dd MMM yyyy") : "Pick start date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={setStartDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-2">
                    <Label>End date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start font-normal">
                          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                          {endDate ? format(endDate, "dd MMM yyyy") : "Pick end date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={setEndDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {fieldErrors.endDate ? (
                      <p className="text-xs font-medium text-negative">{fieldErrors.endDate}</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Base currency</Label>
                  <Popover open={currencyOpen} onOpenChange={setCurrencyOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={currencyOpen}
                        className="w-full justify-between"
                      >
                        <span>
                          {selectedCurrency
                            ? `${selectedCurrency.code} — ${selectedCurrency.label}`
                            : currency}
                        </span>
                        <ChevronsUpDown className="h-4 w-4 opacity-60" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[300px] p-2" align="start">
                      <div className="mb-2 flex items-center gap-2 rounded-sm border border-border bg-surface px-2.5">
                        <Search className="h-4 w-4 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Search currency..."
                          value={currencySearch}
                          onChange={(e) => setCurrencySearch(e.target.value)}
                          className="h-10 w-full bg-transparent text-sm outline-none"
                        />
                      </div>
                      <div className="max-h-56 space-y-1 overflow-y-auto">
                        {filteredCurrencies.map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCurrency(c.code);
                              setCurrencyOpen(false);
                              setCurrencySearch("");
                            }}
                            className={cn(
                              "flex min-h-[44px] w-full items-center justify-between rounded-sm px-3 text-left text-sm transition-colors hover:bg-secondary",
                              currency === c.code && "bg-primary/10 font-semibold text-primary"
                            )}
                          >
                            <span>{c.label}</span>
                            <span className="font-mono text-xs">{c.code}</span>
                          </button>
                        ))}
                        {filteredCurrencies.length === 0 ? (
                          <p className="py-4 text-center text-xs text-muted-foreground">
                            No currency matches &ldquo;{currencySearch}&rdquo;
                          </p>
                        ) : null}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="button" onClick={handleNextFromStep1}>
                    Next: Route
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Your origin and destination automatically become the first and last stops on your
                  route map.
                </p>

                <div className="space-y-2">
                  <Label htmlFor="wizard-origin">Origin</Label>
                  <Input
                    id="wizard-origin"
                    placeholder="e.g. Jaipur"
                    value={origin}
                    aria-invalid={Boolean(fieldErrors.origin)}
                    aria-describedby={fieldErrors.origin ? "wizard-origin-error" : undefined}
                    onChange={(e) => setOrigin(e.target.value)}
                  />
                  {fieldErrors.origin ? (
                    <p
                      id="wizard-origin-error"
                      role="alert"
                      className="text-xs font-medium text-negative"
                    >
                      {fieldErrors.origin}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wizard-destination">Destination</Label>
                  <Input
                    id="wizard-destination"
                    placeholder="e.g. Udaipur"
                    value={destination}
                    aria-invalid={Boolean(fieldErrors.destination)}
                    aria-describedby={
                      fieldErrors.destination ? "wizard-destination-error" : undefined
                    }
                    onChange={(e) => setDestination(e.target.value)}
                  />
                  {fieldErrors.destination ? (
                    <p
                      id="wizard-destination-error"
                      role="alert"
                      className="text-xs font-medium text-negative"
                    >
                      {fieldErrors.destination}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">Quick city presets</p>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_CITIES.slice(0, 6).map((city) => (
                      <button
                        key={city.name}
                        type="button"
                        onClick={() => {
                          if (!origin.trim()) setOrigin(city.name);
                          else setDestination(city.name);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-pill border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-secondary"
                      >
                        <MapPin className="h-3 w-3 text-primary" />
                        {city.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button type="button" onClick={handleNextFromStep2}>
                    Next: Invite
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <form onSubmit={handleCreateTrip} className="space-y-4">
                <div className="rounded-card border border-border bg-surface p-4 text-sm">
                  <p className="font-bold text-ink">{name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {origin} → {destination} · {currency}
                    {startDate ? ` · ${format(startDate, "dd MMM")}` : ""}
                    {endDate ? ` – ${format(endDate, "dd MMM")}` : ""}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wizard-creator-name">Your name (trip admin)</Label>
                  <Input
                    id="wizard-creator-name"
                    placeholder="e.g. Aman"
                    value={creatorName}
                    aria-invalid={Boolean(fieldErrors.creatorName)}
                    aria-describedby={
                      fieldErrors.creatorName ? "wizard-creator-name-error" : undefined
                    }
                    onChange={(e) => setCreatorName(e.target.value)}
                  />
                  {fieldErrors.creatorName ? (
                    <p
                      id="wizard-creator-name-error"
                      role="alert"
                      className="text-xs font-medium text-negative"
                    >
                      {fieldErrors.creatorName}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label>Your badge color</Label>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCreatorColor(hex)}
                        aria-label={`Select color ${hex}`}
                        className={`h-11 w-11 rounded-pill border-2 transition-transform ${
                          creatorColor === hex
                            ? "scale-105 border-ink ring-2 ring-primary"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)}>
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button
                    type="submit"
                    className="shadow-float"
                    disabled={createTripMutation.isPending}
                  >
                    <Sparkles className="h-4 w-4" />
                    {createTripMutation.isPending ? "Creating trip..." : "Create trip & get code"}
                  </Button>
                </div>
              </form>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
