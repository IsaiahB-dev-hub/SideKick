import Link from "next/link";
import type { Metadata } from "next";
import { ContactLines, LegalPage } from "@/components/LegalPage";
import { LEGAL, companyName } from "@/lib/legal";
import { dayLabel, FOUNDER_DEADLINE, FOUNDER_DISCOUNT_PCT, FOUNDER_GRACE_DAYS, FOUNDER_PLAN_NAMES, FOUNDING_SPOTS } from "@/lib/founders";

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
        <li><b>Pros</b> are the barbers, stylists, nail techs, lash artists, salon and shop owners and other beauty and service providers who sign up for SideKick to take bookings.</li>
        <li><b>Clients</b> are the people who book appointments with Pros through a SideKick booking page.</li>
        <li>SideKick provides software only. We are not a party to the appointment between a Pro and a Client, we don&rsquo;t provide the services being booked, and we don&rsquo;t employ or supervise Pros.</li>
      </ul>

      <h2>2. Accounts</h2>
      <p>
        You must be at least 18 to create a Pro account. Give us accurate information, keep your password private,
        and tell us right away if you think someone else has used your account. You&rsquo;re responsible for what
        happens under your account, including anything done by team members you invite to a shop.
      </p>

      <h2>3. Plans and billing for Pros</h2>
      <ul>
        <li>Paid plans are billed in advance, monthly or yearly, through Stripe. Prices are shown on our pricing page at the time you subscribe. Shop plans include a set number of chairs (or stations) and charge for each extra one.</li>
        <li>Your plan renews automatically until you cancel. You can cancel any time; you keep access until the end of the period you already paid for. Except where the law requires otherwise, payments are non-refundable and we don&rsquo;t give credits for partial periods.</li>
        <li>We may change prices with at least 30 days&rsquo; notice. A new price applies from your next billing period after the notice.</li>
        <li>Plans that include text messages include a monthly amount per chair (or station). Use above that amount may carry a small extra charge, shown before it applies.</li>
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

      <h2>4. Payments between Clients and Pros</h2>
      <ul>
        <li>Deposits, no-show fees and other Client payments are processed by Stripe and go directly to the Pro&rsquo;s own Stripe account. SideKick doesn&rsquo;t hold, receive or control that money and doesn&rsquo;t add a booking fee.</li>
        <li>Pros must accept Stripe&rsquo;s terms, including the <a href="https://stripe.com/connect-account/legal">Stripe Connected Account Agreement</a>, to accept payments. Stripe&rsquo;s fees, payouts, refunds and disputes are handled under those terms and in the Pro&rsquo;s Stripe account.</li>
        <li>Each Pro sets their own prices, deposit amounts, cancellation rules and no-show fees, and shows them on their booking page. By booking, a Client agrees to that Pro&rsquo;s policy, including letting the Pro charge a saved card if the policy allows it.</li>
        <li>Questions about a charge, refund or the service itself go to the Pro first. Pros are responsible for honoring their own policies and the law that applies to them, including consumer protection and tax rules.</li>
      </ul>

      <h2>5. Text messages</h2>
      <p>
        When a Client books, they agree to get appointment texts (confirmations, reminders and changes) sent on the Pro&rsquo;s behalf.
        Message frequency varies with your bookings. Message and data rates may apply. Reply STOP to opt out or HELP for help.
        Carriers aren&rsquo;t liable for delayed or undelivered messages. Pros may only use SideKick to text people about
        their own appointments and must follow the law that applies to text messaging.
      </p>

      <h2>6. Connected services</h2>
      <p>
        Pros can connect other services, such as Stripe or their own ManyChat account. Those services are run by other companies under their own terms.
        You&rsquo;re responsible for your accounts with them, and SideKick isn&rsquo;t responsible for how they work.
      </p>

      <h2>7. Your content</h2>
      <p>
        You own what you put into SideKick: your business details, services, photos, client notes and so on.
        You give us permission to store, display and process that content only to run, improve and support the Service
        (for example, showing your photos on your booking page). You confirm you have the right to share it, including
        permission from anyone shown in photos you upload.
      </p>

      <h2>8. Acceptable use</h2>
      <p>Don&rsquo;t use SideKick to:</p>
      <ul>
        <li>break the law, or book or offer illegal services;</li>
        <li>send spam or messages people didn&rsquo;t agree to receive;</li>
        <li>upload content that&rsquo;s infringing, hateful, sexually explicit or harassing;</li>
        <li>make fake bookings, impersonate someone, or collect other people&rsquo;s data without permission;</li>
        <li>break, overload, scrape, or try to get around the security of the Service.</li>
      </ul>
      <p>We may remove content or suspend accounts that break these rules.</p>

      <h2>9. Ending your account</h2>
      <p>
        You can stop using SideKick and cancel any time. We may suspend or close an account that breaks these terms,
        doesn&rsquo;t pay, or creates risk for others, and we&rsquo;ll tell you when we reasonably can. Sections that by
        their nature should survive (like payment owed, disclaimers and limits of liability) survive after an account ends.
      </p>

      <h2>10. Disclaimers</h2>
      <p>
        We work hard to keep SideKick running and accurate, but the Service is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo;
        To the fullest extent the law allows, we disclaim all warranties, express or implied, including merchantability,
        fitness for a particular purpose and non-infringement. We don&rsquo;t promise the Service will be uninterrupted or
        error-free, or that texts or emails will always arrive. We aren&rsquo;t responsible for the quality, safety or
        legality of services Pros provide or for anything that happens at an appointment.
      </p>

      <h2>11. Limit of liability</h2>
      <p>
        To the fullest extent the law allows, SideKick won&rsquo;t be liable for indirect, incidental, special, consequential
        or punitive damages, or for lost profits, revenue, data or business. Our total liability for any claim about the
        Service is limited to the greater of the amount you paid SideKick in the 12 months before the claim or $100.
      </p>

      <h2>12. Indemnity</h2>
      <p>
        If you&rsquo;re a Pro, you agree to defend and cover SideKick against claims, losses and costs arising from your
        services, your content, your dealings with Clients, or your breaking these terms or the law.
      </p>

      <h2>13. Disputes</h2>
      <p>
        These terms are governed by the laws of the State of {LEGAL.state}, without regard to conflict-of-law rules.
        Before filing a claim, please contact us so we can try to fix it informally. Any lawsuit must be brought in the
        state or federal courts located in {LEGAL.county}, {LEGAL.state}, and you and SideKick agree to those courts&rsquo;
        jurisdiction. Either side may bring a qualifying claim in small claims court.
      </p>

      <h2>14. Changes</h2>
      <p>
        We may update these terms. If a change is significant, we&rsquo;ll tell Pros by email or in the app before it takes
        effect. The date at the top shows the latest version. Using SideKick after a change means you accept it.
      </p>

      <h2>15. Contact</h2>
      <ContactLines />
    </LegalPage>
  );
}
