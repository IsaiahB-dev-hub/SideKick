import Link from "next/link";
import type { Metadata } from "next";
import { ContactLines, LegalPage } from "@/components/LegalPage";
import { LEGAL, companyName } from "@/lib/legal";
import { SETUP_SERVICE } from "@/lib/setup-service";
import { dayLabel, FOUNDER_DEADLINE, FOUNDER_DISCOUNT_PCT, FOUNDER_GRACE_DAYS, FOUNDER_PLAN_NAMES, FOUNDING_SPOTS } from "@/lib/founders";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are an agreement between you and {companyName()} (&ldquo;SideKick,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo;).
        They cover the SideKick website and app, booking pages, and related services (the &ldquo;Service&rdquo;).
        By creating an account or booking an appointment through SideKick, you agree to these terms and to our{" "}
        <Link href="/privacy">Privacy Policy</Link>. If you don&rsquo;t agree, please don&rsquo;t use the Service.
      </p>

      <h2>1. Who&rsquo;s who</h2>
      <ul>
        <li><b>Pros</b> are the barbers, stylists, nail techs, lash artists, salon and shop owners and other appointment-based businesses that sign up for SideKick to take bookings, including team members a shop owner invites.</li>
        <li><b>Clients</b> are the people who book appointments with Pros through a SideKick booking page, or whom a Pro adds to SideKick.</li>
        <li>SideKick provides software only. We are not a party to the appointment between a Pro and a Client, we don&rsquo;t provide the services being booked, and we don&rsquo;t employ or supervise Pros.</li>
      </ul>

      <h2>2. Accounts</h2>
      <p>
        You must be at least 18 to create a Pro account. Give us accurate information, keep your password private,
        and tell us right away if you think someone else has used your account. You&rsquo;re responsible for what
        happens under your account. If you own a shop, you&rsquo;re also responsible for the team members you invite
        and for what they do in your shop&rsquo;s account.
      </p>

      <h2>3. Plans and billing for Pros</h2>
      <ul>
        <li>Paid plans are billed in advance, monthly or yearly, through Stripe. Prices are shown on our pricing page at the time you subscribe and don&rsquo;t include sales tax. Where tax applies, it&rsquo;s worked out from your billing address and added at checkout and on each renewal, so please keep that address accurate. Shop plans include a set number of chairs (or stations) and charge for each extra one.</li>
        <li>Your plan renews automatically at the end of each billing period until you cancel. You can cancel any time in Settings, under your plan. You keep access until the end of the period you already paid for, and you won&rsquo;t be charged again.</li>
        <li>Except where the law requires otherwise (or where the done-for-you setup terms below say so), payments are non-refundable and we don&rsquo;t give credits for partial periods. If you think you were charged by mistake, contact us and we&rsquo;ll look into it.</li>
        <li>If a payment fails, Stripe may retry it. If it still isn&rsquo;t paid, your booking page may be turned off until the plan is paid again.</li>
        <li>We may change prices with at least 30 days&rsquo; notice. A new price applies from your next billing period after the notice.</li>
        <li>Promo codes have the terms shown with them, can&rsquo;t be exchanged for cash, and may be cancelled if they&rsquo;re misused.</li>
        <li>Text message reminders are not available yet. Plans that list texts as &ldquo;coming soon&rdquo; will include a monthly amount per chair (or station) once texts launch. Use above that amount may carry a small extra charge, which we&rsquo;ll show before it applies.</li>
        <li>SideKick does not take a commission or percentage of what your Clients pay you.</li>
      </ul>

      <h3 id="founders">Founding member offer</h3>
      <ul>
        <li>Up to {FOUNDING_SPOTS} Pros can claim a founding spot in the app, first come, first served, one per shop. When the spots are full, Pros can join an early list and are moved up in order if a spot opens.</li>
        <li>Founding members get {FOUNDER_DISCOUNT_PCT}% off the regular price of the {FOUNDER_PLAN_NAMES.join(", ").replace(/, ([^,]*)$/, " or $1")} plan, monthly or yearly, for as long as their subscription stays active. It doesn&rsquo;t apply to SideKick Elite and can&rsquo;t be combined with other promo codes.</li>
        <li>The discount is applied with a personal founding code that we send by Instagram DM or email once plans open. Claiming a spot doesn&rsquo;t charge you anything. Codes are for the founding member only; we may cancel a code that&rsquo;s shared or used by someone else.</li>
        <li>To keep a founding spot, start a paid plan by {dayLabel(Date.parse(FOUNDER_DEADLINE))} (Arizona time), or within {FOUNDER_GRACE_DAYS} days of getting the spot if that&rsquo;s later. If you don&rsquo;t, we may release your spot to the next Pro on the early list.</li>
        <li>If you cancel, or your subscription ends because a payment fails and isn&rsquo;t fixed, the founding price ends and can&rsquo;t be restored later.</li>
        <li>The discount is a percent off the regular price at the time you&rsquo;re billed. A founding spot has no cash value and doesn&rsquo;t include any features beyond your plan.</li>
      </ul>

      <h3 id="setup">Done-for-you setup</h3>
      <ul>
        <li>Done-for-you setup is an optional, one-time service for ${SETUP_SERVICE.price} (plus any tax that applies). It isn&rsquo;t a subscription, and buying it on its own doesn&rsquo;t start a plan. It&rsquo;s included with SideKick Elite.</li>
        <li>It covers what&rsquo;s listed when you buy it: loading the services, prices and hours you give us; styling your booking page with the photos, logo and colors you send; moving over a client list you provide; connecting Instagram DM booking to your own ManyChat account (Pro, Shop and Elite plans); and one walkthrough call of about 15 minutes.</li>
        <li>ManyChat is a separate service with its own subscription, which you sign up for and pay ManyChat for yourself. It isn&rsquo;t included in the setup price or in any SideKick plan.</li>
        <li>We work from the information you give us and from what you show us on the call. We&rsquo;ll never ask for your password. Please check your services, prices, hours and booking page once we&rsquo;re done; you&rsquo;re responsible for them being correct. Client lists you give us are covered by section 5.</li>
        <li>Most setups are done within {SETUP_SERVICE.usualDays} business days after we have your information. That&rsquo;s a typical time, not a promise, and it depends on how quickly you send what we need.</li>
        <li>Refunds: if you ask before we&rsquo;ve started work on your setup, we&rsquo;ll refund it in full. Once work has started, the setup fee is non-refundable, except that if we can&rsquo;t finish it for a reason on our side, we&rsquo;ll refund it. If we don&rsquo;t hear back from you within 60 days of buying it, we may treat the setup as complete. Cancelling a plan later doesn&rsquo;t refund the setup fee.</li>
        <li>Setup makes your account ready to use. It doesn&rsquo;t promise any number of bookings, clients or income.</li>
      </ul>

      <h2>4. Payments between Clients and Pros</h2>
      <ul>
        <li>Each Pro chooses, for each service, whether Clients pay a deposit, save a card for the Pro&rsquo;s no-show policy, or simply pay at the shop. Payments made at the shop happen outside SideKick, between the Client and the Pro.</li>
        <li>Deposits, no-show fees and other card payments are processed by Stripe and go directly to the Pro&rsquo;s own Stripe account. SideKick doesn&rsquo;t hold, receive or control that money, isn&rsquo;t a payment processor, and doesn&rsquo;t add a booking fee.</li>
        <li>Card numbers are entered directly with Stripe. SideKick never sees or stores full card numbers.</li>
        <li>Pros must accept Stripe&rsquo;s terms, including the <a href="https://stripe.com/connect-account/legal">Stripe Connected Account Agreement</a>, to accept payments. Stripe&rsquo;s fees, payouts, refunds, chargebacks and disputes are handled under those terms and in the Pro&rsquo;s Stripe account.</li>
        <li>Each Pro sets their own prices, deposit amounts, cancellation rules and no-show fees, and shows them on their booking page. By booking, a Client agrees to that Pro&rsquo;s policy, including letting the Pro charge a saved card if the policy allows it.</li>
        <li>Questions about a charge, refund or the service itself go to the Pro first. Pros are responsible for honoring their own policies and the law that applies to them, including consumer protection and tax rules.</li>
      </ul>

      <h2 id="clients">5. Your clients and their information</h2>
      <p>If you&rsquo;re a Pro, your client list is yours, and so is the responsibility for it. When you add clients to SideKick, whether one at a time or by importing a spreadsheet, you confirm that:</p>
      <ul>
        <li>they are your own clients, or people who asked to hear from you, and not a purchased, rented or scraped list;</li>
        <li>you have their permission, or another lawful reason, to keep their details and to contact them about their appointments with you;</li>
        <li>you&rsquo;ll keep their details accurate, stop contacting anyone who asks you to, and honor requests to correct or delete their information; and</li>
        <li>you&rsquo;re responsible for the messages you send them yourself, including any message SideKick writes for you to send, such as &ldquo;I&rsquo;ve moved my booking&rdquo;, rebooking reminders and offers of an open time, whether by text, email or social media.</li>
      </ul>
      <p>
        SideKick stores and processes your clients&rsquo; information for you, to run your bookings, and not for our own marketing.
        Our <Link href="/privacy">Privacy Policy</Link> explains how.
      </p>

      <h2>6. Emails and text messages</h2>
      <p>
        <b>Emails.</b> SideKick sends booking emails (confirmations, reminders, changes and cancellations) to Clients who give an email,
        and to their Pro, on the Pro&rsquo;s behalf. We also send Pros account emails, such as sign-in links, plan and billing
        notices, and founding member codes.
      </p>
      <p>
        <b>Text messages (coming soon).</b> SideKick doesn&rsquo;t send text messages yet. When text reminders launch, they&rsquo;ll
        work like this: a Client who ticks the optional text box when booking agrees to get texts about their appointments
        with that Pro (confirmations, reminders and changes) sent on the Pro&rsquo;s behalf. Agreeing to texts is never required to book. These are appointment texts only, not marketing. Message frequency
        varies with your bookings. Message and data rates may apply. Reply STOP to opt out or HELP for help. Carriers aren&rsquo;t
        liable for delayed or undelivered messages. Pros may only use SideKick to text people about their own appointments, and
        only people who agreed to get them, and must follow the law that applies to text messaging. This paragraph is about texts SideKick
        sends, not texts Pros send themselves.
      </p>
      <p>
        <b>Texts Pros send themselves.</b> Rebooking reminders and &ldquo;Fill empty spots&rdquo; suggest which of a Pro&rsquo;s own past
        Clients to contact and write a draft. The Pro chooses whether to send it, from their own phone and number, and is the
        sender. Pros must follow the laws on calling and texting customers (in the U.S., these include the Telephone Consumer
        Protection Act, do-not-call rules and state law), text only between 8 AM and 9 PM in the Client&rsquo;s local time, and stop
        right away when someone asks. We don&rsquo;t promise that a suggested message is right for every Client or place.
      </p>

      <h2>7. Connected services</h2>
      <p>
        Pros can connect other services, such as Stripe or their own ManyChat account for Instagram messages. Those services are run
        by other companies under their own terms. You&rsquo;re responsible for your accounts with them and for following their rules,
        and SideKick isn&rsquo;t responsible for how they work.
      </p>

      <h2>8. Your content</h2>
      <p>
        You own what you put into SideKick: your business details, services, photos, client notes and so on.
        You give us permission to store, display and process that content only to run, improve and support the Service
        (for example, showing your photos on your booking page). You confirm you have the right to share it, including
        permission from anyone shown in photos you upload.
      </p>
      <p>
        <b>Products and add-ons.</b> When a Pro lists products or add-ons on their booking page, the Pro is the seller. The Pro
        sets prices, collects payment for products at the visit, and is responsible for any sales tax, product claims and
        returns. SideKick doesn&rsquo;t sell, ship or take payment for products and takes no cut.
      </p>
      <p id="reviews">
        <b>Reviews.</b> Only a Client whose appointment the Pro marked as done can review it, once per visit. A review must be your
        own honest experience. Don&rsquo;t post fake, paid-for or misleading reviews, private information about anyone, or
        hateful, harassing or explicit content. Reviews show with your first name and last initial, the service and the
        month. Pros may not offer anything in exchange for reviews, and may hide a review only for the reasons listed in the app
        (spam or fake, hateful or explicit, not about the service, or private info), not because it&rsquo;s negative. We may
        remove reviews that break these terms or the law. By posting, you let the Pro and SideKick show your review on the
        Pro&rsquo;s booking page.
      </p>
      <p>
        If you send us feedback or ideas, we may use them to improve SideKick without owing you anything for them.
      </p>

      <h2>9. Acceptable use</h2>
      <p>Don&rsquo;t use SideKick to:</p>
      <ul>
        <li>break the law, or book or offer illegal services;</li>
        <li>send spam or messages people didn&rsquo;t agree to receive;</li>
        <li>upload client lists you don&rsquo;t have permission to use;</li>
        <li>upload content that&rsquo;s infringing, hateful, sexually explicit or harassing;</li>
        <li>make fake bookings, impersonate someone, or collect other people&rsquo;s data without permission;</li>
        <li>store card numbers, health records, government ID numbers or other sensitive information in notes or other free-text fields;</li>
        <li>break, overload, scrape, or try to get around the security of the Service.</li>
      </ul>
      <p>We may remove content or suspend accounts that break these rules.</p>

      <h2>10. Changes to the Service</h2>
      <p>
        SideKick is new and growing. We may add, change or remove features, and some features (like text reminders) are marked
        &ldquo;coming soon&rdquo; until they&rsquo;re ready. If we remove something important from a paid plan, we&rsquo;ll tell
        you first.
      </p>

      <h2>11. Ending your account</h2>
      <p>
        You can stop using SideKick and cancel any time, and you can ask us to delete your account from Settings (&ldquo;Delete my
        account or data&rdquo;), with our <Link href="/privacy/request">privacy request form</Link>, or through Help &amp; support in the app. We may suspend or close an account that breaks these terms, doesn&rsquo;t pay, or creates risk for others, and
        we&rsquo;ll tell you when we reasonably can. Sections that by their nature should survive (like payment owed, your
        responsibility for your clients&rsquo; information, disclaimers and limits of liability) survive after an account ends.
      </p>

      <h2>12. Disclaimers</h2>
      <p>
        We work hard to keep SideKick running and accurate, but the Service is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo;
        To the fullest extent the law allows, we disclaim all warranties, express or implied, including merchantability,
        fitness for a particular purpose and non-infringement. We don&rsquo;t promise the Service will be uninterrupted or
        error-free, or that emails or texts will always arrive. Keep your own records of anything you can&rsquo;t afford to lose.
        We aren&rsquo;t responsible for the quality, safety or legality of services Pros provide or for anything that happens at an appointment.
      </p>

      <h2>13. Limit of liability</h2>
      <p>
        To the fullest extent the law allows, SideKick won&rsquo;t be liable for indirect, incidental, special, consequential
        or punitive damages, or for lost profits, revenue, data, bookings or business. Our total liability for any claim about the
        Service is limited to the greater of the amount you paid SideKick in the 12 months before the claim or $100.
      </p>

      <h2>14. Indemnity</h2>
      <p>
        If you&rsquo;re a Pro, you agree to defend and cover SideKick against claims, losses and costs arising from your
        services, your content, your client lists and messages to clients, your dealings with Clients, or your breaking these terms or the law.
      </p>

      <h2>15. Disputes</h2>
      <p>
        These terms are governed by the laws of the State of {LEGAL.state}, without regard to conflict-of-law rules.
        Before filing a claim, please contact us so we can try to fix it informally. Any lawsuit must be brought in the
        state or federal courts located in {LEGAL.county}, {LEGAL.state}, and you and SideKick agree to those courts&rsquo;
        jurisdiction. Either side may bring a qualifying claim in small claims court.
      </p>

      <h2>16. Changes to these terms</h2>
      <p>
        We may update these terms. If a change is significant, we&rsquo;ll tell Pros by email or in the app before it takes
        effect. The &ldquo;Last updated&rdquo; date at the top shows the latest version. Using SideKick after a change means you accept it.
      </p>

      <h2>17. Contact</h2>
      <ContactLines />
    </LegalPage>
  );
}
