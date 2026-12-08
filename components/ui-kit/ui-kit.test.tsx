import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  AnimatedMoney,
  AppShell,
  AvatarStack,
  Chip,
  EmptyState,
  ErrorState,
  SkeletonCard,
  StatCard,
  ThemeToggle,
  TripSplitLogo,
} from "./index";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    setTheme: vi.fn(),
  }),
}));

describe("ui-kit component suite", () => {
  it("renders AnimatedMoney and Money equivalents with spoken-word aria-labels", () => {
    render(<AnimatedMoney paise={245000} tone="positive" showSign />);
    const el = screen.getByLabelText(/two thousand four hundred fifty/i);
    expect(el).toHaveTextContent("+₹2,450");
  });

  it("renders AvatarStack with overflow count & initials", () => {
    render(
      <AvatarStack
        members={[
          { id: "1", name: "Aman Verma", isOnline: true },
          { id: "2", name: "Riya" },
          { id: "3", name: "Neha" },
          { id: "4", name: "Karan" },
          { id: "5", name: "Vikram" },
        ]}
        max={3}
        size="sm"
      />
    );
    expect(screen.getByText("AV")).toBeInTheDocument();
    expect(screen.getByLabelText("Aman Verma is online")).toBeInTheDocument();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("renders Chip, StatCard, EmptyState, ErrorState, SkeletonCard, Logo, and ThemeToggle", () => {
    const onRetry = vi.fn();
    render(
      <div>
        <TripSplitLogo />
        <Chip variant="positive" onClick={() => {}}>
          Settled
        </Chip>
        <StatCard
          label="Total Spend"
          value="₹12,400"
          subtitle="Day 1-6"
          trend={{ label: "On track", tone: "positive" }}
        />
        <EmptyState title="No items" description="Add one now" />
        <ErrorState title="Sync issue" message="Retry shortly" onRetry={onRetry} />
        <SkeletonCard variant="stat" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="card" />
        <ThemeToggle />
      </div>
    );

    expect(screen.getByText("Settled")).toBeInTheDocument();
    expect(screen.getByText("Total Spend")).toBeInTheDocument();
    expect(screen.getByText("No items")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Toggle color theme/i })).toBeInTheDocument();
  });

  it("renders AppShell semantic landmarks and navigation", () => {
    const onAdd = vi.fn();
    render(
      <AppShell title="Rajasthan" subtitle="Delhi -> Jaipur" onAddClick={onAdd} activeNavId="route">
        <div>Workspace content</div>
      </AppShell>
    );
    expect(screen.getByRole("heading", { level: 1, name: "Rajasthan" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    fireEvent.click(screen.getAllByRole("button", { name: "Add expense" })[0]!);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
