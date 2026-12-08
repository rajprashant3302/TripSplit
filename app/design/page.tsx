"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar as CalendarIcon, MapPin, Plus, Receipt, Users } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AppShell,
  AvatarStack,
  CategoryChip,
  Chip,
  EmptyState,
  ErrorState,
  ModeChip,
  Money,
  SkeletonCard,
  StatCard,
  ThemeToggle,
  type ExpenseCategory,
  type TravelMode,
} from "@/components/ui-kit";

const DEMO_MEMBERS = [
  { id: "1", name: "Aarav Mehta", color: "#4F46E5", isOnline: true },
  { id: "2", name: "Diya Nair", color: "#FF6B4A", isOnline: true },
  { id: "3", name: "Kabir Rao", color: "#10B981" },
  { id: "4", name: "Meera Shah", color: "#F59E0B", isOnline: true },
  { id: "5", name: "Rohan Verma", color: "#0EA5E9" },
  { id: "6", name: "Tara Sen", color: "#EC4899" },
];

const COLOR_TOKENS = [
  { name: "Primary", hex: "#4F46E5", swatch: "bg-primary" },
  { name: "Primary Deep", hex: "#3730A3", swatch: "bg-primary-deep" },
  { name: "Accent", hex: "#FF6B4A", swatch: "bg-accent" },
  { name: "Positive", hex: "#10B981", swatch: "bg-positive" },
  { name: "Negative", hex: "#EF4444", swatch: "bg-negative" },
  { name: "Warning", hex: "#F59E0B", swatch: "bg-warning" },
  { name: "Ink", hex: "#0B1020", swatch: "bg-ink" },
  { name: "Surface", hex: "#F5F5FB", swatch: "bg-surface border border-border" },
];

const TRAVEL_MODES: TravelMode[] = ["flight", "train", "bus", "car", "ferry", "walk", "stay"];
const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "food",
  "stay",
  "transport",
  "activities",
  "shopping",
  "other",
];

