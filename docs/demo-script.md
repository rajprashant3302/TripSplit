# TripSplit — 2-Minute Evaluator Demo Script

Use this script to walk through every core capability cleanly in ~2 minutes.

---

### 0:00 – 0:20 · One-Click Private Sandbox (`/`)

1. Open the home page and click **Try the live demo** (routes to `/demo`).
2. Highlight:
   - You automatically become **Aman (Admin)** in an **isolated private copy** — parallel evaluators never collide.
   - Two trips load in under 2 seconds: **Rajasthan Trip (Day 1–6)** and **Cycle Test**.
   - Point out the floating **Demo guide** checklist tracking all 5 steps automatically.

### 0:20 – 0:55 · Route Map, Fractional Reorder & Mode Change (`/trip/[id]/route`)

1. Click **Open Rajasthan Trip → Route & Map**.
2. Point out the 8-stop chain across all 6 transport modes on desktop/mobile Leaflet OpenStreetMap: `Delhi —(train)→ Jaipur —(car)→ Ajmer —(car)→ Pushkar —(bus)→ Udaipur —(bike)→ Kumbhalgarh —(walk)→ Ranakpur —(flight arc)→ Delhi (Return)`.
3. Drag **Ajmer** or click its **Move Earlier/Later** button → **Demo guide step 2 (`Reorder a stop`)** checks off automatically.
4. Tap a leg mode badge (e.g. change `Pushkar → Udaipur` from `bus` to `train` or `car`) → **Demo guide step 3 (`Change a travel mode`)** checks off.

### 0:55 – 1:25 · Date-Aware Expenses, Paisa Rounding & Balances (`/trip/[id]/expenses`, `/balances`)

1. Open **Expenses**: show **Jaipur hotel (₹9,000)** in **Fixed / Planned Costs**, **Ajmer lunch (₹1,000)** split 3 ways cleanly in exact paise (`₹333.33 + ₹333.33 + ₹333.34`), exact splits (`Jaipur–Pushkar cab`, `Rajasthani handicrafts`), late-joiner **Neha (Joined Day 4)** on **Scooter / Lake Pichola boat**, early-leaver **Karan (Left Day 5)** auto-excluded from Day 6 water/tips, and **Admin override (`forced`)** on the Day 6 keepsake box — covering all 6 expense categories.
2. Tap `+` (`Add expense`), pick a Day 2 date to show Neha grayed with `Joined Day 4`, switch back to today, save a quick expense (e.g. `Chai 120`) → **Demo guide step 1 (`Add an expense`)** checks off.
3. Click **2nd tab** in the Demo guide (or scan the Invite QR on a phone) → live Presence detects the second connection and checks off **Demo guide step 4 (`Open on a second device`)**.
4. Open **Balances**, tap any member to inspect `"Why this balance?"` (`Paid − Consumed = Net`).

### 1:25 – 2:00 · Close Trip, UPI QR, Trip Wrapped & Cycle Cancellation

1. On **Overview** (or **Balances**), click **Close trip**, review the pre-close checklist, and confirm → **Demo guide step 5 (`Close the trip`)** checks off (`5/5`).
2. Inspect **Settle & UPI** (3 simplified transfers, `Pay via UPI`, QR modal, `"Mark as paid"` confetti), **Report** (charts + CSV/PDF export), and **Wrapped** (swipeable summary + WhatsApp text copy).
3. Switch back to **Demo hub (`/demo`) → Inspect Cycle Test**: show `Aman → Bhavna → Charan → Aman` (₹1,000 cycle) simplified by `/lib/engine` down to **0 transfers**, then click **Reset demo** to restore a fresh slate.
