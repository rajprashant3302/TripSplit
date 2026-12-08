# Realtime & Concurrency Manual Test Checklist

Use two separate browser windows (e.g., Chrome normal + Chrome Incognito) joined to the same trip to verify Realtime sync, Presence, Resilience, and Optimistic Locking (`version`).

## 1. Live Presence & Online Dots

1. Open `/trip/[id]` in **Window A (Aman)** and **Window B (Riya)**.
2. On **Overview**, verify `AvatarStack` displays a green online dot for both Aman and Riya.
3. In **Window B**, open an expense edit sheet or stop edit sheet.
4. In **Window A**, verify the live presence pill **`Riya is editing <title>`** appears above the workspace tabs.
5. Close the edit sheet in Window B and verify the pill disappears in Window A.

## 2. Concurrent Expense Edit Conflict (`ConflictToast` + Diff)

1. Open the **Expenses** tab in both **Window A** and **Window B** on the same expense (e.g., `Dinner`, `₹2,400`).
2. Open the **Edit expense** sheet in both windows at the same time (both hold `version = 1`).
3. In **Window A**, change the amount to `₹2,600` and click **Save changes**.
4. In **Window B** (before refreshing), change the title to `Dinner + Dessert` and amount to `₹2,950`, then click **Save changes**.
5. **Expected**:
   - Window B receives `409 Conflict` from `/api/expenses` (`VERSION_CONFLICT`).
   - Window B displays the **ConflictToast** (`"Conflict detected — loaded latest changes"`) with a **`Review changes`** button and automatically reloads `₹2,600`.
   - Clicking **`Review changes`** opens the side-by-side **Your changes** vs **Their latest** diff modal.

## 3. Concurrent Stop Reordering & Editing

1. Open the **Route** tab in both windows.
2. Open **Edit stop** on `Pushkar` in both windows:
   - Save new notes in Window A (`version 1 -> 2`).
   - Save different notes in Window B (`version 1`) -> verify `ConflictError` fires, **ConflictToast** appears with **`Review changes`**, and the side-by-side diff renders Window B's notes vs Window A's latest notes.
3. Drag-and-drop reorder two different stops concurrently in Window A and Window B:
   - Both succeed independently because `useReorderStopMutation` updates only the moved stop's `position` and `version`.
4. Drag the **same** stop concurrently before Realtime sync arrives -> the second client receives `ConflictError` and reloads the canonical order.

## 4. Realtime Activity Feed

1. Add a stop `Ajmer` in Window A -> verify **Overview → Live Activity** in Window B immediately shows `Aman added stop Ajmer`.
2. Add an expense `Dinner ₹2,400` in Window B -> verify Window A immediately updates balances and shows `Riya added Dinner ₹2,400`.

## 5. Disconnect & Polling Resilience

1. In Chrome DevTools (**Network** tab), switch Window A to **Offline** for 12+ seconds.
2. Verify the **`Reconnecting...`** pill appears in the top header and background polling (`30s`) activates.
3. Restore **Online** (or focus the window) -> verify queries refetch immediately and the `Reconnecting...` pill clears once Realtime reconnects (`SUBSCRIBED`).
