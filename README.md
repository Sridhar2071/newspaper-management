# Newspaper Management App

> **Portfolio & Academic Project Notice**  
> This repository is a software engineering portfolio project demonstrating full-stack mobile and web architecture with React Native (Expo SDK 58), TypeScript, and PostgreSQL/Supabase. It is **not** operated as a hosted commercial SaaS or production service with an SLA, and any public demo environment should be populated exclusively with synthetic sample data.

---

## Overview & Problem Statement

Local newspaper distribution agencies frequently track subscribers, delivery routes, and monthly cash/UPI collections in paper registers or spreadsheets. That creates common operational errors:

- Inconsistent billing cycles when subscribers join mid-month (instead of true monthly anniversaries).
- Historical collection totals changing when subscription prices are updated.
- Stale assignments when delivery personnel become inactive.
- No lightweight way for prospective or existing subscribers to request service or verify paid vs. pending months.

**Newspaper Management** solves these workflows with a unified **Admin Console** (mobile + Expo Web SPA) and a scoped **Customer Portal**, backed by PostgreSQL Row Level Security (RLS), transactional RPC functions, and database triggers.

---

## Technology Stack

- **Frontend**: React 19.3, React Native 0.88.1, Expo SDK 58 (`~58.1.0`), TypeScript (`~6.0.3`), Expo Web (`react-native-web`, `react-dom`)
- **Backend & Database**: Supabase (PostgreSQL, Supabase Auth with PKCE flow, Row Level Security, PL/pgSQL RPCs, `pgcrypto` extensions)
- **Web Export / Hosting Target**: Static SPA export (`npx expo export -p web`, configured for Netlify via `netlify.toml`)
- **Testing & Quality**: Jest + `@testing-library/react-native`, Node built-in test runner (`node --test`), ESLint (`eslint-config-expo`), Maestro mobile E2E workflows, isolated local Docker Supabase test harness

---

## Architecture

```text
newspaper/
├── src/
│   ├── App.tsx                     # Root auth/navigation switcher + web Alert polyfill
│   ├── components/                 # Reusable UI cards, forms, headers, bottom navigation
│   ├── constants/                  # Theme tokens, app metadata, navigation & billing constants
│   ├── hooks/                      # Auth, customer, delivery, payment, and report state hooks
│   ├── navigation/                 # Stack/tab state navigators (Customers, Delivery, Payments, Reports)
│   ├── screens/                    # Admin, Auth/Reset, and Customer Portal screens
│   ├── services/                   # Supabase client, Auth, Customer, Payment, and Portal RPC wrappers
│   ├── types/                      # Strict TypeScript domain & auth interfaces
│   └── utils/                      # IST rolling billing math, validation, PKCE recovery link parser
├── supabase/
│   ├── schema.sql                  # Base 8-table schema, RLS policies, and immutability triggers
│   ├── config.toml                 # Supabase project config
│   └── migrations/                 # 9 incremental SQL migrations (202611270001 .. 202612170001)
├── scripts/                        # Isolated localhost Docker DB init, seeding, and guard helpers
├── tests/
│   ├── unit/                       # Billing, payment validation, and portal unit tests
│   ├── workflows/                  # End-to-end mocked application workflow tests
│   └── integration/                # Safety guards + live local Docker PostgreSQL integration suites
├── .maestro/                       # Physical-device Android UI E2E flow
├── .env.example                    # Sanitized environment variable template (placeholders only)
├── app.json                        # Expo configuration (Android package & single-page Web output)
└── netlify.toml                    # Netlify static web build & SPA fallback configuration
```

### Data & Auth Separation

- **Agency Admin sessions** use Supabase Auth (`signInWithPassword` + PKCE password reset via `newspaper://reset-password` or `/reset-password`) and verify membership against `public.admin_profiles` via `public.is_admin()`.
- **Customer Portal sessions** use dedicated `SECURITY DEFINER` PostgreSQL RPCs (`public_submit_registration_request`, `customer_login`, `customer_get_dashboard`, `customer_logout`) with `pgcrypto` bcrypt password hashing, server-side lockout throttling (`customer_login_attempts`), and SHA-256 hashed opaque session tokens stored client-side in `expo-secure-store` (native) or `localStorage` (web).

