"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Loader2, MapPin, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { computeStayMinutes } from "@/lib/route/geo";
import { searchNominatimPlaces, type PlaceSuggestion } from "@/lib/route/nominatim";
import type { StopRow } from "@/lib/queries/trips";

export interface StopFormValues {
  name: string;
  lat: number | null;
  lng: number | null;
  arriveAt: string | null;
  departAt: string | null;
  stayMinutes: number | null;
  notes: string;
}

export interface StopEditorSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  initialStop?: StopRow | null;
  submitting?: boolean;
  onSave: (values: StopFormValues) => Promise<void>;
}

function splitIsoToDateAndTime(iso: string | null | undefined): {
  date: Date | undefined;
  time: string;
} {
  if (!iso) return { date: undefined, time: "10:00" };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { date: undefined, time: "10:00" };
  return {
    date: parsed,
    time: format(parsed, "HH:mm"),
  };
}

function combineDateAndTime(date: Date | undefined, time: string): string | null {
  if (!date) return null;
  const [hhStr, mmStr] = time.split(":");
  const hh = Number(hhStr ?? "10");
  const mm = Number(mmStr ?? "0");
  const d = new Date(date);
  d.setHours(Number.isFinite(hh) ? hh : 10, Number.isFinite(mm) ? mm : 0, 0, 0);
  return d.toISOString();
}

