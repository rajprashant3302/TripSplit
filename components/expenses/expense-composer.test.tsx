import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpenseComposer } from "./expense-composer";
import type { MemberRow, TripRow } from "@/types";

const mockCreateMutateAsync = vi.fn();
const mockUpdateMutateAsync = vi.fn();

vi.mock("@/hooks", () => ({
  useIsDesktop: () => true,
}));

vi.mock("@/components/trips/trip-shell", () => ({
  useTripWorkspace: () => ({
    setEditingPresence: vi.fn(),
    showConflictToast: vi.fn(),
    activeEditors: [],
  }),
}));

vi.mock("@/lib/queries/expenses", () => ({
  ExpenseConflictError: class extends Error {},
  useCreateExpenseMutation: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useUpdateExpenseMutation: () => ({
    mutateAsync: mockUpdateMutateAsync,
    isPending: false,
  }),
}));

const TRIP: TripRow = {
  id: "trip-raj",
  name: "Rajasthan Roadtrip",
  origin: "Delhi",
  destination: "Pushkar",
  start_date: "2026-01-01",
  end_date: "2026-01-06",
  timezone: "Asia/Kolkata",
  currency: "INR",
  join_code: "RAJ402",
  status: "open",
  demo_key: null,
  created_by: "u1",
  created_at: "2026-01-01T00:00:00Z",
  closed_at: null,
};

const MEMBERS: MemberRow[] = [
  {
    id: "m1",
    trip_id: "trip-raj",
    user_id: "u1",
    name: "Aman",
    color: "#4F46E5",
    upi_id: null,
    role: "admin",
    joined_at: "2026-01-01T00:00:00Z",
    left_at: null,
  },
  {
    id: "m2",
    trip_id: "trip-raj",
    user_id: "u2",
    name: "Riya",
    color: "#FF6B4A",
    upi_id: null,
    role: "member",
    joined_at: "2026-01-01T00:00:00Z",
    left_at: null,
  },
  {
    id: "m3",
    trip_id: "trip-raj",
    user_id: "u3",
    name: "Neha",
    color: "#10B981",
    upi_id: null,
    role: "member",
    // Joined far in future relative to test default expense date so ineligible at Day 1
    joined_at: "2099-01-05T00:00:00Z",
    left_at: null,
  },
];

describe("ExpenseComposer component tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateMutateAsync.mockResolvedValue({ id: "new-exp" });
  });

  it("greys out & locks ineligible mid-trip joiners for non-admins", () => {
    render(
      <ExpenseComposer
        open={true}
        onOpenChange={vi.fn()}
        trip={TRIP}
        members={MEMBERS}
        currentMember={MEMBERS[1]!}
        currentUserId="u2"
        isAdmin={false}
      />
    );

    const nehaBtn = screen.getByText(/Joined Day/i).closest("button");
    expect(nehaBtn).toBeDisabled();
    expect(nehaBtn?.className).toContain("opacity-45");
  });

  it("updates Exact split Remaining counter and keeps Save disabled until Remaining == ₹0", async () => {
    render(
      <ExpenseComposer
        open={true}
        onOpenChange={vi.fn()}
        trip={TRIP}
        members={MEMBERS}
        currentMember={MEMBERS[0]!}
        currentUserId="u1"
        isAdmin={true}
      />
    );

    const amountInput = screen.getByLabelText("Expense amount in rupees");
    fireEvent.change(amountInput, { target: { value: "1000" } });

    const exactTab = screen.getByRole("tab", { name: "Exact" });
    fireEvent.mouseDown(exactTab);
    fireEvent.click(exactTab);

    const saveBtn = screen.getByRole("button", { name: "Save expense" });
    expect(saveBtn).toBeDisabled();
    expect(screen.getByText("Assign ₹1,000 more to save")).toBeInTheDocument();

    const amanInput = screen.getByLabelText("Exact share for Aman");
    const riyaInput = screen.getByLabelText("Exact share for Riya");

    fireEvent.change(amanInput, { target: { value: "600" } });
    fireEvent.change(riyaInput, { target: { value: "300" } });
    expect(saveBtn).toBeDisabled();
    expect(screen.getByText("Assign ₹100 more to save")).toBeInTheDocument();

    fireEvent.change(riyaInput, { target: { value: "400" } });
    expect(screen.getByText("Exact split balanced · ₹1,000")).toBeInTheDocument();
    expect(saveBtn).toBeEnabled();
  });

  it("REGRESSION: rapid double-click on Save triggers only one submission", async () => {
    let resolvePending!: () => void;
    mockCreateMutateAsync.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePending = () => resolve({ id: "e-once" });
        })
    );

    render(
      <ExpenseComposer
        open={true}
        onOpenChange={vi.fn()}
        trip={TRIP}
        members={MEMBERS}
        currentMember={MEMBERS[0]!}
        currentUserId="u1"
        isAdmin={true}
      />
    );

    fireEvent.change(screen.getByLabelText("Expense amount in rupees"), {
      target: { value: "500" },
    });

    const saveBtn = screen.getByRole("button", { name: "Save expense" });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);

    expect(mockCreateMutateAsync).toHaveBeenCalledTimes(1);
    resolvePending();
    await waitFor(() => expect(mockCreateMutateAsync).toHaveBeenCalledTimes(1));
  });

  it("supports mobile keypad entry and NLP quick-add parsing inside composer", () => {
    const prevAi = process.env.NEXT_PUBLIC_ENABLE_AI;
    process.env.NEXT_PUBLIC_ENABLE_AI = "true";
    try {
      render(
        <ExpenseComposer
          open={true}
          onOpenChange={vi.fn()}
          trip={TRIP}
          members={MEMBERS}
          currentMember={MEMBERS[0]!}
          currentUserId="u1"
          isAdmin={true}
        />
      );

      fireEvent.click(screen.getByLabelText("Digit 5"));
      fireEvent.click(screen.getByLabelText("Digit 0"));
      fireEvent.click(screen.getByLabelText("Digit ."));
      fireEvent.click(screen.getByLabelText("Digit 5"));
      fireEvent.click(screen.getByLabelText("Backspace"));

      const nlpInput = screen.getByLabelText(/Quick-add sentence/i);
      fireEvent.change(nlpInput, { target: { value: "Dinner 1200 paid by Riya split with all" } });
      fireEvent.click(screen.getByRole("button", { name: /Fill form/i }));
      expect(screen.getByLabelText("Expense amount in rupees")).toHaveValue("1200");
    } finally {
      process.env.NEXT_PUBLIC_ENABLE_AI = prevAi;
    }
  });
});
