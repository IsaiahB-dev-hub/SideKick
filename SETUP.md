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
2. Set **Site URL** to your SideKick address (for example `https://sidekickbooking.com`). Under **Redirect URLs** add `https://sidekickbooking.com/**`, `https://www.sidekickbooking.com/**` and your old `https://….vercel.app/**` address.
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
3. Open **Environment Variables** and add the three values from step 2, plus `NEXT_PUBLIC_SITE_URL` set to your real address, like `https://sidekickbooking.com` (no slash at the end; redeploy after changing it). Once it's set, the old `.vercel.app` address sends visitors to it automatically, except `/api/...` links, which keep working where they are.
4. Click **Deploy**. After a minute you get a link like `https://sidekick-xyz.vercel.app`.
5. Go back to step 1's **Sign-in settings** and make sure that address is in Supabase.

Open the link, tap **Start free**, create your account, and set up your shop. Your booking page is `your-address/your-link`.

To add SideKick to a phone's home screen: open it in Safari (iPhone) or Chrome (Android), tap Share, then **Add to Home Screen**.

## 4. Turn on payments (Stripe, test mode first)

SideKick never takes a cut. Clients' deposits and no-show fees go straight into each pro's own Stripe account. Your SideKick plans are billed to your Stripe account. You do not need to create products or prices: SideKick creates them the first time someone subscribes.

1. Run the newest file in `supabase/migrations` in the Supabase SQL Editor (the same way as step 1).
2. In Stripe, turn on **Test mode** (switch at the top right). Everything below happens in test mode.
3. Go to **Connect** and click **Get started**. Choose that you're building a platform or marketplace where your users get paid directly. Fill in the platform profile.
4. Go to **Developers > API keys** and copy the **Secret key** (starts with `sk_test_`). In Vercel > Settings > Environment Variables add `STRIPE_SECRET_KEY` with that value.
5. Go to **Developers > Webhooks > Add destination**.
   - Events from **Your account**. Events: `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Type: Webhook endpoint. URL: `https://your-domain.com/api/stripe/webhook`. Save, then copy its **Signing secret** into Vercel as `STRIPE_WEBHOOK_SECRET`.
   - Add a second destination with events from **Connected accounts**. Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `account.updated`. Same URL. Copy its signing secret into Vercel as `STRIPE_CONNECT_WEBHOOK_SECRET`.
6. In Vercel, go to **Deployments**, open the three dots on the newest one and click **Redeploy**.
7. Test: sign in to SideKick, open **Setup > Get paid**, click **Connect Stripe** and fill the test form (Stripe shows buttons to use test data). Then book yourself from your booking page and pay with card `4242 4242 4242 4242`, any future date, any CVC.

When you go live, repeat steps 3 to 6 with Test mode off and use the `sk_live_` key.

## Booking emails (Resend)

When a client books, moves or cancels, SideKick emails the client (if they left an email) and their pro. The client's email has "Change or cancel" and "Add to calendar" buttons. If you cancel or move a booking from your calendar, the client gets an email too. Until these settings are added, nothing is sent and booking still works.

1. Make a free account at resend.com.
2. **Domains > Add domain**: add the domain you'll send from (for example `sidekickbooking.com`) and add the records it shows at your domain company. Resend can only email other people once a domain is verified.
3. **API Keys > Create API key** (Sending access). Copy it.
4. In Vercel, **Settings > Environment Variables**, add:
   - `RESEND_API_KEY` = the key
   - `EMAIL_FROM` = `SideKick <bookings@your-domain.com>`
5. Optional, for the welcome email new pros get after setup: `WELCOME_FROM` = `Isaiah at SideKick <hello@your-domain.com>` and `WELCOME_REPLY_TO` = an inbox you read. Without them it comes from `EMAIL_FROM`.
6. Redeploy (Deployments, three dots, **Redeploy**).

Once these are set, booking emails and the welcome email start sending on their own. Branded Supabase sign-up emails: paste the templates from `email-templates` (Authentication > Email Templates).

### Appointment reminders

Clients who left an email also get a reminder about a day before their visit (a few hours before the free-cancel window closes, never at night). To turn it on, run `supabase/migrations/20261229000000_email_reminders.sql` in the Supabase SQL Editor once. It starts a timer inside Supabase that pings SideKick every 15 minutes. There are no keys to copy.

