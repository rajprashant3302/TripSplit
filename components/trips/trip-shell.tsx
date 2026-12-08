"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  LayoutDashboard,
  Lock,
  MapPin,
  Receipt,
  RotateCcw,
  Scale,
  Share2,
  Users,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import { createDemoTrip } from "@/app/demo/actions";
import { DemoGuide } from "@/components/demo/demo-guide";
import { ExpenseComposer, type ExpenseWithShares } from "@/components/expenses/expense-composer";
import { ConflictDiffDialog } from "@/components/trips/conflict-diff-dialog";
import { ShareTripCard } from "@/components/trips/share-trip-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AppShell, ErrorState, SkeletonCard, type NavItem } from "@/components/ui-kit";
import { clearDemoProgress } from "@/lib/demo/guide";
import { useTripDetailQuery } from "@/lib/queries/trips";
import {
  useTripRealtime,
  type ActiveEditor,
  type EditingPresence,
} from "@/lib/queries/use-trip-realtime";
import type { ConflictDetails } from "@/lib/supabase/versioned-update";
import { cn } from "@/lib/utils";

interface TripWorkspaceContextValue {
  openAddExpense: () => void;
  openEditExpense: (expense: ExpenseWithShares) => void;
  onlineMemberIds: Set<string>;
  activeEditors: ActiveEditor[];
  isReconnecting: boolean;
  setEditingPresence: (editing: EditingPresence | null) => void;
  showConflictToast: (details: ConflictDetails, message?: string) => void;
}

const TripWorkspaceContext = React.createContext<TripWorkspaceContextValue>({
  openAddExpense: () => {},
  openEditExpense: () => {},
  onlineMemberIds: new Set(),
  activeEditors: [],
  isReconnecting: false,
  setEditingPresence: () => {},
  showConflictToast: () => {},
});

export function useExpenseComposer() {
  return React.useContext(TripWorkspaceContext);
}

export function useTripWorkspace() {
  return React.useContext(TripWorkspaceContext);
}

