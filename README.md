# SideKick

Booking made easy. Keep every dollar.

SideKick is a mobile-first booking app for barbers, stylists and any appointment-based pro. Flat plans: Solo $24/mo, Pro $44/mo, Shop $69/mo with 2 chairs (+$15 per extra chair), yearly at 2 months free, and SideKick Elite at $999/yr, and we never take a percentage.

**New here? Start with [SETUP.md](SETUP.md).**

## Stack

- Next.js 16 (App Router, server actions), React 19, TypeScript. Installable as a PWA.
- Supabase: Postgres, auth, row level security. Schema in `supabase/migrations`.
- Hosted on Vercel.
- Stripe: Connect (Accounts v2, direct charges to each pro) for deposits and no-show fees; Billing for SideKick plans. Webhook at `/api/stripe/webhook`.
- Next: Twilio SMS, and a connection to the pro's own ManyChat account (External Request webhooks). ManyChat is not bundled; pros bring their own ManyChat plan.

## Layout

| Path | What it is |
| --- | --- |
| `src/app/page.tsx` | Landing page and plans |
| `src/app/login`, `signup`, `auth/callback` | Pro sign-in |
| `src/app/onboarding` | 4-step setup wizard |
| `src/app/app` | Pro app: calendar, clients, setup, share link |
| `src/app/[handle]` | Public booking page (`/fadetheory`) |
| `src/app/b/[token]` | Client's private reschedule/cancel page |
| `src/lib/availability.ts` | Open-time calculation (pure, unit tested) |
| `src/lib/booking.ts` | Server-side booking, using the secret key |
| `supabase/migrations` | Database schema and privacy rules |
| `supabase/tests` | SQL checks for the privacy rules and double-booking guard |

## Commands

```bash
npm run dev        # local dev server
npm test           # unit tests
npm run lint
npm run typecheck
npm run build
```

Public booking pages never read the database from the browser. The server reads with the secret key and returns only open times, so one shop never sees another's clients. The database also refuses overlapping bookings with an exclusion constraint, so two clients can't grab the same slot.