export function StopEditorSheet({
  open,
  onOpenChange,
  mode,
  initialStop,
  submitting = false,
  onSave,
}: StopEditorSheetProps) {
  const [name, setName] = React.useState("");
  const [lat, setLat] = React.useState<number | null>(null);
  const [lng, setLng] = React.useState<number | null>(null);
  const [arriveDate, setArriveDate] = React.useState<Date | undefined>(undefined);
  const [arriveTime, setArriveTime] = React.useState("10:00");
  const [departDate, setDepartDate] = React.useState<Date | undefined>(undefined);
  const [departTime, setDepartTime] = React.useState("14:00");
  const [stayMinutes, setStayMinutes] = React.useState<string>("");
  const [stayEditedManually, setStayEditedManually] = React.useState(false);
  const [notes, setNotes] = React.useState("");

  // Nominatim place autocomplete state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [suggestions, setSuggestions] = React.useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searchFailed, setSearchFailed] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialStop) {
      setName(initialStop.name);
      setSearchQuery(initialStop.name);
      setLat(initialStop.lat);
      setLng(initialStop.lng);
      const arr = splitIsoToDateAndTime(initialStop.arrive_at);
      const dep = splitIsoToDateAndTime(initialStop.depart_at);
      setArriveDate(arr.date);
      setArriveTime(arr.time);
      setDepartDate(dep.date);
      setDepartTime(dep.time);
      setStayMinutes(initialStop.stay_minutes !== null ? String(initialStop.stay_minutes) : "");
      setStayEditedManually(false);
      setNotes(initialStop.notes ?? "");
    } else {
      setName("");
      setSearchQuery("");
      setLat(null);
      setLng(null);
      setArriveDate(undefined);
      setArriveTime("10:00");
      setDepartDate(undefined);
      setDepartTime("14:00");
      setStayMinutes("");
      setStayEditedManually(false);
      setNotes("");
    }
    setSuggestions([]);
    setSearchFailed(false);
  }, [open, mode, initialStop]);

  // Auto-compute stay duration whenever arrive/depart change unless user manually overrode it
  React.useEffect(() => {
    if (stayEditedManually) return;
    const arrIso = combineDateAndTime(arriveDate, arriveTime);
    const depIso = combineDateAndTime(departDate, departTime);
    const computed = computeStayMinutes(arrIso, depIso);
    if (computed !== null) {
      setStayMinutes(String(computed));
    }
  }, [arriveDate, arriveTime, departDate, departTime, stayEditedManually]);

  // Debounced Nominatim search (rate limited in nominatim.ts)
  React.useEffect(() => {
    const q = searchQuery.trim();
    if (!open || q.length < 2 || q === initialStop?.name) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchFailed(false);
      try {
        const results = await searchNominatimPlaces(q, controller.signal);
        setSuggestions(results);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSearchFailed(true);
          setSuggestions([]);
        }
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, open, initialStop?.name]);

  const handleSelectSuggestion = (place: PlaceSuggestion) => {
    setName(place.name);
    setSearchQuery(place.name);
    setLat(place.lat);
    setLng(place.lng);
    setSuggestions([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (name || searchQuery).trim();
    if (finalName.length < 2) return;

    const arriveAt = combineDateAndTime(arriveDate, arriveTime);
    const departAt = combineDateAndTime(departDate, departTime);
    const parsedStay =
      stayMinutes.trim() === "" ? null : Math.max(0, Math.round(Number(stayMinutes)));

    await onSave({
      name: finalName,
      lat,
      lng,
      arriveAt,
      departAt,
      stayMinutes: Number.isFinite(parsedStay) ? parsedStay : null,
      notes,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{mode === "add" ? "Add route stop" : `Edit ${initialStop?.name}`}</SheetTitle>
          <SheetDescription>Search OpenStreetMap or type any place name manually.</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Place Search + Manual Name */}
          <div className="space-y-2">
            <Label htmlFor="stop-search">Place name</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="stop-search"
                placeholder="Search city or landmark (e.g. Pushkar)"
                className="pl-9 pr-9"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setName(e.target.value);
                }}
                required
              />
              {searching ? (
                <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-primary" />
              ) : null}
            </div>

            {suggestions.length > 0 ? (
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-card border border-border bg-surface p-1.5">
                {suggestions.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(place)}
                    className="flex min-h-[44px] w-full items-start gap-2 rounded-sm px-2.5 py-2 text-left text-xs hover:bg-secondary"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{place.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {place.displayName}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}

            {searchFailed ? (
              <p className="text-[11px] text-warning">
                Place search unavailable right now — manual stop name works normally.
              </p>
            ) : null}

            {lat !== null && lng !== null ? (
              <div className="flex items-center justify-between rounded-sm bg-positive/10 px-2.5 py-1.5 text-xs text-positive">
                <span className="font-mono">
                  Pinned: {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLat(null);
                    setLng(null);
                  }}
                  aria-label="Clear coordinates"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-pill hover:bg-positive/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          {/* Arrival Date & Time */}
          <div className="space-y-2">
            <Label>Planned arrival</Label>
            <div className="grid grid-cols-2 gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="justify-start font-normal">
                    <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    {arriveDate ? format(arriveDate, "dd MMM") : "Date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={arriveDate}
                    onSelect={(d) => {
                      setStayEditedManually(false);
                      setArriveDate(d);
                    }}
                  />
                </PopoverContent>
              </Popover>

              <Input
                type="time"
                aria-label="Arrival time"
                value={arriveTime}
                onChange={(e) => {
                  setStayEditedManually(false);
                  setArriveTime(e.target.value);
                }}
              />
            </div>
          </div>

          {/* Departure Date & Time */}
          <div className="space-y-2">
            <Label>Planned departure</Label>
            <div className="grid grid-cols-2 gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="justify-start font-normal">
                    <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    {departDate ? format(departDate, "dd MMM") : "Date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={departDate}
                    onSelect={(d) => {
                      setStayEditedManually(false);
                      setDepartDate(d);
                    }}
                  />
                </PopoverContent>
              </Popover>

              <Input
                type="time"
                aria-label="Departure time"
                value={departTime}
                onChange={(e) => {
                  setStayEditedManually(false);
                  setDepartTime(e.target.value);
                }}
              />
            </div>
          </div>

          {/* Duration of stay (auto-computed, editable) */}
          <div className="space-y-2">
            <Label htmlFor="stay-minutes">Duration of stay (minutes, auto-computed)</Label>
            <Input
              id="stay-minutes"
              type="number"
              min={0}
              placeholder="e.g. 180"
              value={stayMinutes}
              onChange={(e) => {
                setStayEditedManually(true);
                setStayMinutes(e.target.value);
              }}
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="stop-notes">Notes</Label>
            <textarea
              id="stop-notes"
              rows={3}
              placeholder="Check-in info, meetup spot, booking ref..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-input bg-surface-elevated px-3.5 py-2 text-sm text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <SheetFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : mode === "add" ? "Add stop" : "Save changes"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
