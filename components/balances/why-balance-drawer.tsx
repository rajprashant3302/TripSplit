"use client";

import * as React from "react";
import { format } from "date-fns";
import { ArrowDownLeft, ArrowUpRight, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { CategoryChip, Money } from "@/components/ui-kit";
import type { MemberLedgerEntry } from "@/lib/queries/selectors";

export interface WhyBalanceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: MemberLedgerEntry | null;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isDesktop;
}

export function WhyBalanceDrawer({ open, onOpenChange, entry }: WhyBalanceDrawerProps) {
  const isDesktop = useIsDesktop();
  if (!entry) return null;

  const { member, balance, paidItems, consumedItems, isCurrentUser } = entry;

  const content = (
    <div className="space-y-5">
      {/* Net Formula Card */}
      <div className="rounded-card border border-border bg-surface p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Net Formula
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <div className="rounded-sm border border-border bg-surface-elevated px-2.5 py-1.5">
            <span className="text-xs text-muted-foreground">Paid </span>
            <Money paise={balance.paid} tone="neutral" />
          </div>
          <span className="font-bold text-muted-foreground">−</span>
          <div className="rounded-sm border border-border bg-surface-elevated px-2.5 py-1.5">
            <span className="text-xs text-muted-foreground">Consumed </span>
            <Money paise={balance.owed} tone="neutral" />
          </div>
          <span className="font-bold text-muted-foreground">=</span>
          <div className="rounded-sm border border-border bg-surface-elevated px-2.5 py-1.5">
            <span className="text-xs text-muted-foreground">Net </span>
            <Money paise={balance.net} showSign />
          </div>
        </div>
      </div>

      {/* Paid Section */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <ArrowUpRight className="h-4 w-4 text-positive" />
            Paid ({paidItems.length})
          </h3>
          <Money paise={balance.paid} tone="neutral" className="text-sm" />
        </div>

        {paidItems.length === 0 ? (
          <p className="rounded-card border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
            {member.name} has not paid for any actual expenses yet.
          </p>
        ) : (
          <div className="space-y-2">
            {paidItems.map((item) => (
              <div
                key={item.expenseId}
                className="flex items-center justify-between gap-2 rounded-card border border-border bg-surface-elevated px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{format(new Date(item.spentAt), "dd MMM · HH:mm")}</span>
                    <CategoryChip category={item.category} className="px-2 py-0 text-[10px]" />
                  </div>
                </div>
                <Money paise={item.amountMinor} tone="positive" showSign className="text-sm" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Consumed Section */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <ArrowDownLeft className="h-4 w-4 text-negative" />
            Consumed ({consumedItems.length})
          </h3>
          <Money paise={balance.owed} tone="neutral" className="text-sm" />
        </div>

        {consumedItems.length === 0 ? (
          <p className="rounded-card border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
            No consumption shares assigned to {member.name} yet.
          </p>
        ) : (
          <div className="space-y-2">
            {consumedItems.map((item) => (
              <div
                key={item.expenseId}
                className="flex items-center justify-between gap-2 rounded-card border border-border bg-surface-elevated px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                    {item.forced ? (
                      <Badge variant="warning" className="gap-1 text-[10px]">
                        <ShieldAlert className="h-3 w-3" />
                        Admin override
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{format(new Date(item.spentAt), "dd MMM · HH:mm")}</span>
                    <CategoryChip category={item.category} className="px-2 py-0 text-[10px]" />
                  </div>
                </div>
                <Money paise={-item.shareMinor} className="text-sm" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  const titleText = `Why this balance? — ${member.name}${isCurrentUser ? " (You)" : ""}`;
  const subtitleText =
    balance.net > 0
      ? `Group owes ${member.name}`
      : balance.net < 0
        ? `${member.name} owes the group`
        : `${member.name} is all squared up`;

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{titleText}</DialogTitle>
            <DialogDescription>{subtitleText}</DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader>
          <DrawerTitle>{titleText}</DrawerTitle>
          <DrawerDescription>{subtitleText}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-6">{content}</div>
      </DrawerContent>
    </Drawer>
  );
}
