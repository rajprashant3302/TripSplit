"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { differenceInCalendarDays, format } from "date-fns";
import {
  Calendar as CalendarIcon,
  MoreVertical,
  Pencil,
  RotateCcw,
  Shield,
  UserMinus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui-kit";
import {
  tripKeys,
  useLeaveMemberMutation,
  useReinstateMemberMutation,
  useSetMemberRoleMutation,
  useTripDetailQuery,
  type MemberRow,
} from "@/lib/queries/trips";
import { createClient } from "@/lib/supabase/client";

function computeTripDay(
  targetIso: string,
  tripStartDate: string | null,
  tripCreatedAt: string
): number {
  const anchor = tripStartDate ? new Date(`${tripStartDate}T00:00:00`) : new Date(tripCreatedAt);
  const target = new Date(targetIso);
  const diff = differenceInCalendarDays(target, anchor) + 1;
  return Math.max(1, diff);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
}

export default function TripPeoplePage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const queryClient = useQueryClient();
  const tripQuery = useTripDetailQuery(tripId);
  const leaveMutation = useLeaveMemberMutation(tripId);
  const reinstateMutation = useReinstateMemberMutation(tripId);
  const setRoleMutation = useSetMemberRoleMutation(tripId);

  const [leaveTarget, setLeaveTarget] = React.useState<MemberRow | null>(null);
  const [leaveDate, setLeaveDate] = React.useState<Date | undefined>(new Date());
  const [leaveTime, setLeaveTime] = React.useState("12:00");
  const [upiModalOpen, setUpiModalOpen] = React.useState(false);
  const [upiDraft, setUpiDraft] = React.useState("");
  const [savingUpi, setSavingUpi] = React.useState(false);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load crew list"
        message={
          tripQuery.error instanceof Error
            ? tripQuery.error.message
            : "We couldn't reach the trip roster right now."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  const data = tripQuery.data;
  if (!data) return null;

  const { trip, members, currentUserId, isAdmin } = data;
  const isTripOpen = trip.status === "open";

  const handleLeaveNow = async (member: MemberRow) => {
    try {
      await leaveMutation.mutateAsync({
        memberId: member.id,
        atIso: new Date().toISOString(),
      });
      toast.success(`Marked ${member.name} as left`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update member");
    }
  };

  const handleConfirmCustomLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveTarget || !leaveDate) return;

    const [hhStr, mmStr] = leaveTime.split(":");
    const hh = Number(hhStr ?? "12");
    const mm = Number(mmStr ?? "0");
    const combined = new Date(leaveDate);
    combined.setHours(Number.isFinite(hh) ? hh : 12, Number.isFinite(mm) ? mm : 0, 0, 0);

    try {
      await leaveMutation.mutateAsync({
        memberId: leaveTarget.id,
        atIso: combined.toISOString(),
      });
      toast.success(`Marked ${leaveTarget.name} as left on ${format(combined, "dd MMM · HH:mm")}`);
      setLeaveTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update member");
    }
  };

  const handleReinstate = async (member: MemberRow) => {
    try {
      await reinstateMutation.mutateAsync(member.id);
      toast.success(`Reinstated ${member.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reinstate member");
    }
  };

  const handleMakeAdmin = async (member: MemberRow) => {
    try {
      await setRoleMutation.mutateAsync({ memberId: member.id, role: "admin" });
      toast.success(`${member.name} is now a trip admin`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not promote member");
    }
  };

  const handleSaveMyUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) return;
    setSavingUpi(true);
    try {
      const supabase = createClient();
      const trimmed = upiDraft.trim() || null;
      const { error } = await supabase
        .from("users")
        .update({ upi_id: trimmed, updated_at: new Date().toISOString() })
        .eq("id", currentUserId);
      if (error) throw new Error(error.message);

      if (isTripOpen) {
        await supabase
          .from("members")
          .update({ upi_id: trimmed })
          .eq("trip_id", tripId)
          .eq("user_id", currentUserId);
      }

      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
      toast.success(trimmed ? `Saved UPI ID: ${trimmed}` : "Cleared UPI ID");
      setUpiModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save UPI ID");
    } finally {
      setSavingUpi(false);
    }
  };

  if (members.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6" />}
        title="No members yet"
        description="Share your invite link so friends can join this trip."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">People ({members.length})</h2>
          <p className="text-xs text-muted-foreground">
            Eligibility for new expenses follows each member&apos;s join and leave timestamps.
          </p>
        </div>
        {isAdmin ? <Badge variant="default">You are Admin</Badge> : null}
      </div>

      <div className="space-y-3">
        {members.map((member) => {
          const isSelf = member.user_id === currentUserId;
          const joinedDay = computeTripDay(member.joined_at, trip.start_date, trip.created_at);
          const joinedClock = format(new Date(member.joined_at), "HH:mm");
          const leftDay = member.left_at
            ? computeTripDay(member.left_at, trip.start_date, trip.created_at)
            : null;

          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-4 shadow-soft"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-sm font-bold text-white"
                  style={{ backgroundColor: member.color }}
                >
                  {getInitials(member.name)}
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate font-bold text-ink">
                      {member.name}
                      {isSelf ? (
                        <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                          (You)
                        </span>
                      ) : null}
                    </p>
                    <Badge variant={member.role === "admin" ? "default" : "secondary"}>
                      {member.role === "admin" ? "Admin" : "Member"}
                    </Badge>
                    {leftDay !== null ? <Badge variant="warning">Left Day {leftDay}</Badge> : null}
                  </div>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Joined Day {joinedDay} · {joinedClock}
                    {member.upi_id ? ` · UPI: ${member.upi_id}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {isSelf ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setUpiDraft(member.upi_id ?? "");
                      setUpiModalOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {member.upi_id ? "UPI" : "Add UPI"}
                  </Button>
                ) : null}

                {isAdmin && isTripOpen ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Admin actions for ${member.name}`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Admin actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />

                      {!member.left_at ? (
                        <>
                          <DropdownMenuItem onClick={() => void handleLeaveNow(member)}>
                            <UserMinus className="h-4 w-4 text-warning" />
                            Mark as left (now)
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setLeaveTarget(member);
                              setLeaveDate(new Date());
                              setLeaveTime(format(new Date(), "HH:mm"));
                            }}
                          >
                            <CalendarIcon className="h-4 w-4 text-warning" />
                            Mark as left (pick date &amp; time)
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem onClick={() => void handleReinstate(member)}>
                          <RotateCcw className="h-4 w-4 text-positive" />
                          Reinstate member
                        </DropdownMenuItem>
                      )}

                      {member.role !== "admin" ? (
                        <DropdownMenuItem onClick={() => void handleMakeAdmin(member)}>
                          <Shield className="h-4 w-4 text-primary" />
                          Make admin
                        </DropdownMenuItem>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Leave Date-Time Picker Dialog */}
      <Dialog open={Boolean(leaveTarget)} onOpenChange={(open) => !open && setLeaveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark {leaveTarget?.name} as left</DialogTitle>
            <DialogDescription>
              Expenses logged at or after this time will exclude {leaveTarget?.name} for non-admins.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmCustomLeave} className="space-y-4">
            <div className="flex justify-center rounded-card border border-border bg-surface p-2">
              <Calendar mode="single" selected={leaveDate} onSelect={setLeaveDate} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="leave-time">Time</Label>
              <Input
                id="leave-time"
                type="time"
                value={leaveTime}
                onChange={(e) => setLeaveTime(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLeaveTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={leaveMutation.isPending}>
                Confirm leave time
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Self UPI ID Editor Dialog */}
      <Dialog open={upiModalOpen} onOpenChange={setUpiModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your UPI ID for settlements</DialogTitle>
            <DialogDescription>
              Friends will see a &ldquo;Pay via UPI&rdquo; QR button when settling up with you.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMyUpi} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="my-upi-id">UPI ID</Label>
              <Input
                id="my-upi-id"
                placeholder="name@okicici"
                value={upiDraft}
                onChange={(e) => setUpiDraft(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUpiModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingUpi}>
                {savingUpi ? "Saving..." : "Save UPI ID"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
