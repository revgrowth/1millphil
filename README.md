# 1MillPhil Portal

Application portal for [1MillPhil](https://1millphil.com) / 3PC — a nonprofit campaign asking people: *What would you do with $1 million to help the world?*

Users submit video pitches that are automatically transcribed (AssemblyAI) and summarized (Google Gemini). Admins review submissions through a dedicated dashboard.

**Live at:** [apply.1millphil.com](https://apply.1millphil.com)

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Styling:** Tailwind CSS 3 with custom brand colors
- **Auth & Database:** Supabase (Auth, Postgres, Storage, Realtime)
- **AI Pipeline:** AssemblyAI (transcription) + Google Gemini (summarization)
- **Bot Protection:** Cloudflare Turnstile
- **Charts:** Recharts
- **Validation:** Zod
- **Icons:** Lucide React
- **Deployment:** Vercel

## Local Development

### Prerequisites

- Node.js 18+
- npm
- A Supabase project ([supabase.com](https://supabase.com))
- API keys for AssemblyAI, Google Gemini, and Cloudflare Turnstile

### Setup

```bash
# Clone the repository
git clone <repo-url>
cd 1millphil-portal

# Install dependencies
npm install

# Copy environment template and fill in your values
cp .env.production.example .env.local
# Edit .env.local with your Supabase URL, keys, etc.

# Run the database migration
# Open Supabase SQL Editor and run: supabase/migrations/20260404_initial_schema.sql

# Start dev server
npm run dev
```

The app runs at [http://localhost:3000](http://localhost:3000).

### Supabase Auth URLs

In your Supabase dashboard under **Authentication > URL Configuration**, add:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:** `http://localhost:3000/auth/callback`

## Database Migration

The schema is defined in `supabase/migrations/20260404_initial_schema.sql`. It creates:

- **profiles** — user profile data (auto-created on signup via trigger)
- **submissions** — video submissions with AI processing fields
- **submission_activity** — admin audit log
- **videos** storage bucket — private, 500MB limit, video files only
- RLS policies, indexes, and helper functions

Run the migration in the Supabase SQL Editor.

## Project Structure

```
app/
  (auth)/           Auth pages (login, register, verify-email, etc.)
  (dashboard)/      User dashboard (submissions, profile, video upload)
  (admin)/          Admin dashboard (queue, users, analytics)
  api/              API routes (captcha, processing, admin actions)
  auth/callback/    Supabase OAuth/email callback handler
components/
  dashboard/        Dashboard sidebar
  admin/            Admin sidebar
  ui/               Toast notifications
lib/
  supabase/         Client, server, and middleware Supabase configs
  ai/               AssemblyAI and Gemini integration
  validations/      Zod schemas
types/              TypeScript database types
scripts/            Admin CLI scripts
supabase/
  migrations/       SQL migration files
```

## Admin Setup

After creating your account through the normal registration flow:

```bash
# Grant admin access
npx tsx scripts/set-admin.ts you@example.com

# Verify
npx tsx scripts/list-admins.ts

# Revoke if needed
npx tsx scripts/remove-admin.ts you@example.com
```

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full deployment instructions including:

- Vercel configuration
- Custom domain (apply.1millphil.com) DNS setup
- Supabase auth redirect URLs
- Environment variables
- Realtime and storage configuration

**Note:** The video processing pipeline requires a Vercel Pro plan for the 5-minute function timeout.

## Key Features

### User Portal
- Email/password and Google OAuth registration
- Cloudflare Turnstile bot protection
- Video upload with drag-and-drop, client-side validation (type, size, duration)
- Upload progress tracking via XHR
- Real-time submission status updates
- AI-generated transcript, summary, themes, and feasibility assessment
- 7-day submission cooldown

### Admin Panel
- Submission review queue with filters (status, date range, search)
- Video playback, transcript, and AI summary review
- Status management (review, flag, award)
- Activity audit log per submission
- User management (list, search, sort, promote/demote admin, delete)
- Analytics dashboard with charts (submissions over time, status breakdown, top themes)
- Real-time queue updates

### Security
- Row Level Security on all tables
- Middleware rate limiting per route
- Security headers (HSTS, X-Frame-Options, CSP-adjacent)
- CORS allowlist
- Service role key isolated to server-side API routes
- Signed URLs for video access (15-minute expiry)
