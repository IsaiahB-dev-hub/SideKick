// Tells iPhones which sidekickbooking.com links open in the SideKick app instead of Safari:
// only the pro side (/app, sign-in links, team invites). Clients' booking pages always stay in Safari.
// Needs APPLE_TEAM_ID (10 characters, from developer.apple.com > Membership) in Vercel.

export const dynamic = "force-dynamic";

export function GET() {
  const team = (process.env.APPLE_TEAM_ID ?? "").trim();
  const bundle = process.env.APNS_BUNDLE_ID || "com.sidekickbooking.app";
  if (!/^[A-Z0-9]{10}$/.test(team)) return new Response("Not found", { status: 404 });
  const body = {
    applinks: {
      details: [
        {
          appIDs: [`${team}.${bundle}`],
          components: [
            { "/": "/app", comment: "Pro app home" },
            { "/": "/app/*", comment: "Pro app pages" },
            { "/": "/auth/*", comment: "Sign-in and confirm links" },
            { "/": "/join/*", comment: "Team invites" },
            { "/": "/reset-password", comment: "Password reset" },
          ],
        },
      ],
    },
  };
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
