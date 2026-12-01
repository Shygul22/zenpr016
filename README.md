# Option Tamil Trader (`ZENPR16 APP`)

Cross-platform Learning Management System (Web + Android via Capacitor) for options trading education, built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Supabase, and Razorpay.

- **Package:** `option-tamil-trader` (`v1.0.0`)
- **Android App ID:** `com.optiontamiltraider.app` (`versionCode 4016`, `versionName 4.0.16`)
- **Production App URL:** `https://app.optiontamiltrader.sbs`

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite (`@vitejs/plugin-react-swc`), React Router DOM v6
- **UI & Styling:** Tailwind CSS, Radix UI (`shadcn/ui`), `lucide-react`, `sonner`
- **State & Data:** `@tanstack/react-query`, `react-hook-form`, `zod`, `@supabase/supabase-js`
- **Payments:** Razorpay Checkout + Vercel `/api/razorpay-refund` serverless endpoint
- **Mobile:** Capacitor Android (`@capacitor/android` `^8.3.0`) + Google Play In-App Updates (`app-update:2.1.0`)
- **Testing & Linting:** Vitest, React Testing Library, ESLint

---

## Module-Wise Features & Sub-Features

### 1. Authentication & Onboarding Module
- **Google OAuth Sign-In (`Login`, `Signup`, `AuthContext`):**
  - **Continue with Google** via Supabase OAuth with account chooser (`prompt: "select_account"`).
  - Case-insensitive email matching against `public.profiles` so existing accounts preserve their `id`, enrollments, payments, progress, and roles.
  - Auto-enrollment in default (`is_default`) courses for new users.
  - Automatic redirect to `/` when already authenticated.
- **Approval & Access Gate (`ProtectedRoute`, `ApprovalStatus`):**
  - Role-based protection (`adminOnly` routes) and account rejection status screen with sign-out redirect.
- **Fast Startup Hydration (`secureStorage.ts`, `AuthContext`):**
  - Optimistic auth state hydration from AES-256-GCM encrypted `localStorage` (`ott_sec_v1:auth_cache`) with background session refresh and 5s timeout guard.

### 2. Student Learning & Engagement Module
- **Home & Course Catalog (`Index`, `CourseCard`, `HomePostsCarousel`):**
  - Published course listing with thumbnails, lesson counts, pricing (`₹` / `FREE`), and progress bars.
  - **Updates & Free Resources** swipeable carousel (`HomePostsCarousel`) visible after login (announcements, free indicators, tickets, Google Forms, YouTube, Telegram).
- **Course Detail & Checkout (`CourseDetail`, `CheckoutModal`, `razorpay.ts`):**
  - Course banner, pricing card, **Course Content** lesson list, and bottom **Course Description** card.
  - Coupon code validation (`coupons` table + promo fallback), global `additional_fee` support, mandatory policy acceptance, and Razorpay Checkout modal integration.
  - Instant automatic enrollment and payment logging upon successful checkout.
- **Video Lesson Player (`LessonPlayer`, `VideoEmbed`):**
  - Supports YouTube, Vimeo, and Google Drive embeds with custom play/pause, 10s seek, playback speed (`0.5x`–`2x`), mute, fullscreen, keyboard shortcuts, and `localStorage` resume timestamps.
  - Floating anti-piracy watermark in black (`email • phone — userId`) and `CourseChat` with Realtime updates and admin reply support.
- **Student Dashboard & My Courses (`Dashboard`, `MyCourses`):**
  - Gamification card (`GamificationCard`) awarding **100 XP** per completed lesson, level progression, daily learning streaks, and achievement badges.
  - Single-query joined enrollment loading with error/retry states.
- **Profile & Local Cache Management (`Profile`):**
  - Update display name and mobile number (synced to Supabase and encrypted `localStorage` cache).
  - Section-by-section **Local Storage & Cache** reset (`Video Resume Times`, `Login Rate Limits`, `Auth Cache & Sign Out`, `All Local Storage`).

### 3. Fees, Refunds & Support Module
- **Accounts & Fees (`Fees`):**
  - Total paid summary, active courses count, transaction history table, and one-click **Refund** / **Report Issue** actions.
- **Student Support & Refund Requests (`SupportRequests`, `/support`):**
  - **Contact / Issue** tab (category selection, subject, description) and **Refund Request** tab (select completed payment, reason, details).
  - **My Submitted Requests** tracker displaying live status badges (`Pending`, `In Review`, `Approved`, `Resolved`, `Rejected`) and admin replies.

### 4. Admin Portal Module (`/admin`)
- **Admin Dashboard (`AdminDashboard`):**
  - Live metric cards for Courses, Home Posts, Users, Revenue (`₹`), Pending Access Requests, and Open Support/Refund Requests.
