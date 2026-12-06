// Ready-made "I moved my booking" messages a pro sends clients when they switch to SideKick.

export type SwitchMessage = { id: string; title: string; hint: string; text: string; sms?: boolean };

export function switchMessages({ pro, shop, link }: { pro: string; shop: string; link: string }): SwitchMessage[] {
  const first = pro.trim().split(/\s+/)[0] || shop.trim() || "me";
  const at = shop.trim() && shop.trim() !== pro.trim() ? ` at ${shop.trim()}` : "";
  const bare = link.replace(/^https?:\/\//, "");
  return [
    {
      id: "text",
      sms: true,
      title: "Text message",
      hint: "Send it to your regulars, one by one or as a group text.",
      text: `Hey! It's ${first}${at}. I've moved my booking to a new link 🙌\n\nBook your next appointment here: ${link}\n\nYou can see my open times and book in seconds. Save this link so it's easy to find next time!`,
    },
    {
      id: "post",
      title: "Instagram or Facebook post",
      hint: "Post it, then pin it to the top of your profile. Put the link in your bio first.",
      text: `📣 New way to book with me!\n\nI've moved my bookings to one simple link. Pick your service, see my open times and lock in your spot in under a minute.\n\n👉 Tap the link in my bio (${bare})\n\nSame ${first}, easier booking. Appointments you already have with me stay the same. See you soon! ✨`,
    },
    {
      id: "story",
      title: "Instagram story",
      hint: "Add a Link sticker with your booking link on top of this.",
      text: `NEW BOOKING LINK 👇\nBook with ${first} in seconds\n${bare}`,
    },
  ];
}
