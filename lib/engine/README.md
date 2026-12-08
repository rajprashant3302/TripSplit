# TripSplit Settlement & Expense Engine (`/lib/engine`)

Pure, deterministic TypeScript with **zero** dependencies on React, Next.js, or Supabase.

## Core Rules in Plain English

1. **Integer paise only — never floats**
   All money is stored and computed in integer minor units (1 rupee = 100 paise). This avoids floating-point drift (`0.1 + 0.2 !== 0.3`).

2. **Member eligibility on expenses**
   - A member is eligible for an **actual** expense if they joined **on or before the expense's calendar day** (in the trip's timezone) and have **not left yet** (`leftAt` is null/unset or `spentAt < leftAt`).
   - If a non-admin tries to include an ineligible member in an actual expense, the engine rejects it with an error.
   - An **admin** may force-include an ineligible member; that member's share is tagged `forced: true` for transparency.
   - **Planned** expenses are budget estimates and always use the explicit participant list without enforcing join/leave dates.

3. **Fair equal splits & rotating remainder**
   - When an amount doesn't divide evenly (for example, ₹100 = 10,000 paise split 3 ways = 3,333 paise each with 1 paisa left over), everyone gets the base floor amount and the leftover paise are handed out 1 paisa at a time.
   - Instead of always charging the first person alphabetically, the starting position rotates deterministically using a hash of the expense ID (`seed`). Every single split is guaranteed to sum to the exact total.

4. **Exact splits**
   - Exact shares are accepted only when every share is a non-negative integer and the shares add up to the exact expense total.

5. **Balances & consumption**
   - Every actual expense credits the payer with `paid += amountMinor` and adds each participant's share to their `owed` (consumption).
   - If the payer is part of the split, their own share counts as personal consumption (`owed`), never as a debt owed to themselves.
   - A member's net balance is `net = paid - owed`: positive means the group owes them money; negative means they owe the group. The sum of all members' `net` balances is always `0`.
   - Planned expenses do not alter `paid`, `owed`, or `net` balances.

6. **Debt simplification**
   - **Greedy (`simplifyDebts`)**: Repeatedly matches the largest creditor with the largest debtor using max-heaps (breaking ties alphabetically by member ID), guaranteeing at most `n - 1` transfers.
   - **Optimal (`simplifyDebtsOptimal`)**: For up to 12 non-zero balances, uses bitmask dynamic programming to find the maximum number of independent zero-sum subgroups, strictly minimizing total transfers. Above 12 non-zero balances, it safely falls back to the greedy solver.