---

## Main Features

### Admin Application
- **Authentication & Recovery**: Email/password sign-in verified against `admin_profiles`, PKCE password reset deep-link/web handling, and sign-out confirmation.
- **Dashboard & Analytics**: Real-time subscriber, active delivery boy, collected revenue, and pending dues summaries with quick navigation shortcuts.
- **Customer & Request Management**: Create/edit subscribers, validate 10-digit Indian mobile numbers (`6–9` prefix), track `joining_date` and independent `subscription_start_date`, approve/reject public subscription requests, toggle active/inactive status, and provision/disable Customer Portal credentials.
- **Delivery Boy & Route Management**: Add/edit delivery personnel, reassign customer routes, and block deactivation whenever active subscribers remain assigned.
- **Rolling Subscription Billing & Payments**: Calculate monthly anniversary periods in `Asia/Kolkata` (IST) with end-of-month clamping (e.g., Jan 31 → Feb 28/29 → Mar 31), record immutable Cash/UPI payments on completed cycles only, prevent duplicate period payments, and preserve historical paid snapshots when updating the global monthly rate.
- **Reports**: Monthly collections, Cash vs. UPI breakdowns, per-customer payment status, and month-over-month comparisons.

### Customer Self-Service Portal
- **Public Subscription Request**: Prospective subscribers submit their full name and 10-digit mobile number for Admin review.
- **Customer Portal Dashboard**: Authenticated subscribers view a minimal read-only summary (`full_name`, `paid_months_count`, and `pending_months_count`) and sign out.

---

## Database & Security Design

The PostgreSQL schema ([supabase/schema.sql](supabase/schema.sql) + ordered migrations `202611270001` through `202612170001`) enforces defense in depth at the database layer:

1. **Row Level Security (RLS) on All 10 Tables**: `admin_profiles`, `delivery_boys`, `delivery_routes`, `customers`, `customer_route_assignments`, `customer_registration_requests`, `billing_settings`, `monthly_payments`, `customer_accounts`, and `customer_login_attempts`.
2. **Least-Privilege ACLs (`202612170001`)**:
   - Anonymous (`anon`) and `PUBLIC` hold **zero** direct table or column privileges.
   - `authenticated` holds only minimal `SELECT`/`INSERT`/`UPDATE` privileges required by Admin UI/INVOKER RPCs—no `TRUNCATE`, `TRIGGER`, `REFERENCES`, or `DELETE`, no `CREATE` on `public`/`extensions`, and restricted `ALTER DEFAULT PRIVILEGES` for `postgres`.
   - `customer_accounts` exposes only non-secret status metadata (`id`, `customer_id`, `is_enabled`, `last_login_at`, `created_at`, `updated_at`) to Admin; `password_hash`, `session_token_hash`, and `session_expires_at` are inaccessible directly.
   - `customer_login_attempts` grants zero direct table access (`SECURITY DEFINER` RPC access only).
3. **Immutability & Concurrency Triggers (`202612010001`, `202612010004`)**:
   - `protect_monthly_payments_immutability` blocks updates to settled `'paid'` records and freezes billing identifiers.
   - Deadlock-ordered row locks (`customers` → `customer_route_assignments` → `delivery_boys`) prevent assigning inactive delivery boys, deactivating delivery boys with active customers, or reactivating customers without an active boy.
   - `trg_customers_invalidate_portal_session` immediately clears `session_token_hash` and `session_expires_at` when a customer transitions from `active` to `inactive`.
4. **`SECURITY DEFINER` Hardening**: Every `SECURITY DEFINER` function declares an explicit `SET search_path` (`public` or `public, extensions`), schema-qualifies references, and locks down trigger-function `EXECUTE` privileges.
5. **Frontend Key Boundary**: Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (public client/publishable key) are referenced in client code; no `service_role` key exists anywhere in frontend code or Git history.

---

## Screenshots