- Is it running? In the SQL Editor run `select status_code, content, created from net._http_response order by created desc limit 5;`. You want `200`.
- Turn it off: `select cron.unschedule('sidekick-email-reminders');`. Run the file again to turn it back on.
- If your main address ever changes: `update public.reminder_settings set site_url = 'https://new-address.com';` (no slash at the end).
- Resend's free plan sends up to 100 emails a day, counting confirmations, reminders and sign-up emails together. Reminders over the limit are tried again every 15 minutes until 2 hours before the visit.

Tip: use the same Resend account for Supabase's sign-up and password emails (**Authentication > Emails > SMTP Settings**), so those stop hitting Supabase's few-an-hour limit.

## Booking pages need a plan

A pro can sign up and set everything up for free, but clients can't book until the shop picks a SideKick plan in **Setup > Your SideKick plan**. Until then their booking page says online booking isn't open yet, and the app shows a "Pick a plan" note.

To keep a shop open without a plan (your own demo shop, friends, testers), add `FREE_HANDLES` in Vercel with their links, separated by commas, for example `fade-theory,dwaynes-shop`, then redeploy.

## When plans open

Nobody can buy a SideKick plan until **Dec 14, 2026 at midnight (Arizona time)**. Before then the website and **Settings > Your SideKick plan** say "Plans open Dec 14" and the button is greyed out. At midnight it opens by itself, nothing to do. Emails in `ADMIN_EMAILS` can always check out, so you can test.

To open plans early or push the date back:

1. In Vercel, go to **Settings > Environment Variables** and add `PLANS_OPEN_AT`:
   - `now` opens plans right away.
   - A date like `2026-12-20` opens them at midnight that day, Arizona time.
   - A date and time like `2026-12-14T09:00` opens them at 9 AM that day, Arizona time.
2. Go to **Deployments**, open the three dots on the newest one and click **Redeploy**.

Delete `PLANS_OPEN_AT` (and redeploy) to go back to Dec 14.

Plans were opened early on Dec 12, 2026 with `PLANS_OPEN_AT=now`.

## Your owner dashboard

`your-address/admin` shows how SideKick is doing: signups, paying members by plan, monthly revenue, cancellations, bookings and deposits across every shop, and a list of every shop. Only you can open it.

1. In Vercel, go to **Settings > Environment Variables** and add `ADMIN_EMAILS` with the email you sign in to SideKick with. (Several people: separate them with commas.)
2. Go to **Deployments**, open the three dots on the newest one and click **Redeploy**.
3. Sign in to SideKick, then open `your-address/admin`.

Anyone not on the list sees "page not found". No database update is needed.

## Updating the database after a new version

Some updates add to the database. When one does, the newest file in `supabase/migrations/` needs to be run once in Supabase: **SQL Editor**, **New query**, paste the whole file, **Run**. Each file is safe to run twice. Supabase may warn that a query "may be destructive" because it replaces privacy rules; that's expected, click **Run** anyway.

## 5. Running it on your own computer (optional)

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
- Clients get a private link to reschedule (outside the cancel window) or cancel, plus an "Add to calendar" button
- Booking emails to the client and the pro (needs Resend, see above)
- Forgot password: pros reset it from the sign-in page
- Booking pages open once the shop is on a plan
- The database refuses double bookings, even if two people tap the same time at once
- Installable on a phone home screen
- Deposits paid at booking (straight to the pro's Stripe), or a saved card when the pro only has a no-show fee
- Refund on cancel outside the window, deposit kept inside it, one-tap no-show fee charge
- SideKick plans: monthly or yearly, extra Shop chairs, Elite, and a Stripe billing page to change or cancel
- Instagram and Facebook DM booking (Pro, Shop, Elite): the pro turns it on in **Grow**, pastes the URL into their own ManyChat External Request, and clients who DM "BOOK", "PRICE", "HOURS" or "TODAY" get services, prices, hours and live open times with booking buttons. Those bookings are marked as from Instagram or Facebook, and (optionally) the client gets a "SideKick booked" tag in ManyChat. Step-by-step ManyChat setup is on the Grow page itself. Needs the database update `20261212000000_manychat.sql`.
- Shop plan teams: the owner adds barbers in Setup > Team and texts each one a join link. Every barber gets their own login, calendar, services, hours, photos and booking link (`/shop-link/name`). Clients pick a barber at `/shop-link`. The owner sees everyone's calendar side by side, money by barber, and chair rent or commission owed. Chairs on the Stripe plan go up or down as barbers are added or removed. Deposits go to each barber's own Stripe or to the shop's, the owner picks.

Coming next, in this order:
1. **Twilio**: confirmation and reminder texts. Apply for business texting (A2P 10DLC) early: carrier approval can take a week or more.
