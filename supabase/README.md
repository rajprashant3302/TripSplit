# Supabase Setup & Running Migrations

## 1. Enable Anonymous Auth (optional if using email/password signup)

1. Open your Supabase project dashboard -> **Authentication** -> **Providers**.
2. Enable **Email** (for full signup/login) and **Anonymous Sign-Ins** (for zero-friction guest rooms).

## 2. Run `001_init.sql` in the Supabase SQL Editor

1. Open **SQL Editor** -> **New query** in your Supabase dashboard.
2. Copy the entire contents of `supabase/migrations/001_init.sql` and paste it into the editor.
3. Click **Run** (or press `Cmd/Ctrl + Enter`).
4. Verify in **Table Editor** that `users`, `trips`, `members`, `stops`, `expenses`, `expense_shares`, `settlements`, and `activity_log` exist.
5. Verify in **Database** -> **Publications** (`supabase_realtime`) that `stops`, `expenses`, `expense_shares`, `members`, `trips`, and `activity_log` are enabled.

## 3. Configure Environment Variables

Copy `.env.example` to `.env.local` (or `.env`) and fill in:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `NEXT_PUBLIC_APP_URL`
