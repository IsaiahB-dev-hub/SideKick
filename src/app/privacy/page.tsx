import Link from "next/link";
import type { Metadata } from "next";
import { ContactLines, LegalPage } from "@/components/LegalPage";
import { companyName } from "@/lib/legal";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what information {companyName()} (&ldquo;SideKick,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo;) collects,
        how we use it, and the choices you have. It applies to the SideKick website, app and booking pages. It works together
        with our <Link href="/terms">Terms of Service</Link>.
      </p>
      <p>
        <b>The short version:</b> we collect what&rsquo;s needed to run bookings, we don&rsquo;t sell personal information,
        we don&rsquo;t use it for advertising, and card details are handled by Stripe, not stored by us.
      </p>

      <h2>1. Information we collect</h2>
      <p><b>From Pros</b> (barbers, stylists, nail techs, lash artists, salon and shop owners, other appointment-based businesses, and their team):</p>
      <ul>
        <li>Account details: name, email, and password (stored encrypted by our login provider; we can&rsquo;t see it).</li>
        <li>Business details: business name, booking link, city, phone, services, prices, hours, policies, profile and work photos.</li>
        <li>Team details for shops: team members&rsquo; names, emails, photos and, if the shop tracks it, rent or commission settings.</li>
        <li>Billing: your plan, subscription status, and any promo or founding member code. Card details are entered directly with Stripe; we never see or store full card numbers.</li>
        <li>Payments setup: an ID for your Stripe connected account and its status. Stripe collects the identity and bank details it needs directly from you.</li>
        <li>Founding member and early list details: whether and when you claimed a spot.</li>
        <li>Support messages: what you send us through Help &amp; support, with the topic and your account email, so we can answer.</li>
      </ul>
      <p><b>From Clients</b> (people who book):</p>
      <ul>
        <li>Name, mobile number, and email if given.</li>
        <li>Appointment details: the service, date, time, the note you leave for your Pro, and booking history with that Pro.</li>
        <li>Payment status for deposits or saved cards. Card details go directly to Stripe.</li>
        <li>Add-ons and products you pick when booking, and any review you choose to leave after a visit.</li>
      </ul>
      <p>
        <b>Added by Pros about their Clients:</b> client names, phone numbers, emails and notes that a Pro types in or imports from a
        spreadsheet (for example, a list downloaded from another booking app), plus private notes, visit history and spending totals,
        kept so the Pro can serve their clients.
      </p>
      <p>
        <b>Automatically:</b> basic technical data our hosting providers log when you use the Service (such as IP address,
        browser type and pages requested), used for security and fixing problems. We use only the cookies the Service needs to
        work (see <a href="#cookies">Cookies</a> below). We don&rsquo;t use advertising cookies, analytics trackers or ad pixels.
      </p>

      <h2>2. How we use information</h2>
      <ul>
        <li>To run the Service: show booking pages, make and change appointments, prevent double booking, and send booking emails (confirmations, reminders, changes and cancellations).</li>
        <li>To process subscriptions, deposits and no-show fees through Stripe.</li>
        <li>To answer support messages, keep the Service secure, prevent fraud and abuse, and fix problems.</li>
        <li>After a visit is marked done, to email the Client one request to review it (only if they left an email).</li>
        <li>To send Pros account emails, such as sign-in links, plan and billing notices, and founding member codes.</li>
        <li>To improve SideKick using overall usage patterns.</li>
        <li>To follow the law and enforce our terms.</li>
      </ul>
      <p>
        Pros can also use SideKick to see which of their own past Clients may be due for another visit, and to draft a text that the
        Pro sends from their own phone. We keep the date a Pro opened a draft for a Client, and whether the Client asked not to be
        contacted this way. To stop these texts, tell your Pro.
      </p>
      <p>We don&rsquo;t use Clients&rsquo; information to market SideKick or anything else to them.</p>

      <h2>3. Who we share it with</h2>
      <p>We don&rsquo;t sell or rent personal information, and we don&rsquo;t share it for other companies&rsquo; advertising. We share it only:</p>
      <ul>
        <li><b>With the Pro you book.</b> When you book, your details and appointment go to that Pro (and, in a shop, the shop owner) so they can serve you.</li>
        <li><b>Reviews are public.</b> If you review a visit, your rating, words, first name and last initial, the service and the month show on that Pro&rsquo;s booking page, and the Pro can reply. To have a review removed, contact us.</li>
        <li>
          <b>With service providers</b> who run parts of SideKick for us under contract, and who may use the data only to provide their services to us:
          <ul>
            <li>Supabase: database, file storage and sign-in;</li>
            <li>Vercel: website hosting;</li>
            <li>Stripe: subscriptions and Client payments;</li>
            <li>Resend: sending emails;</li>
            <li>once text reminders launch, a text message delivery provider.</li>
          </ul>
        </li>
        <li><b>With services a Pro connects.</b> If a Pro links their own account with another service (for example ManyChat for Instagram messages, or their Stripe account), information flows to that service under the Pro&rsquo;s account and that service&rsquo;s privacy policy.</li>
        <li><b>For legal reasons:</b> when required by law, to protect someone&rsquo;s safety, or to protect SideKick&rsquo;s rights.</li>
        <li><b>In a business transfer,</b> such as a merger or sale, subject to this policy.</li>
      </ul>

      <h2>4. Text messages (coming soon)</h2>
      <p>
        SideKick doesn&rsquo;t send text messages yet. When text reminders launch, if you tick the optional text box when booking,
        we&rsquo;ll use your mobile number to send texts about your appointments (confirmations, reminders and changes) on your Pro&rsquo;s behalf. They&rsquo;re
        not marketing. Reply STOP to opt out at any time, or HELP for help. Message and data rates may apply.
        <b> We don&rsquo;t share or sell mobile numbers or text message opt-in information to third parties or affiliates for marketing or promotional purposes.</b>{" "}
        Numbers will be shared only with the provider that delivers the messages.
      </p>

      <h2>5. Pros and their clients&rsquo; information</h2>
      <p>
        Each Pro decides how they use their clients&rsquo; information and is responsible for having permission to keep and use it,
        including any list they import. SideKick stores and processes that information for the Pro, as their service provider. If
        you&rsquo;re a Client and want a Pro to update or delete your information, you can ask them directly, or send us a{" "}
        <Link href="/privacy/request">privacy request</Link> and we&rsquo;ll pass it on and help.
      </p>

      <h2>6. How long we keep it</h2>
      <ul>
        <li>We keep information while an account is active and as long as needed to provide the Service.</li>
        <li>Pros can delete a client who has no visits on record. Clients with past visits stay in the Pro&rsquo;s history so their records add up; a Pro can ask us to remove one.</li>
        <li>When a Pro closes their account, we delete or de-identify their business and client data within a reasonable time, except what we must keep for legal, tax, fraud-prevention or dispute reasons.</li>
        <li>Support messages are kept as long as needed to help and to keep a record of what was asked.</li>
        <li>Payment records are also kept by Stripe under its own policies, and backups roll off on our providers&rsquo; normal schedule.</li>
      </ul>

      <h2>7. Security</h2>
      <p>
        We use reasonable safeguards, including encrypted connections, access controls that keep each business&rsquo;s data
        separate, and trusted providers. No system is perfectly secure, so we can&rsquo;t guarantee absolute security. Please
        don&rsquo;t put card numbers or other sensitive details in notes. If a breach affects your information, we&rsquo;ll notify
        you as the law requires.
      </p>

      <h2>8. Your choices and rights</h2>
      <ul>
        <li>Pros can view and edit most of their information in the app, and can ask us to delete their account.</li>
        <li>Anyone can ask us to access, correct or delete their personal information, or ask a question about it, with our <Link href="/privacy/request">privacy request form</Link> (no account needed) or the contact details below. We&rsquo;ll confirm the request comes from you, usually by replying to your email, and respond within the time the law requires.</li>
        <li>Pros can close their account from Settings, under &ldquo;Delete my account or data.&rdquo;</li>
        <li>Depending on where you live, you may have extra rights under state privacy laws. We won&rsquo;t treat you differently for using them.</li>
      </ul>

      <h2>9. Children</h2>
      <p>
        SideKick isn&rsquo;t meant for children under 13, and Pro accounts are for adults 18 and over. We don&rsquo;t knowingly
        collect information from children under 13. If a parent or guardian books for a child, the parent&rsquo;s details are used.
        If you think a child has given us information, contact us and we&rsquo;ll delete it.
      </p>

      <h2>10. Where data is stored</h2>
      <p>SideKick is run from the United States, and information is stored and processed in the United States.</p>

      <h2 id="cookies">11. Cookies</h2>
      <p>SideKick uses only cookies and browser storage that the Service needs to work:</p>
      <ul>
        <li><b>Sign-in cookies</b> (set by our login provider, Supabase) keep Pros signed in. Without them you can&rsquo;t use the app.</li>
        <li><b>A banner cookie</b> remembers when a Pro closes the founding member banner, so it stays closed.</li>
        <li><b>Browser storage</b> remembers your light or dark mode choice. It stays on your device.</li>
        <li><b>Stripe</b> sets its own cookies on its checkout and payment pages to process payments and prevent fraud, under{" "}
          <a href="https://stripe.com/privacy" target="_blank" rel="noreferrer">Stripe&rsquo;s privacy policy</a>.</li>
      </ul>
      <p>
        We don&rsquo;t use analytics, advertising or tracking cookies, and we don&rsquo;t let other companies track you across sites
        through SideKick. If we ever add them, we&rsquo;ll update this policy first and ask for your consent where the law requires.
        You can clear or block cookies in your browser settings, but you&rsquo;ll need to sign in again and some parts won&rsquo;t work.
      </p>

      <h2>12. Changes</h2>
      <p>
        We may update this policy. If a change is significant, we&rsquo;ll tell Pros by email or in the app before it takes effect.
        The &ldquo;Last updated&rdquo; date at the top shows the latest version.
      </p>

      <h2>13. Contact</h2>
      <p>Questions or requests about your privacy:</p>
      <ContactLines />
    </LegalPage>
  );
}
