export type MailResult = {
  mailed: boolean;
  via: "resend" | "mailto";
  mailto: string;
  note: string;
};

export function mailtoHref(to: string, subject: string, body: string) {
  const q = new URLSearchParams({ subject, body });
  return `mailto:${to}?${q.toString()}`;
}

export async function sendMail(to: string, subject: string, body: string): Promise<MailResult> {
  const mailto = mailtoHref(to, subject, body);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM ?? "Private Dining Finder <onboarding@resend.dev>";

  if (key) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [to], subject, text: body }),
      });
      const errText = await res.text().catch(() => "");
      if (res.ok) {
        let resendId = "";
        try {
          resendId = (JSON.parse(errText) as { id?: string }).id ?? "";
        } catch {
          /* Resend sometimes returns an empty body */
        }
        return {
          mailed: true,
          via: "resend",
          mailto,
          note: `Sent to ${to}${resendId ? ` (Resend ${resendId})` : ""}. Check inbox and spam. This is an inquiry copy, not a booking.`,
        };
      }
      return {
        mailed: false,
        via: "mailto",
        mailto,
        note: `Resend did not send (${res.status}). ${errText.slice(0, 220) || "Check the key and that this inbox is allowed on the free tier."}`,
      };
    } catch {
      /* fall through to mailto */
    }
  }

  return {
    mailed: false,
    via: "mailto",
    mailto,
    note: "No mail API key — your mail app will open with the inquiry filled in. Tap Send. Or add a free Resend key to .env.local for one-tap send.",
  };
}
