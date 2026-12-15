# Festival Budget

A group expense tracker for festival trips. Plan a trip, invite friends with a code, log expenses with custom per-person splits, and see who owes whom — synced live across every member's phone.

Built with React Native and Expo on a Postgres backend. Currently distributed through TestFlight.

---

## Why

Splitwise is built for roommates and recurring bills. Budgeting apps are built for one person. Neither fits a festival weekend: a group of people, spending fast, across three days, where nobody wants to do data entry and everybody wants to know what they owe before they drive home.

Festival Budget is opinionated toward that: fast entry in the moment, correct math, and a settle-up flow that closes the loop.

---

## Features

- **Email/password auth** with per-user data isolation enforced at the database layer
- **Trips** with dates, a total budget, and a live spend progress bar
- **Invite codes** — 6 characters, shared through the native iOS share sheet
- **Custom expense splits** — pick who paid, assign exact amounts per person, with a "split equally" shortcut and live validation that the parts sum to the whole
- **Guest members** — add someone by name who hasn't installed the app; they participate in splits and balances like anyone else
- **Debt simplification** — all expenses collapse into the minimal set of person-to-person transactions
- **Settle up** — mark a debt paid; it moves to a struck-through history and can be undone
- **Real-time sync** — any member's change appears on every other device in roughly half a second
- **Categories** with custom names and icons, seeded with sensible defaults per trip

---

## Tech Stack

| Layer | Technology |
|---|---|
| Client | React Native, Expo SDK 54, TypeScript |
| Routing | Expo Router (file-based) |
| State | React Context |
| Backend | Supabase — Postgres, Auth, Realtime |
| Authorization | Row-Level Security + `SECURITY DEFINER` RPCs |
| Build / Deploy | EAS Build, TestFlight |

---

## Architecture

Three tiers with strict boundaries. Screens never touch the network; they call typed context APIs. The context layer owns all state, translates between database `snake_case` and app `camelCase`, and manages real-time subscriptions. The database owns persistence *and* authorization.

```
┌──────────────────────────────────────────────┐
│  Screens (app/*.tsx)                         │
│  Render from context state, capture input    │
└──────────────────────┬───────────────────────┘
                       │  typed APIs
┌──────────────────────┴───────────────────────┐
│  Context (AuthContext, TripContext)          │
│  In-memory state, shape mapping,             │
│  realtime subscriptions                      │
└──────────────────────┬───────────────────────┘
                       │  RPC over HTTPS + JWT
┌──────────────────────┴───────────────────────┐
│  Supabase / Postgres                         │
│  Storage, auth checks, change broadcast      │
└──────────────────────────────────────────────┘
```

This separation paid for itself mid-project: migrating the entire storage layer from local `AsyncStorage` to cloud Postgres touched exactly two files. No screen changed.

### Data model

```
auth.users ──1:1── profiles
     │
     └──< trip_members >── trips
                │             │
                │             ├──< categories
                │             │
                │             └──< expenses
                │                    │
                └────────────────────┴──< expense_splits
```

`trip_members` is the hinge. A member row may be backed by a real user account or may carry only a `guest_name`. Expenses and splits reference **members**, not users — which is what lets guests participate in the same math as everyone else without any special-case code downstream.

---

## Engineering notes

The parts of this project I'd actually want to talk about in an interview.

### Authorization lives in the database

Every table has RLS enabled, and all writes route through `SECURITY DEFINER` Postgres functions that verify `auth.uid()` and trip membership before touching a row. A malicious client sending arbitrary queries gets nothing — the database refuses, not the app.

This pattern started as a workaround. Mid-development, Supabase migrated JWT signing from HS256 to ES256, and an edge case caused `auth.uid()` to return null inside RLS policy evaluation despite a valid session. Every insert failed. Moving writes into security-definer functions sidestepped it, because `auth.uid()` resolves correctly in function scope.

It turned out to be the better architecture anyway: multi-table operations became atomic (`create_trip` creates the trip, adds the owner as a member, and seeds default categories in one transaction), business logic sits on the server, and the client makes one round trip instead of three.

### Debt simplification

Balances aren't stored — they're derived on every render from expenses and splits.

```
Phase 1  net balance per member = (what they paid) − (sum of their splits)
Phase 2  sort creditors and debtors by magnitude, then greedily match
         the largest debtor against the largest creditor until flat
```

`O(E·S + U log U)` — linear in expenses and their splits, plus the sort. For a trip's worth of data it runs in microseconds, so there's no cache to invalidate and no stale state to reconcile.

Settlements are the neat part. Rather than a separate table with its own lifecycle, a settlement is just an expense flagged `is_settlement`, paid by the debtor, split entirely to the creditor. It nets out through the same algorithm with zero special-case code, it's fully auditable with a timestamp, and "undo" is an ordinary delete.

### Real-time sync

Supabase Realtime sits on Postgres `LISTEN/NOTIFY`. Five tables are published; the client subscribes over a WebSocket and refetches on change. RLS applies to the event stream too, so a user is never notified about a trip they aren't in.

Refetching everything on every event is deliberately the dumb option. It's provably correct and has no reconciliation surface. The optimization — splicing rows from the event payload into local state — is a known next step, deferred until there's a measured reason for it.

### A schema migration done live

Adding guest members meant the unit of attribution could no longer be a `user_id`. Expenses and splits had to point at a trip membership instead, which touched two foreign keys, several constraints, and every row of existing data.

Two paths: bolt on nullable `guest_id` columns alongside the existing ones and branch on both everywhere, or migrate properly. I took the migration — one transaction that added the new columns, backfilled them by joining old rows to their membership, constrained them `NOT NULL`, rewired the foreign keys, and dropped the old columns. Then every affected RPC and the client types in lockstep.

The alternative would have left a nullable-column branch in every query and every render for the life of the project.

---

## Running locally

**Prerequisites:** Node 18+, an Expo account, a Supabase project, Xcode (for iOS).

```bash
git clone https://github.com/<your-username>/FestivalBudget.git
cd FestivalBudget
npm install
```

Create a `.env` in the project root:

```
EXPO_PUBLIC_SUPABASE_URL=your-project-url
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Apply the database schema from `supabase/` (tables, RPCs, RLS policies, and the realtime publication), then:

```bash
npx expo start
```

The publishable key is safe in the client — it carries no privileges of its own, and every permission is enforced server-side by RLS and the RPC auth checks.

### Builds

```bash
eas build --profile development --platform ios   # dev client, hot reload
eas build --profile production --platform ios    # TestFlight
eas submit --platform ios
```

---

## Roadmap

- **Itemized bills** — enter line items, let each person claim what they ordered, split tax and tip proportionally to each person's subtotal *(schema and RPCs in place; UI in progress)*
- Receipt photo capture with OCR, via a Supabase Edge Function
- Push notifications when a member logs an expense or settles up
- Export a trip summary as PDF or CSV
- Spending pace alerts — "40% of budget on day 2 of 4"
- Multi-currency with FX conversion
- Surgical realtime state updates in place of full refetch

---

## Project layout

```
app/                      Screens (Expo Router)
  _layout.tsx             Providers, auth gate, stack
  auth.tsx                Login / signup
  (tabs)/                 Home, trips, profile, settings
  trip/[id].tsx           Trip detail — the main work surface
context/
  AuthContext.tsx         Session and auth operations
  TripContext.tsx         Trips, expenses, splits, members, realtime
constants/theme.ts        Design tokens
lib/supabase.ts           Supabase client
supabase/                 Schema, RPCs, RLS policies
```

---

Built by Sarokar Shrestha.
