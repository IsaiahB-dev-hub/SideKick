import Link from "next/link";
import type { Metadata } from "next";
import { ContactLines, LegalPage } from "@/components/LegalPage";
import { companyName } from "@/lib/legal";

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
        and card details are handled by Stripe, not stored by us.
      </p>

      <h2>1. Information we collect</h2>
      <p><b>From Pros</b> (barbers, stylists, nail techs, lash artists, salon and shop owners and their team):</p>
      <ul>
        <li>Account details: name, email, password (stored encrypted by our login provider).</li>
        <li>Business details: business name, booking link, city, phone, services, prices, hours, policies, profile and work photos.</li>
        <li>Team details for shops: team members&rsquo; names, photos and, if the shop tracks it, rent or commission settings.</li>
        <li>Billing: your plan and subscription status. Card details are entered directly with Stripe; we never see or store full card numbers.</li>
        <li>Payments setup: an ID for your Stripe connected account and its status. Stripe collects the identity and bank details it needs directly from you.</li>
      </ul>
      <p><b>From Clients</b> (people who book):</p>
      <ul>
        <li>Name, mobile number, and email if given.</li>
        <li>Appointment details: the service, date, time, the note you leave for your Pro, and booking history with that Pro.</li>
        <li>Payment status for deposits or saved cards. Card details go directly to Stripe.</li>
      </ul>
      <p><b>Added by Pros about their Clients:</b> private notes, visit history and spending totals, kept so the Pro can serve their clients.</p>
      <p>
        <b>Automatically:</b> basic technical data our hosting providers log when you use the Service (such as IP address,
        browser type and pages requested), used for security and fixing problems. We use cookies only to keep you signed in, and
        your browser&rsquo;s local storage to remember settings like light or dark mode. We don&rsquo;t use advertising cookies.
      </p>

      <h2>2. How we use information</h2>
      <ul>
        <li>To run the Service: show booking pages, make and change appointments, prevent double booking, and send confirmations and reminders.</li>
        <li>To process subscriptions, deposits and no-show fees through Stripe.</li>
        <li>To provide support, keep the Service secure, prevent fraud and abuse, and fix problems.</li>
        <li>To send Pros important account and service notices.</li>
        <li>To improve SideKick using overall usage patterns.</li>
        <li>To follow the law and enforce our terms.</li>
      </ul>

      <h2>3. Who we share it with</h2>
      <p>We don&rsquo;t sell or rent personal information, and we don&rsquo;t share it for other companies&rsquo; advertising. We share it only:</p>
      <ul>
        <li><b>With the Pro you book.</b> When you book, your details and appointment go to that Pro (and, in a shop, the shop owner) so they can serve you.</li>
        <li><b>With service providers</b> who run parts of SideKick for us under contract: hosting and database (Vercel, Supabase), payments (Stripe), and text message and email delivery providers (such as Twilio). They may use the data only to provide their services to us.</li>
        <li><b>With services a Pro connects.</b> If a Pro links their own account with another service (for example ManyChat for Instagram messages), information flows to that service under the Pro&rsquo;s account and that service&rsquo;s privacy policy.</li>
        <li><b>For legal reasons:</b> when required by law, to protect someone&rsquo;s safety, or to protect SideKick&rsquo;s rights.</li>
        <li><b>In a business transfer,</b> such as a merger or sale, subject to this policy.</li>
      </ul>

      <h2>4. Text messages</h2>
      <p>
        If you give your mobile number when booking, we use it to send appointment texts on your Pro&rsquo;s behalf.
        Reply STOP to opt out at any time, or HELP for help. Message and data rates may apply.
        <b> We don&rsquo;t share or sell mobile numbers or text message opt-in information to third parties or affiliates for marketing or promotional purposes.</b>{" "}
        Numbers are shared only with the providers that deliver the messages.
      </p>

      <h2>5. Pros and their clients&rsquo; information</h2>
      <p>
        Each Pro decides how they use their clients&rsquo; information and is responsible for using it lawfully. SideKick
        stores and processes it for them. If you&rsquo;re a Client and want a Pro to update or delete your information,
        you can ask them directly or contact us and we&rsquo;ll help.
      </p>

      <h2>6. How long we keep it</h2>
      <p>
        We keep information while an account is active and as long as needed to provide the Service. When a Pro closes their
        account, we delete or de-identify their business and client data within a reasonable time, except what we must keep
        for legal, tax, fraud-prevention or dispute reasons. Payment records are also kept by Stripe under its own policies.
      </p>

      <h2>7. Security</h2>
      <p>
        We use reasonable safeguards, including encrypted connections, access controls that keep each business&rsquo;s data
        separate, and trusted providers. No system is perfectly secure, so we can&rsquo;t guarantee absolute security. If a
        breach affects your information, we&rsquo;ll notify you as the law requires.
      </p>

      <h2>8. Your choices and rights</h2>
      <ul>
        <li>Pros can view and edit most of their information in the app, and can ask us to delete their account.</li>
        <li>Anyone can ask us to access, correct or delete their personal information, or ask a question about it, using the contact details below. We&rsquo;ll verify the request and respond within the time the law requires.</li>
        <li>Depending on where you live, you may have extra rights under state privacy laws. We won&rsquo;t treat you differently for using them.</li>
      </ul>

      <h2>9. Children</h2>
      <p>
        SideKick isn&rsquo;t meant for children under 13, and Pro accounts are for adults 18 and over. We don&rsquo;t knowingly
        collect information from children under 13. If a parent or guardian books for a child, the parent&rsquo;s details are used.
        If you think a child has given us information, contact us and we&rsquo;ll delete it.
      </p>

      <h2>10. Where data is stored</h2>
      <p>SideKick is run from the United States and information is stored and processed in the United States.</p>

      <h2>11. Changes</h2>
      <p>
        We may update this policy. If a change is significant, we&rsquo;ll tell Pros by email or in the app before it takes effect.
        The date at the top shows the latest version.
      </p>

      <h2>12. Contact</h2>
      <p>Questions or requests about your privacy:</p>
      <ContactLines />
    </LegalPage>
  );
}
