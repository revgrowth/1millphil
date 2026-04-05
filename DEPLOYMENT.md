# Deployment Guide

## Custom Domain Setup

### Vercel

1. Go to your Vercel project dashboard
2. Navigate to **Settings > Domains**
3. Add `apply.1millphil.com`
4. Vercel will provide DNS configuration instructions

### DNS Configuration

Create a CNAME record at your DNS provider:

| Type  | Name  | Value                  | TTL  |
|-------|-------|------------------------|------|
| CNAME | apply | cname.vercel-dns.com   | Auto |

**If using Cloudflare DNS:** Set the proxy status to **DNS only** (gray cloud icon, not orange). Cloudflare's proxy will conflict with Vercel's edge network and SSL certificate provisioning. After Vercel confirms the domain, you can optionally re-enable Cloudflare proxy, but "DNS only" is recommended to avoid double-proxying issues.

### SSL

Vercel provisions an SSL certificate automatically once DNS propagates. No manual configuration needed.

---

## Environment Variables

Add all variables from `.env.production.example` to Vercel:

1. Go to **Settings > Environment Variables**
2. Add each variable for the **Production** environment
3. For preview/development branches, add the same variables (you may use separate Supabase projects)

---

## Supabase Auth Configuration

In the Supabase dashboard, go to **Authentication > URL Configuration**:

| Setting        | Value                                                  |
|----------------|--------------------------------------------------------|
| Site URL       | `https://apply.1millphil.com`                          |
| Redirect URLs  | `https://apply.1millphil.com/auth/callback`            |
|                | `http://localhost:3000/auth/callback`                  |

### Google OAuth (optional)

1. Go to **Authentication > Providers > Google**
2. Enable and add your Google OAuth client ID and secret
3. Set the authorized redirect URI in Google Cloud Console to:
   `https://<your-supabase-ref>.supabase.co/auth/v1/callback`

---

## Database Migration

1. Open the Supabase dashboard for your project
2. Go to **SQL Editor**
3. Paste the contents of `supabase/migrations/20260404_initial_schema.sql`
4. Run the migration
5. Verify tables were created under **Table Editor**

---

## Supabase Realtime

Enable Realtime for the `submissions` table:

1. Go to **Database > Replication**
2. Under "Realtime", enable the `submissions` table
3. This powers live status updates on submission detail pages

---

## Storage

The migration creates the `videos` bucket automatically. Verify in **Storage** that the bucket exists with:
- Public: No
- File size limit: 500 MB
- Allowed MIME types: video/mp4, video/quicktime, video/webm

---

## First Admin User

After deploying and creating your first account:

```bash
npx tsx scripts/set-admin.ts your-email@example.com
```

This grants admin access both in the database and auth metadata.

---

## Vercel Pro Plan

The `/api/process-submission` route requires `maxDuration: 300` (5 minutes) for video transcription. This exceeds the Vercel Hobby plan limit of 10 seconds. A **Vercel Pro plan** is required for production use.
