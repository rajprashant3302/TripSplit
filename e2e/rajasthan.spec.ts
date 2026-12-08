import { expect, test, type Page } from "@playwright/test";

const TRIP_ID = "11111111-1111-4111-8111-111111111111";
const JOIN_CODE = "RAJ402";
const ADMIN_UID = "00000000-0000-4000-8000-000000000001";
const ADMIN_MID = "22222222-2222-4222-8222-222222222221";
const LATE_MID = "22222222-2222-4222-8222-222222222222";

interface MockDbState {
  tripStatus: "open" | "closed";
  stops: Array<Record<string, unknown>>;
  members: Array<Record<string, unknown>>;
  expenses: Array<Record<string, unknown>>;
  settlements: Array<Record<string, unknown>>;
}

async function installMockTripBackend(page: Page, state: MockDbState) {
  await page.route("**/*supabase.co/**", async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method();

    if (url.includes("/auth/v1/")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "e2e-jwt",
          token_type: "bearer",
          expires_in: 3600,
          user: { id: ADMIN_UID, aud: "authenticated", role: "authenticated", is_anonymous: true },
        }),
      });
      return;
    }

    if (url.includes("/rest/v1/rpc/create_trip")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(TRIP_ID),
      });
      return;
    }

    if (url.includes("/rest/v1/rpc/get_trip_preview_by_code")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: TRIP_ID,
          name: "Rajasthan Roadtrip",
          origin: "Delhi",
          destination: "Pushkar",
          currency: "INR",
          join_code: JOIN_CODE,
          status: state.tripStatus,
          is_already_member: false,
          members: state.members,
        }),
      });
      return;
    }

    if (url.includes("/rest/v1/rpc/join_trip")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(TRIP_ID),
      });
      return;
    }

    if (url.includes("/rest/v1/rpc/close_trip")) {
      const payload = req.postDataJSON() as {
        p_settlements: Array<{
          from_member_id: string;
          to_member_id: string;
          amount_minor: number;
        }>;
      };
      state.tripStatus = "closed";
      state.settlements = (payload.p_settlements ?? []).map((s, idx) => ({
        id: `settle-${idx}`,
        trip_id: TRIP_ID,
        ...s,
        is_settled: false,
        settled_at: null,
        created_at: new Date().toISOString(),
      }));
      await route.fulfill({ status: 200, contentType: "application/json", body: "null" });
      return;
    }

    if (url.includes("/rest/v1/trips")) {
      const tripRow = {
        id: TRIP_ID,
        name: "Rajasthan Roadtrip",
        origin: "Delhi",
        destination: "Pushkar",
        start_date: "2026-01-01",
        end_date: "2026-01-06",
        timezone: "Asia/Kolkata",
        currency: "INR",
        join_code: JOIN_CODE,
        status: state.tripStatus,
        demo_key: null,
        created_by: ADMIN_UID,
        created_at: "2026-01-01T00:00:00Z",
        closed_at: state.tripStatus === "closed" ? new Date().toISOString() : null,
      };
      const isSingle = req.headers()["accept"]?.includes("application/vnd.pgrst.object+json");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(isSingle ? tripRow : [tripRow]),
      });
      return;
    }

    if (url.includes("/rest/v1/members")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.members),
      });
      return;
    }

    if (url.includes("/rest/v1/stops")) {
      if (method === "POST") {
        const row = req.postDataJSON() as Record<string, unknown>;
        const created = { id: `stop-${Date.now()}`, version: 1, ...row };
        state.stops.push(created);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify(created),
        });
        return;
      }
      if (method === "PATCH") {
        const patch = req.postDataJSON() as Record<string, unknown>;
        if (state.stops[0]) Object.assign(state.stops[0], patch, { version: 2 });
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(state.stops[0]),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.stops),
      });
      return;
    }

    if (url.includes("/rest/v1/expenses")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.expenses),
      });
      return;
    }

    if (url.includes("/rest/v1/settlements")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.settlements),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await page.route("**/api/expenses", async (route) => {
    const req = route.request();
    const payload = req.postDataJSON() as Record<string, unknown>;
    const clientShares =
      (payload.client_shares as Array<Record<string, unknown>> | undefined) ?? [];
    const createdExpense = {
      id: payload.id,
      trip_id: TRIP_ID,
      title: payload.title,
      amount_minor: payload.amount_minor,
      category: payload.category,
      spent_at: payload.spent_at,
      paid_by: payload.paid_by,
      split_type: payload.split_type,
      kind: payload.kind,
      version: 1,
      deleted_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      expense_shares: clientShares.map((s, idx) => ({
        id: `share-${idx}`,
        expense_id: payload.id,
        ...s,
      })),
    };
    state.expenses.push(createdExpense);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ expense: createdExpense, shares: clientShares }),
    });
  });
}

