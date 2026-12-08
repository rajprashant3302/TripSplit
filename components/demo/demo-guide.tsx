"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  RotateCcw,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DEMO_PROGRESS_EVENT,
  evaluateDemoGuideSteps,
  markDemoAction,
  readDemoProgress,
  type DemoLocalProgress,
} from "@/lib/demo/guide";
import type { ExpenseRow, MemberRow, StopRow, TripRow } from "@/lib/queries/trips";
import { cn } from "@/lib/utils";

export interface DemoGuideProps {
  trip: Pick<TripRow, "id" | "status" | "created_at" | "demo_key" | "join_code" | "name">;
  stops: StopRow[];
  expenses: ExpenseRow[];
  members: MemberRow[];
  onlineCount?: number;
  connectionCount?: number;
  resetting?: boolean;
  onResetDemo?: () => void;
  onOpenAddExpense?: () => void;
}

export function DemoGuide({
  trip,
  stops,
  expenses,
  members,
  onlineCount = 1,
  connectionCount = 1,
  resetting = false,
  onResetDemo,
  onOpenAddExpense,
}: DemoGuideProps) {
  const [expanded, setExpanded] = React.useState(true);
  const [localProgress, setLocalProgress] = React.useState<DemoLocalProgress>(() =>
    readDemoProgress(trip.id)
  );

  // Sync local progress from mutations + multi-tab BroadcastChannel detection
  React.useEffect(() => {
    setLocalProgress(readDemoProgress(trip.id));

    const refresh = () => setLocalProgress(readDemoProgress(trip.id));
    window.addEventListener(DEMO_PROGRESS_EVENT, refresh);
    window.addEventListener("storage", refresh);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(`tripsplit-demo-tab-${trip.id}`);
      channel.onmessage = (event) => {
        if (event.data?.type === "hello") {
          markDemoAction(trip.id, "secondDeviceSeen");
          channel?.postMessage({ type: "ack" });
        } else if (event.data?.type === "ack") {
          markDemoAction(trip.id, "secondDeviceSeen");
        }
      };
      channel.postMessage({ type: "hello" });
    }

    return () => {
      window.removeEventListener(DEMO_PROGRESS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      channel?.close();
    };
  }, [trip.id]);

  const steps = React.useMemo(
    () =>
      evaluateDemoGuideSteps({
        trip,
        stops,
        expenses,
        members,
        onlineCount,
        connectionCount,
        localProgress,
      }),
    [trip, stops, expenses, members, onlineCount, connectionCount, localProgress]
  );

  const completedCount = steps.filter((s) => s.completed).length;
  const allDone = completedCount === steps.length;
  const basePath = `/trip/${trip.id}`;

  return (
    <aside
      aria-label="Demo guide"
      className="no-print fixed bottom-20 right-3 z-40 w-[min(22rem,calc(100vw-1.5rem))] rounded-sheet border border-border bg-surface-elevated/95 shadow-float backdrop-blur-md md:bottom-5 md:right-5"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-h-[44px] flex-1 items-center gap-2 text-left"
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-card bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold tracking-tight text-ink">Demo guide</span>
              <Badge variant={allDone ? "positive" : "secondary"} className="text-[10px]">
                {completedCount}/{steps.length}
              </Badge>
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {allDone ? "All demo steps verified!" : `${trip.name} · auto-checks live`}
            </p>
          </div>
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="border-t border-border px-3.5 pb-3.5 pt-2.5">
          <ol className="space-y-1.5">
            {steps.map((step) => {
              const targetHref = `${basePath}${step.hrefSuffix}`;
              const isExpenseAction = step.id === "add_expense" && Boolean(onOpenAddExpense);
              const isSecondDevice = step.id === "second_device";

              return (
                <li key={step.id}>
                  {isExpenseAction ? (
                    <button
                      type="button"
                      onClick={onOpenAddExpense}
                      className={cn(
                        "flex min-h-[44px] w-full items-start gap-2.5 rounded-card px-2.5 py-2 text-left text-xs transition hover:bg-secondary/70",
                        step.completed && "bg-positive/10"
                      )}
                    >
                      <StepIcon completed={step.completed} />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block font-semibold",
                            step.completed ? "text-positive line-through" : "text-ink"
                          )}
                        >
                          {step.number}. {step.label}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">{step.hint}</span>
                      </span>
                    </button>
                  ) : isSecondDevice ? (
                    <div
                      className={cn(
                        "flex min-h-[44px] items-start justify-between gap-2 rounded-card px-2.5 py-2 text-xs",
                        step.completed && "bg-positive/10"
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <StepIcon completed={step.completed} />
                        <div className="min-w-0">
                          <span
                            className={cn(
                              "block font-semibold",
                              step.completed ? "text-positive line-through" : "text-ink"
                            )}
                          >
                            {step.number}. {step.label}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {step.hint}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/join/${trip.join_code}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-pill border border-border bg-surface px-2 text-[11px] font-semibold text-primary hover:bg-secondary"
                        title="Open second window with invite code"
                      >
                        2nd tab
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  ) : (
                    <Link
                      href={targetHref}
                      className={cn(
                        "flex min-h-[44px] items-start gap-2.5 rounded-card px-2.5 py-2 text-xs transition hover:bg-secondary/70",
                        step.completed && "bg-positive/10"
                      )}
                    >
                      <StepIcon completed={step.completed} />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block font-semibold",
                            step.completed ? "text-positive line-through" : "text-ink"
                          )}
                        >
                          {step.number}. {step.label}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">{step.hint}</span>
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
            <Button variant="ghost" size="sm" asChild className="min-h-[36px] px-2 text-xs">
              <Link href="/demo">Demo hub</Link>
            </Button>
            {onResetDemo ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resetting}
                onClick={onResetDemo}
                className="min-h-[36px] px-2.5 text-xs"
              >
                <RotateCcw className={cn("h-3.5 w-3.5", resetting && "animate-spin")} />
                {resetting ? "Resetting..." : "Reset demo"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </aside>
  );
}

function StepIcon({ completed }: { completed: boolean }) {
  return completed ? (
    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
  ) : (
    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
  );
}
