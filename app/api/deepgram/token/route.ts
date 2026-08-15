import { NextResponse } from "next/server";

export async function GET() {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "DEEPGRAM_API_KEY is not set. Add it to .env.local." },
      { status: 503 },
    );
  }

  try {
    const res = await fetch("https://api.deepgram.com/v1/auth/grant", {
      method: "POST",
      headers: {
        Authorization: `Token ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl_seconds: 60 }),
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          configured: true,
          live: false,
          note: "Deepgram key is present. Token grant failed — voice wiring is Phase 3. Search works without it.",
        },
        { status: 200 },
      );
    }
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    return NextResponse.json({
      configured: true,
      live: true,
      access_token: json.access_token,
      expires_in: json.expires_in ?? 60,
    });
  } catch {
    return NextResponse.json({
      configured: true,
      live: false,
      note: "Deepgram unreachable. Voice is Phase 3.",
    });
  }
}