/** Shared layout shell for `/trip/[id]` pages with Realtime presence, conflict diff review, and Quick-Add Expense modal. */
export function TripShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const tripId = params.id;

  const tripQuery = useTripDetailQuery(tripId);
  const data = tripQuery.data;
  const trip = data?.trip;

  const realtime = useTripRealtime(
    tripId,
    data?.currentMember ? { id: data.currentMember.id, name: data.currentMember.name } : null
  );

  const [composerOpen, setComposerOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<ExpenseWithShares | null>(null);
  const [conflictToReview, setConflictToReview] = React.useState<ConflictDetails | null>(null);
  const [resettingDemo, setResettingDemo] = React.useState(false);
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

  const handleResetDemo = React.useCallback(async () => {
    setResettingDemo(true);
    try {
      clearDemoProgress(tripId);
      const res = await createDemoTrip({ reset: true });
      toast.success("Reset your private demo copy!");
      const targetId = trip?.demo_key === "cycle" ? res.cycleTripId : res.rajasthanTripId;
      router.replace(`/trip/${targetId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reset demo");
    } finally {
      setResettingDemo(false);
    }
  }, [tripId, trip?.demo_key, router]);

  const showConflictToast = React.useCallback((details: ConflictDetails, message?: string) => {
    toast.warning("Conflict detected — loaded latest changes", {
      description: message ?? "Another traveler saved an update while you were editing.",
      action: {
        label: "Review changes",
        onClick: () => setConflictToReview(details),
      },
      duration: 8000,
    });
  }, []);

  const openAddExpense = React.useCallback(() => {
    if (trip?.status === "closed") {
      toast.error("Trip is closed — expenses are locked.");
      return;
    }
    setEditingExpense(null);
    setComposerOpen(true);
  }, [trip?.status]);

  const openEditExpense = React.useCallback(
    (expense: ExpenseWithShares) => {
      if (trip?.status === "closed") {
        toast.error("Trip is closed — expenses are locked.");
        return;
      }
      setEditingExpense(expense);
      setComposerOpen(true);
    },
    [trip?.status]
  );

  const basePath = `/trip/${tripId}`;

  const tabs: Array<NavItem & { matchExact?: boolean }> = [
    {
      id: "overview",
      label: "Overview",
      href: basePath,
      icon: <LayoutDashboard className="h-5 w-5" />,
      matchExact: true,
    },
    {
      id: "route",
      label: "Route",
      href: `${basePath}/route`,
      icon: <MapPin className="h-5 w-5" />,
    },
    {
      id: "expenses",
      label: "Expenses",
      href: `${basePath}/expenses`,
      icon: <Receipt className="h-5 w-5" />,
    },
    {
      id: "balances",
      label: "Balances",
      href: `${basePath}/balances`,
      icon: <Scale className="h-5 w-5" />,
    },
    {
      id: "people",
      label: "People",
      href: `${basePath}/people`,
      icon: <Users className="h-5 w-5" />,
    },
  ];

  const activeTab =
    tabs.find((t) => (t.matchExact ? pathname === t.href : pathname?.startsWith(t.href ?? "")))
      ?.id ?? "overview";

  const workspaceValue = React.useMemo<TripWorkspaceContextValue>(
    () => ({
      openAddExpense,
      openEditExpense,
      onlineMemberIds: realtime.onlineMemberIds,
      activeEditors: realtime.activeEditors,
      isReconnecting: realtime.isReconnecting,
      setEditingPresence: realtime.setEditingPresence,
      showConflictToast,
    }),
    [
      openAddExpense,
      openEditExpense,
      realtime.onlineMemberIds,
      realtime.activeEditors,
      realtime.isReconnecting,
      realtime.setEditingPresence,
      showConflictToast,
    ]
  );

  return (
    <TripWorkspaceContext.Provider value={workspaceValue}>
      <AppShell
        title={trip?.name ?? "Loading trip..."}
        subtitle={
          trip
            ? `${trip.origin || "Start"} → ${trip.destination || "End"} · ${trip.join_code}`
            : "Syncing room..."
        }
        navItems={tabs}
        activeNavId={activeTab}
        addLabel="Add expense"
        onAddClick={openAddExpense}
        headerRight={
          <div className="flex items-center gap-2">
            {realtime.isReconnecting ? (
              <Badge variant="warning" className="gap-1">
                <WifiOff className="h-3 w-3" />
                Reconnecting...
              </Badge>
            ) : null}
            {trip ? (
              <>
                {trip.demo_key ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={resettingDemo}
                    onClick={() => void handleResetDemo()}
                    title="Reset demo trip back to clean initial state"
                  >
                    <RotateCcw className={cn("h-4 w-4", resettingDemo && "animate-spin")} />
                    <span className="hidden sm:inline">Reset demo</span>
                  </Button>
                ) : null}
                {trip.status === "closed" ? <Badge variant="secondary">Closed</Badge> : null}
                <Button variant="outline" size="sm" asChild>
                  <Link href={`${basePath}/settle`}>
                    <Scale className="h-4 w-4" />
                    <span className="hidden sm:inline">Settle</span>
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`${basePath}/report`}>
                    <BarChart3 className="h-4 w-4" />
                    <span className="hidden sm:inline">Report</span>
                  </Link>
                </Button>
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Share2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Invite</span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="bottom" className="mx-auto max-w-2xl">
                    <SheetHeader>
                      <SheetTitle>Invite to {trip.name}</SheetTitle>
                      <SheetDescription>
                        Share the code, link, or QR code with your travel crew.
                      </SheetDescription>
                    </SheetHeader>
                    <div className="mt-4">
                      <ShareTripCard
                        tripId={trip.id}
                        tripName={trip.name}
                        joinCode={trip.join_code}
                        showOpenTrip={false}
                      />
                    </div>
                  </SheetContent>
                </Sheet>
              </>
            ) : null}
          </div>
        }
      >
        {/* Offline read-only fallback indicator */}
        {isOffline ? (
          <div
            role="status"
            className="no-print mb-4 flex items-center gap-2 rounded-card border border-warning/35 bg-warning/10 px-4 py-2.5 text-xs font-semibold text-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You&apos;re offline — viewing the last cached snapshot of this trip.</span>
          </div>
        ) : null}

        {/* Frozen read-only banner when trip is closed */}
        {trip?.status === "closed" ? (
          <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-secondary/80 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Lock className="h-4 w-4 text-primary" />
              <span>
                This trip is closed and frozen — route, expenses, and member edits are locked.
              </span>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href={`${basePath}/report`}>View Analysis Report</Link>
            </Button>
          </div>
        ) : null}

        {/* Subtle live presence editing hint */}
        {realtime.activeEditors.length > 0 ? (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {realtime.activeEditors.map((editor) => (
              <span
                key={`${editor.memberId}-${editor.editing.id}`}
                className="inline-flex items-center gap-1.5 rounded-pill border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
              >
                <span className="h-2 w-2 animate-pulse rounded-pill bg-primary" />
                {editor.name} is editing
                {editor.editing.title ? ` ${editor.editing.title}` : ""}
              </span>
            ))}
          </div>
        ) : null}

        {/* Mobile 5-Tab Bar (390px-first access to all 5 tabs) */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden" aria-label="Trip tabs">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <Link
                key={tab.id}
                href={tab.href ?? "#"}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-elevated text-muted-foreground hover:text-ink"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {tripQuery.isLoading ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <SkeletonCard variant="stat" />
              <SkeletonCard variant="stat" />
              <SkeletonCard variant="stat" />
            </div>
            <SkeletonCard variant="card" />
          </div>
        ) : tripQuery.isError ? (
          <ErrorState
            title="Could not open trip"
            message={
              tripQuery.error instanceof Error
                ? tripQuery.error.message
                : "Make sure you have joined this trip."
            }
            onRetry={() => void tripQuery.refetch()}
          />
        ) : (
          children
        )}

        {data ? (
          <ExpenseComposer
            open={composerOpen}
            onOpenChange={(open) => {
              setComposerOpen(open);
              if (!open) realtime.setEditingPresence(null);
            }}
            trip={data.trip}
            members={data.members}
            currentMember={data.currentMember}
            currentUserId={data.currentUserId}
            isAdmin={data.isAdmin}
            editingExpense={editingExpense}
          />
        ) : null}

        <ConflictDiffDialog conflict={conflictToReview} onClose={() => setConflictToReview(null)} />

        {data?.trip.demo_key ? (
          <DemoGuide
            trip={data.trip}
            stops={data.stops}
            expenses={data.expenses}
            members={data.members}
            onlineCount={realtime.onlineMemberIds.size}
            connectionCount={realtime.connectionCount}
            resetting={resettingDemo}
            onResetDemo={() => void handleResetDemo()}
            onOpenAddExpense={openAddExpense}
          />
        ) : null}
      </AppShell>
    </TripWorkspaceContext.Provider>
  );
}
