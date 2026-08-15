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
      body: JSON.stringify({ ttl: 300, ttl_seconds: 300 }),
    });
    const json = (await res.json()) as { access_token?: string; expires_in?: number; err_msg?: string };
    if (!res.ok || !json.access_token) {
      return NextResponse.json(
        {
          configured: true,
          live: false,
          note: json.err_msg ?? "Deepgram token grant failed. Voice Agent needs a valid key.",
        },
        { status: 200 },
      );
    }
    return NextResponse.json({
      configured: true,
      live: true,
      access_token: json.access_token,
      expires_in: json.expires_in ?? 300,
    });
  } catch {
    return NextResponse.json({
      configured: true,
      live: false,
      note: "Deepgram unreachable.",
    });
  }
}
