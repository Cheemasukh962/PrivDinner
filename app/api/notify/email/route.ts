import { NextResponse } from "next/server";
import { sendMail } from "@/lib/email";

export async function POST(req: Request) {
  const body = (await req.json()) as { to?: string; subject?: string; body?: string };
  const to = body.to?.trim();
  const subject = body.subject?.trim();
  const text = body.body?.trim();
  if (!to || !subject || !text) {
    return NextResponse.json({ error: "to, subject, and body are required" }, { status: 400 });
  }
  if (/\b(reservation confirmed|booking confirmed|we booked|you're booked)\b/i.test(`${subject}\n${text}`)) {
    return NextResponse.json({ error: "Copy violated hold-only rule" }, { status: 400 });
  }
  const mail = await sendMail(to, subject, text);
  return NextResponse.json(mail);
}