- **Course & Lesson Management (`AdminCourses`, `AdminLessons`):**
  - Create, edit, publish/unpublish, and delete courses; upload thumbnails to Supabase Storage (`course-thumbnails`) with compressed JPEG fallback or paste URL; manage per-course user access.
  - Create, edit, reorder, and delete lessons with YouTube/Vimeo/Drive URLs.
- **User Management (`AdminUsers`):**
  - Search/filter users, approve/reject pending users, bulk **Approve All Pending**, toggle global **Auto-Approve**, edit student profile details, and grant/revoke single or all courses.
- **Payments, Coupons & Fees (`AdminPayments`, `/api/razorpay-refund`):**
  - Filter payment records by status (`completed`, `pending`, `refunded`, `failed`) and method; add manual payment records with auto-enrollment; manage discount coupons and global additional fees.
- **Home Posts, Access Requests & Support Center (`AdminPosts`, `AdminRequests`, `AdminSupport`):**
  - Create/pin/toggle/delete Home carousel posts with image URL support.
  - Approve or reject course access requests.
  - **Refund & Issue Requests** tab with search/filters, **Update / Reply** modal, automatic Razorpay refund API integration, payment status update (`refunded`), and automatic course enrollment revocation on refund approval, plus **Course Chat** tab.

### 5. Android App (`Capacitor`) Module
- Loads `https://app.optiontamiltrader.sbs` over HTTPS with `FLAG_SECURE` screen-capture protection.
- In-app WebView handling for Google Auth (User-Agent `; wv)` cleanup) and Razorpay Checkout, while opening external links/apps (Telegram, YouTube, TradingView, UPI apps, policy pages) outside the app.
- Hardware back-button WebView history navigation (`onBackPressed`).
- Deep-link OAuth callback handoff (`com.optiontamiltraider.app://` & `https://app.optiontamiltrader.sbs`).
- Branded offline **No Internet Connection** screen with **Retry Connection** button.
- Google Play In-App Updates (`AppUpdateManager` immediate update prompt).

---

## Security & Infrastructure

- **AES-256-GCM Client Cache Encryption:** `src/lib/secureStorage.ts` derives a 256-bit key via `SHA-256` to encrypt cached auth state in `localStorage`.
- **Login Attempt Rate Limiting:** `src/lib/securityGuard.ts` limits rapid login attempts (5 attempts per 60s, 60s cooldown).
- **Error Monitoring:** `src/lib/errorMonitoring.ts` + `ErrorBoundary` capture runtime and render errors and forward to Sentry when `VITE_SENTRY_DSN` is set.
- **RBAC:** `user_roles` (`admin` / `user`), `has_role` RPC, and `ProtectedRoute` (`adminOnly` and rejection gates).
- **Edge & Crawler Protection:**
  - `vercel.json`: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, and SPA rewrite excluding `/api/*`.
  - `public/robots.txt` & `index.html`: Blocks search engines (Googlebot, Bingbot) and AI crawlers (GPTBot, ClaudeBot, Google-Extended, PerplexityBot, CCBot, Bytespider).
  - `AppOnlyGate.tsx`: Restricts production web access to the official Android app User-Agent (`OptionTamilTraderApp`).
- **Supabase Performance & Migrations:**
  - `supabase/full_schema_export.sql` — full PostgreSQL schema, RPCs, and storage bucket.
  - `supabase/migrations/20261202_support_requests.sql` — `support_requests` table & RLS.
  - `supabase/migrations/20261202_performance_indexes.sql` — performance indexes.

---

## Development & Build Commands

```powershell
# Install dependencies
npm install

# Run development server
npm run dev

# Lint, test, and production build
npm run lint
npm test
npm run build

# Sync Capacitor & build signed Android AAB
npx cap sync android
cd android
.\gradlew --stop
.\gradlew clean bundleRelease
```

Signed AAB output: `android/app/build/outputs/bundle/release/app-release.aab`

---

## Play Store Release Notes (`v4.0.16` / `versionCode 4016`)

**What's New in 4.0.16:**
- **In-App Google Sign-In:** Sign in seamlessly with Google Account Chooser directly inside the app while keeping all existing courses and progress.
- **In-App Razorpay Checkout:** Improved payment modal compatibility and UPI app handoff inside the Android app.
- **Refund & Issue Support Center:** Students can submit refund requests and contact/issue tickets from Fees or Support & Refunds and track admin responses.
- **Faster App Startup & Navigation:** Optimized bundle loading, database speed, hardware Back button navigation, and clean offline retry screen.
- **Play Store Update Alerts & Security:** Added Google Play in-app update prompts, AES-256 local cache encryption, and enhanced video watermark protection.
