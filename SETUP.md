# Getting SideKick running

This guide is written for a non-developer. It takes about 20 minutes. You never need to paste a key into a chat: keys only go into Supabase, Vercel, or a file on your own computer.

## 1. Create the database (Supabase)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New project**.
2. Name it `sidekick`, pick a strong database password (save it in your password manager), and choose the region closest to your customers.
3. Wait a minute for it to finish setting up.
4. In the left menu, open **SQL Editor**, then **New query**.
5. Open the file [`supabase/migrations/20261204000000_init.sql`](supabase/migrations/20261204000000_init.sql) from this repository, copy everything in it, paste it into the editor, and click **Run**. You should see "Success. No rows returned".

That creates all the tables (shops, services, hours, clients, appointments) and the privacy rules that keep each pro's data private.

### Sign-in settings

1. In Supabase, open **Authentication > URL Configuration**.
2. Set **Site URL** to your SideKick address (for example `https://sidekick-yourname.vercel.app`, or your own domain later).
3. Under **Redirect URLs**, add `https://YOUR-ADDRESS/auth/callback` and `http://localhost:3000/auth/callback`.
4. Optional while testing: **Authentication > Sign In / Providers > Email**, turn off **Confirm email** so new accounts work instantly. Turn it back on before real pros sign up.

Supabase's built-in email sender is limited to a few emails an hour. Before launch, connect a real email service under **Authentication > Emails > SMTP Settings** (Resend or Postmark both work).

## 2. Find your keys

In Supabase, open **Project Settings > API Keys** (it may say **API**). You need three values:

| Name in SideKick | Where it is in Supabase | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, like `https://abcd.supabase.co` | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`), or the older "anon" key | No |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_...`), or the older "service_role" key | **Yes. Never share it.** |

## 3. Put it online (Vercel)

1. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click **Add New > Project**.
2. Pick the **SideKick** repository and click **Import**.
3. Open **Environment Variables** and add the three values from step 2, plus `NEXT_PUBLIC_SITE_URL` set to the address Vercel gives you (you can add it after the first deploy, then redeploy).
4. Click **Deploy**. After a minute you get a link like `https://sidekick-xyz.vercel.app`.
5. Go back to step 1's **Sign-in settings** and make sure that address is in Supabase.

Open the link, tap **Start free**, create your account, and set up your shop. Your booking page is `your-address/your-link`.

To add SideKick to a phone's home screen: open it in Safari (iPhone) or Chrome (Android), tap Share, then **Add to Home Screen**.

## 4. Running it on your own computer (optional)

You only need this if you want to try changes before they go online.

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Copy `.env.example` to a new file named `.env.local` and fill in your values.
3. In a terminal in this folder run `npm install`, then `npm run dev`.
4. Open http://localhost:3000.

## What works today, and what's next

Works now:
- Pro sign-up, sign-in and the 4-step setup (shop, services, hours, deposit policy)
- Calendar with day and week views: tap a time to book someone or block time, tap a booking to mark it done (with tip), no-show, cancel or move it
- Clients list with visit history, money spent and private notes
- Public booking page at `/your-link`: pick a service, see live open times, book with name and phone. No account needed.
- Clients get a private link to reschedule (outside the cancel window) or cancel
- The database refuses double bookings, even if two people tap the same time at once
- Installable on a phone home screen

Coming next, in this order:
1. **Stripe**: deposits and no-show fees for clients (Stripe Connect), and your monthly plans for pros (Stripe Billing). Deposits are shown on the booking page but not charged yet.
2. **Twilio**: confirmation and reminder texts.
3. **ManyChat connection**: on the Pro plan, SideKick connects to the pro's own ManyChat account for DM auto-replies and comment-to-DM booking. ManyChat itself is a separate subscription the pro pays ManyChat for.
