"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  MapPin,
  Plus,
  Route as RouteIcon,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { LegConnector } from "@/components/route/leg-connector";
import { SortableStopCard } from "@/components/route/sortable-stop-card";
import { StopEditorSheet, type StopFormValues } from "@/components/route/stop-editor-sheet";
import { useTripWorkspace } from "@/components/trips/trip-shell";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui-kit";
import {
  ConflictError,
  useChangeLegModeMutation,
  useDeleteStopMutation,
  useInsertStopMutation,
  useReorderStopMutation,
  useUpdateStopMutation,
} from "@/lib/queries/stops";
import { useTripDetailQuery, type StopRow } from "@/lib/queries/trips";
import { formatDistanceKm, haversineKm } from "@/lib/route/geo";
import type { DbTravelMode } from "@/lib/supabase/database.types";

const RouteMap = dynamic(() => import("@/components/route/route-map"), {
  ssr: false,
  loading: () => <SkeletonCard variant="card" className="h-64 lg:h-[460px]" />,
});

interface InsertAnchor {
  prevStop: StopRow | null;
  nextStop: StopRow | null;
}

export default function TripRoutePage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;
  const { setEditingPresence, showConflictToast } = useTripWorkspace();

  const tripQuery = useTripDetailQuery(tripId);
  const insertStop = useInsertStopMutation(tripId);
  const updateStop = useUpdateStopMutation(tripId);
  const changeLegMode = useChangeLegModeMutation(tripId);
  const reorderStop = useReorderStopMutation(tripId);
  const deleteStop = useDeleteStopMutation(tripId);

  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editorMode, setEditorMode] = React.useState<"add" | "edit">("add");
  const [editingStop, setEditingStop] = React.useState<StopRow | null>(null);
  const [insertAnchor, setInsertAnchor] = React.useState<InsertAnchor>({
    prevStop: null,
    nextStop: null,
  });
  const [deleteTarget, setDeleteTarget] = React.useState<StopRow | null>(null);
  const [selectedStopId, setSelectedStopId] = React.useState<string | null>(null);
  const [mobileMapOpen, setMobileMapOpen] = React.useState(true);
  const [isDragging, setIsDragging] = React.useState(false);
  const [reorderAnnouncement, setReorderAnnouncement] = React.useState("");

  const stopCardRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const stops = React.useMemo(
    () => [...(tripQuery.data?.stops ?? [])].sort((a, b) => a.position - b.position),
    [tripQuery.data?.stops]
  );

  const isClosed = tripQuery.data?.trip.status === "closed";

  const totalEstimatedKm = React.useMemo(() => {
    let total = 0;
    for (let i = 0; i < stops.length - 1; i += 1) {
      const a = stops[i];
      const b = stops[i + 1];
      if (a && b && a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) {
        total += haversineKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
      }
    }
    return total;
  }, [stops]);

  const handleSelectFromMap = React.useCallback((stopId: string) => {
    setSelectedStopId(stopId);
    const el = stopCardRefs.current[stopId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const handleSelectFromTimeline = React.useCallback((stop: StopRow) => {
    setSelectedStopId(stop.id);
  }, []);

  const handleShowConflictOrError = (err: unknown) => {
    if (err instanceof ConflictError) {
      showConflictToast(err.details, err.message);
    } else {
      toast.error(err instanceof Error ? err.message : "Could not save stop change");
    }
  };

  const openAddStop = (prevStop: StopRow | null, nextStop: StopRow | null) => {
    setEditorMode("add");
    setEditingStop(null);
    setInsertAnchor({ prevStop, nextStop });
    setEditorOpen(true);
  };

  const openEditStop = (stop: StopRow) => {
    setEditorMode("edit");
    setEditingStop(stop);
    setEditingPresence({ type: "stop", id: stop.id, title: stop.name });
    setEditorOpen(true);
  };

  const handleSaveEditor = async (values: StopFormValues) => {
    try {
      if (editorMode === "add") {
        const inheritedMode: DbTravelMode =
          insertAnchor.prevStop?.mode_to_next ?? insertAnchor.nextStop?.mode_to_next ?? "car";

        await insertStop.mutateAsync({
          ...values,
          modeToNext: inheritedMode,
          prevStop: insertAnchor.prevStop,
          nextStop: insertAnchor.nextStop,
          allStops: stops,
        });
        toast.success(`Added stop "${values.name}"`);
        setEditorOpen(false);
      } else if (editingStop) {
        await updateStop.mutateAsync({
          stopId: editingStop.id,
          expectedVersion: editingStop.version,
          ...values,
        });
        toast.success(`Updated "${values.name}"`);
        setEditorOpen(false);
      }
    } catch (err) {
      handleShowConflictOrError(err);
      if (err instanceof ConflictError) {
        setEditorOpen(false);
        setEditingPresence(null);
      }
    }
  };

  const handleChangeMode = async (stop: StopRow, mode: DbTravelMode) => {
    try {
      await changeLegMode.mutateAsync({
        stopId: stop.id,
        expectedVersion: stop.version,
        mode,
      });
    } catch (err) {
      handleShowConflictOrError(err);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setIsDragging(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = stops.findIndex((s) => s.id === String(active.id));
    const newIndex = stops.findIndex((s) => s.id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    try {
      await reorderStop.mutateAsync({
        sortedStops: stops,
        fromIndex: oldIndex,
        toIndex: newIndex,
      });
    } catch (err) {
      handleShowConflictOrError(err);
    }
  };

  const handleMoveStop = async (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= stops.length) return;
    const moved = stops[fromIndex];
    try {
      await reorderStop.mutateAsync({
        sortedStops: stops,
        fromIndex,
        toIndex,
      });
      if (moved) {
        setReorderAnnouncement(
          `Moved ${moved.name} from position ${fromIndex + 1} to position ${toIndex + 1} of ${stops.length}.`
        );
      }
    } catch (err) {
      handleShowConflictOrError(err);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStop.mutateAsync(deleteTarget.id);
      toast.success(`Removed "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete stop");
    }
  };

  const handleAddIdeasToNotes = async (stop: StopRow, ideasText: string) => {
    const nextNotes = stop.notes?.trim() ? `${stop.notes.trim()}\n\n${ideasText}` : ideasText;
    try {
      await updateStop.mutateAsync({
        stopId: stop.id,
        expectedVersion: stop.version,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        arriveAt: stop.arrive_at,
        departAt: stop.depart_at,
        stayMinutes: stop.stay_minutes,
        notes: nextNotes,
      });
      toast.success(`Added ideas to "${stop.name}" notes`);
    } catch (err) {
      handleShowConflictOrError(err);
    }
  };

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonCard variant="card" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="card" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load route"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Unable to fetch stops."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Route Timeline ({stops.length})</h2>
          <p className="text-xs text-muted-foreground">
            {totalEstimatedKm > 0
              ? `~${formatDistanceKm(totalEstimatedKm)} total estimated distance · Tap a stop or marker to focus`
              : "Add coordinates via search to see distance & map pins"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {stops.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileMapOpen((v) => !v)}
              className="lg:hidden"
            >
              <MapIcon className="h-4 w-4" />
              {mobileMapOpen ? "Hide map" : "Show map"}
              {mobileMapOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          ) : null}

          {!isClosed ? (
            <Button
              type="button"
              size="sm"
              onClick={() => openAddStop(stops[stops.length - 1] ?? null, null)}
            >
              <Plus className="h-4 w-4" />
              Add stop
            </Button>
          ) : null}
        </div>
      </div>

      {stops.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="Add your first stop"
          description="Build your route by adding your starting point, stops along the way, and final destination."
          action={
            !isClosed ? (
              <Button type="button" onClick={() => openAddStop(null, null)}>
                <Plus className="h-4 w-4" />
                Add your first stop
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Mobile collapsible map strip above timeline */}
          {mobileMapOpen ? (
            <div className="lg:hidden">
              <RouteMap
                stops={stops}
                selectedStopId={selectedStopId}
                onSelectStop={handleSelectFromMap}
                isDragging={isDragging}
              />
            </div>
          ) : null}

          {/* Left Column: Vertical Timeline */}
          <div className="space-y-2 lg:col-span-7">
            <div role="status" aria-live="polite" className="sr-only">
              {reorderAnnouncement}
            </div>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              accessibility={{
                announcements: {
                  onDragStart: ({ active }) => {
                    const idx = stops.findIndex((s) => s.id === String(active.id));
                    const name = stops[idx]?.name ?? "stop";
                    return `Picked up ${name} at position ${idx + 1} of ${stops.length}.`;
                  },
                  onDragOver: ({ active, over }) => {
                    if (!over) return "";
                    const aIdx = stops.findIndex((s) => s.id === String(active.id));
                    const oIdx = stops.findIndex((s) => s.id === String(over.id));
                    return `Moving ${stops[aIdx]?.name ?? "stop"} to position ${oIdx + 1}.`;
                  },
                  onDragEnd: ({ active, over }) => {
                    const aIdx = stops.findIndex((s) => s.id === String(active.id));
                    const name = stops[aIdx]?.name ?? "stop";
                    if (!over) return `${name} stayed at position ${aIdx + 1}.`;
                    const oIdx = stops.findIndex((s) => s.id === String(over.id));
                    return `Moved ${name} to position ${oIdx + 1} of ${stops.length}.`;
                  },
                  onDragCancel: ({ active }) => {
                    const aIdx = stops.findIndex((s) => s.id === String(active.id));
                    return `Reordering ${stops[aIdx]?.name ?? "stop"} cancelled.`;
                  },
                },
              }}
              onDragStart={() => setIsDragging(true)}
              onDragCancel={() => setIsDragging(false)}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={stops.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-1">
                  {stops.map((stop, idx) => {
                    const nextStop = idx < stops.length - 1 ? stops[idx + 1] : null;
                    return (
                      <div
                        key={stop.id}
                        ref={(el) => {
                          stopCardRefs.current[stop.id] = el;
                        }}
                      >
                        <SortableStopCard
                          stop={stop}
                          index={idx}
                          totalStops={stops.length}
                          prevStopName={idx > 0 ? stops[idx - 1]?.name : undefined}
                          nextStopName={nextStop?.name}
                          disabled={isClosed}
                          isSelected={selectedStopId === stop.id}
                          onSelect={handleSelectFromTimeline}
                          onEdit={openEditStop}
                          onDelete={setDeleteTarget}
                          onMoveUp={() => void handleMoveStop(idx, idx - 1)}
                          onMoveDown={() => void handleMoveStop(idx, idx + 1)}
                          onAddIdeasToNotes={handleAddIdeasToNotes}
                        />

                        {nextStop ? (
                          <LegConnector
                            prevStop={stop}
                            nextStop={nextStop}
                            disabled={isClosed}
                            onChangeMode={(mode) => void handleChangeMode(stop, mode)}
                            onAddStopHere={() => openAddStop(stop, nextStop)}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>

            {!isClosed ? (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openAddStop(stops[stops.length - 1] ?? null, null)}
                >
                  <RouteIcon className="h-4 w-4" />
                  Add stop at end
                </Button>
              </div>
            ) : null}
          </div>

          {/* Desktop Right-Hand Sticky Map Panel */}
          <div className="hidden lg:sticky lg:top-20 lg:col-span-5 lg:block">
            <RouteMap
              stops={stops}
              selectedStopId={selectedStopId}
              onSelectStop={handleSelectFromMap}
              isDragging={isDragging}
            />
          </div>
        </div>
      )}

      {/* Add / Edit Stop Sheet */}
      <StopEditorSheet
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) setEditingPresence(null);
        }}
        mode={editorMode}
        initialStop={editingStop}
        submitting={insertStop.isPending || updateStop.isPending}
        onSave={handleSaveEditor}
      />

      {/* Delete Confirmation Sheet */}
      <Sheet open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <SheetContent side="bottom" className="mx-auto max-w-lg">
          <SheetHeader>
            <SheetTitle>Remove &ldquo;{deleteTarget?.name}&rdquo;?</SheetTitle>
            <SheetDescription>
              Removing this stop merges the surrounding legs and keeps the earlier leg&apos;s travel
              mode.
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="mt-5">
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteStop.isPending}
            >
              <Trash2 className="h-4 w-4" />
              {deleteStop.isPending ? "Removing..." : "Remove stop"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