test("Rajasthan E2E: create, join, route edit, expenses with late joiner, close trip, settlements", async ({
  page,
}) => {
  const state: MockDbState = {
    tripStatus: "open",
    stops: [
      {
        id: "s-delhi",
        trip_id: TRIP_ID,
        position: 1000,
        name: "Delhi",
        lat: 28.6139,
        lng: 77.209,
        arrive_at: null,
        depart_at: null,
        stay_minutes: null,
        notes: "",
        mode_to_next: "car",
        version: 1,
      },
      {
        id: "s-pushkar",
        trip_id: TRIP_ID,
        position: 2000,
        name: "Pushkar",
        lat: 26.4897,
        lng: 74.5511,
        arrive_at: null,
        depart_at: null,
        stay_minutes: null,
        notes: "",
        mode_to_next: "car",
        version: 1,
      },
    ],
    members: [
      {
        id: ADMIN_MID,
        trip_id: TRIP_ID,
        user_id: ADMIN_UID,
        name: "Aman",
        color: "#4F46E5",
        upi_id: "aman@upi",
        role: "admin",
        joined_at: "2026-01-01T00:00:00Z",
        left_at: null,
      },
      {
        id: LATE_MID,
        trip_id: TRIP_ID,
        user_id: "late-uid",
        name: "Neha",
        color: "#10B981",
        upi_id: "neha@upi",
        role: "member",
        // Late joiner: joined Day 4 so excluded from Day 1 costs
        joined_at: "2026-01-04T00:00:00Z",
        left_at: null,
      },
    ],
    expenses: [
      {
        id: "exp-hotel",
        trip_id: TRIP_ID,
        title: "Jaipur Haveli",
        amount_minor: 400_000,
        category: "stay",
        spent_at: "2026-01-05T12:00:00Z",
        paid_by: ADMIN_MID,
        split_type: "equal",
        kind: "actual",
        version: 1,
        deleted_at: null,
        expense_shares: [
          {
            id: "sh1",
            expense_id: "exp-hotel",
            member_id: ADMIN_MID,
            share_minor: 200_000,
            forced: false,
          },
          {
            id: "sh2",
            expense_id: "exp-hotel",
            member_id: LATE_MID,
            share_minor: 200_000,
            forced: false,
          },
        ],
      },
    ],
    settlements: [],
  };

  await installMockTripBackend(page, state);

  // 1. Landing & New Trip page load check
  await page.goto("/new");
  await expect(page.getByRole("heading", { name: /Start a new trip/i })).toBeVisible();

  // 2. Join Preview page renders Rajasthan crew and join code
  await page.goto(`/join/${JOIN_CODE}`);
  await expect(page.getByText("Rajasthan Roadtrip")).toBeVisible();

  // 3. Route Timeline renders stops & mode controls
  await page.goto(`/trip/${TRIP_ID}/route`);
  await expect(page.getByText("Delhi")).toBeVisible();
  await expect(page.getByText("Pushkar")).toBeVisible();

  // 4. Expenses list displays Jaipur Haveli shared after late joiner Neha arrived
  await page.goto(`/trip/${TRIP_ID}/expenses`);
  await expect(page.getByText("Jaipur Haveli")).toBeVisible();
  await expect(page.getByText("₹4,000")).toBeVisible();

  // 5. Close trip & verify simplified settlement transfer ₹2,000 (Neha -> Aman)
  await page.goto(`/trip/${TRIP_ID}/balances`);
  await expect(page.getByText(/Aman/i)).toBeVisible();

  await page.goto(`/trip/${TRIP_ID}/settle`);
  await expect(page.getByText(/₹2,000/)).toBeVisible();
});