| Screen | Workflow Demonstrated | Status |
|---|---|---|
| Admin Sign In & Dashboard | Supabase Auth session check & live agency metrics | *Placeholder — add screenshots from synthetic demo* |
| Customer Management & Credentials | Subscriber lifecycle, route assignment & portal login setup | *Placeholder — add screenshots from synthetic demo* |
| Rolling Billing & Payment Entry | Completed cycle dues, Cash/UPI capture & payment history | *Placeholder — add screenshots from synthetic demo* |
| Customer Portal (Mobile Web / Android) | Public subscription request & read-only paid/pending summary | *Placeholder — add screenshots from synthetic demo* |

---

## Testing & Verification Results

All checks below were executed locally against synthetic fixtures and an isolated local Docker Supabase stack (`127.0.0.1`, strictly separated from `.env.local` via `scripts/lib/localSupabaseEnv.mjs`):

| Check | Command | Latest Observed Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **Passed** (`0` errors) |
| ESLint (changed scripts/tests) | `npx eslint scripts/lib/localSupabaseEnv.mjs tests/integration/safetyGuard.test.mjs` | **Passed** (`0` errors, `0` warnings) |
| Jest Unit & Workflow Suite | `npm test` | **Passed** (`4` suites, `23/23` tests; mocked Supabase client) |
| Safety Guard & SQL Invariant Suite | `npm run test:guards` | **Passed** (`9/9` tests) |
| Local DB Rolling Billing & RLS Integration | `npm run test:integration` | **Passed** (`7/7` tests against isolated local PostgreSQL) |
| Local DB Integrity & Session Hardening | `tests/integration/integrityHardeningIntegration.test.mjs` | **Passed** (`4/4` tests including concurrent races) |
| Secret Scan (Git History) | `gitleaks git . --redact --no-banner -v` | **Passed** (`3` commits scanned, `0` leaks) |

*(Note: Repo-wide `npx eslint .` still reports 8 pre-existing lint warnings/errors in older untouched component/hook files and does not affect the TypeScript compiler or test suites.)*

---

## Local Setup Instructions

### Prerequisites
- Node.js 20+ and npm
- Docker Desktop (for running the isolated local Supabase database)
- Expo Go (optional, for testing on a physical device)

### 1. Install dependencies & configure environment
```bash
npm install
cp .env.example .env.local
```
Update `.env.local` with **your own** test Supabase project URL and anon/publishable key (never commit `.env.local` or use a `service_role` key).

### 2. Initialize the isolated local PostgreSQL database (recommended for development/testing)
Start Docker Desktop, then run:
```bash
npm run db:test:init
```
This stages a temporary local Supabase workdir, applies `supabase/schema.sql` followed by migrations `202611270001` through `202612170001` strictly on `127.0.0.1`, and refuses to touch `.env.local` or hosted URLs.

### 3. Run the app & verification suites
```bash
# Start Expo dev server (Android / iOS / Web)
npm start

# Export static Expo Web SPA into dist/
npx expo export -p web

# Run unit, guard, and local integration tests
npm test
npm run test:guards
npm run test:integration
```

---

## Limitations & Demo Status

- **Single-Admin Model**: Built around one verified `admin_profiles` singleton row; multi-tenant agency management is out of scope.
- **No Delivery Boy App or Daily Ledger**: Delivery personnel are managed as Admin records (`delivery_boys` / `delivery_routes`) with no delivery-boy login or per-day delivery log table.
- **Offline Payments Only**: Records Cash and UPI payments manually; no online payment gateway integration is included.
- **Pending Hosted Migration Note**: If connecting a hosted Supabase project manually via SQL Editor, apply `supabase/schema.sql` and all migrations through `202612170001_least_privilege_grants_hardening.sql`, and disable public Auth signups (`Allow new users to sign up` = OFF) in Supabase Auth settings.
- **Portfolio Demo Caution**: Any public web demo (such as a static Netlify build) embeds `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` into the frontend bundle by design. Always point public portfolio demos at a database seeded strictly with synthetic sample data—never real customer names, phone numbers, or payment records.