function ThemeShowcasePanel({ mode }: { mode: "light" | "dark" }) {
  return (
    <div
      className={
        mode === "dark"
          ? "dark rounded-sheet border border-border bg-surface p-5 text-ink shadow-soft"
          : "rounded-sheet border border-border bg-surface p-5 text-ink shadow-soft"
      }
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          {mode === "dark" ? "Dark Mode Preview" : "Light Mode Preview"}
        </span>
        <Badge variant={mode === "dark" ? "accent" : "default"}>
          {mode === "dark" ? ".dark class" : ":root"}
        </Badge>
      </div>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard
            label="Trip Total"
            value={<Money paise={4528050} tone="neutral" />}
            subtitle="4 stops · 6 members"
            icon={<Receipt className="h-4 w-4" />}
          />
          <StatCard
            label="Your Net Balance"
            value={<Money paise={148500} showSign />}
            trend={{ label: "Owed to you", tone: "positive" }}
            icon={<Users className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Money paise={245000} showSign className="text-base" />
          <Money paise={-128075} className="text-base" />
          <Money paise={0} className="text-base" />
          <AvatarStack members={DEMO_MEMBERS} max={4} />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm">Primary</Button>
          <Button size="sm" variant="accent">
            Accent
          </Button>
          <Button size="sm" variant="outline">
            Outline
          </Button>
          <Button size="sm" variant="destructive">
            Destructive
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <ModeChip mode="train" />
          <ModeChip mode="flight" />
          <CategoryChip category="food" />
          <CategoryChip category="stay" />
        </div>

        <SkeletonCard variant="row" />
      </div>
    </div>
  );
}

export default function DesignSystemPage() {
  const [selectedChip, setSelectedChip] = React.useState("equal");
  const [switchChecked, setSwitchChecked] = React.useState(true);
  const [date, setDate] = React.useState<Date | undefined>(new Date());

  return (
    <AppShell
      title="Design System"
      subtitle="TripSplit UI kit in light & dark mode"
      activeNavId="route"
      onAddClick={() => toast.success("Floating + action triggered!")}
      headerRight={
        <Button variant="outline" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Home
          </Link>
        </Button>
      }
    >
      <div className="space-y-8">
        {/* Tokens & Typography */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Color Tokens, Radii &amp; Fonts</h2>
              <p className="text-sm text-muted-foreground">
                Plus Jakarta Sans for UI, JetBrains Mono (tabular-nums) for paise-exact amounts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Global theme:</span>
              <ThemeToggle />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COLOR_TOKENS.map((token) => (
              <div key={token.name} className="rounded-card border border-border bg-surface p-3">
                <div className={`h-10 w-full rounded-sm ${token.swatch}`} />
                <p className="mt-2 text-xs font-bold text-ink">{token.name}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{token.hex}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
            <span className="rounded-card border border-border bg-surface px-3 py-2">
              radius-card: 12px
            </span>
            <span className="rounded-sheet border border-border bg-surface px-3 py-2">
              radius-sheet: 20px
            </span>
            <span className="rounded-pill border border-border bg-surface px-3 py-2">
              radius-pill: 999px
            </span>
          </div>
        </section>

        {/* Side-by-Side Light & Dark Mode Comparison */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-ink">Light &amp; Dark Mode Side-by-Side</h2>
          <div className="grid gap-5 lg:grid-cols-2">
            <ThemeShowcasePanel mode="light" />
            <ThemeShowcasePanel mode="dark" />
          </div>
        </section>

        {/* Chips & Badges */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h2 className="text-lg font-bold text-ink">Chips, Modes &amp; Categories</h2>
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {["equal", "exact", "percent", "shares"].map((splitType) => (
                <Chip
                  key={splitType}
                  interactive
                  active={selectedChip === splitType}
                  onClick={() => setSelectedChip(splitType)}
                >
                  {splitType.toUpperCase()}
                </Chip>
              ))}
              <Chip variant="positive">Settled</Chip>
              <Chip variant="warning">Pending</Chip>
              <Chip variant="negative">Overdue</Chip>
            </div>

            <div className="flex flex-wrap gap-2">
              {TRAVEL_MODES.map((mode) => (
                <ModeChip key={mode} mode={mode} />
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((cat) => (
                <CategoryChip key={cat} category={cat} />
              ))}
            </div>
          </div>
        </section>

        {/* shadcn/ui Primitives */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h2 className="text-lg font-bold text-ink">shadcn/ui Controls (44px+ Touch Targets)</h2>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="demo-amount">Expense Title</Label>
                <Input id="demo-amount" placeholder="Dinner at Thalassa" />
              </div>

              <div className="space-y-2">
                <Label>Paid By</Label>
                <Select defaultValue="aarav">
                  <SelectTrigger>
                    <SelectValue placeholder="Select member" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aarav">Aarav Mehta</SelectItem>
                    <SelectItem value="diya">Diya Nair</SelectItem>
                    <SelectItem value="kabir">Kabir Rao</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-card border border-border bg-surface p-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">Simplify group debts</p>
                  <p className="text-xs text-muted-foreground">
                    Minimize total settlement transfers
                  </p>
                </div>
                <Switch checked={switchChecked} onCheckedChange={setSwitchChecked} />
              </div>
            </div>

            <div className="space-y-4">
              <Tabs defaultValue="overlays">
                <TabsList className="w-full">
                  <TabsTrigger value="overlays" className="flex-1">
                    Overlays
                  </TabsTrigger>
                  <TabsTrigger value="date" className="flex-1">
                    Date &amp; Menu
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="overlays" className="flex flex-wrap gap-2 pt-2">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline">Open Dialog</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Edit Stop Details</DialogTitle>
                        <DialogDescription>
                          Update arrival date or travel mode for Kochi.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <Button onClick={() => toast.success("Saved stop!")}>Save</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <Sheet>
                    <SheetTrigger asChild>
                      <Button variant="outline">Open Sheet</Button>
                    </SheetTrigger>
                    <SheetContent>
                      <SheetHeader>
                        <SheetTitle>Trip Members</SheetTitle>
                        <SheetDescription>Invite friends with your room code.</SheetDescription>
                      </SheetHeader>
                      <div className="mt-4 space-y-3">
                        {DEMO_MEMBERS.slice(0, 3).map((m) => (
                          <div key={m.id} className="flex items-center gap-3">
                            <Avatar>
                              <AvatarFallback>{m.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-semibold">{m.name}</span>
                          </div>
                        ))}
                      </div>
                    </SheetContent>
                  </Sheet>

                  <Drawer>
                    <DrawerTrigger asChild>
                      <Button variant="accent">
                        <Plus className="h-4 w-4" />
                        Mobile Drawer
                      </Button>
                    </DrawerTrigger>
                    <DrawerContent>
                      <DrawerHeader>
                        <DrawerTitle>Quick Expense</DrawerTitle>
                        <DrawerDescription>Swipe down or tap close to dismiss.</DrawerDescription>
                      </DrawerHeader>
                      <DrawerFooter>
                        <Button onClick={() => toast.success("Expense logged!")}>Log ₹450</Button>
                        <DrawerClose asChild>
                          <Button variant="outline">Close</Button>
                        </DrawerClose>
                      </DrawerFooter>
                    </DrawerContent>
                  </Drawer>
                </TabsContent>

                <TabsContent value="date" className="flex flex-wrap gap-2 pt-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline">
                        <CalendarIcon className="h-4 w-4" />
                        {date ? format(date, "PPP") : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                    </PopoverContent>
                  </Popover>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary">Actions Menu</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuLabel>Trip Options</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => toast.info("Copied invite code")}>
                        Copy invite code
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toast.success("Exported summary")}>
                        Export settlement
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    variant="outline"
                    onClick={() => toast("Sonner toast ready!", { description: "paise-exact" })}
                  >
                    Trigger Toast
                  </Button>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </section>

        {/* States: Skeleton, Empty, Error */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-ink">Loading Skeleton, Empty &amp; Error States</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3">
              <SkeletonCard variant="stat" />
              <SkeletonCard variant="card" />
            </div>
            <EmptyState
              icon={<MapPin className="h-6 w-6" />}
              title="No stops added yet"
              description="Add your first destination to map the trip and unlock per-leg expense tagging."
              action={
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Add first stop
                </Button>
              }
            />
            <ErrorState
              title="Could not sync trip"
              message="Realtime connection dropped. Your local edits are safe — retry to reconnect."
              onRetry={() => toast.info("Retrying sync...")}
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
