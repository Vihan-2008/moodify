import { NextResponse } from "next/server"
import { REDIRECT_URI } from "@/lib/spotify"

/** Swaps the code Spotify sent back for a sign-in. It happens here because the app's secret must never reach the browser. */
export async function POST(request: Request) {
  const id = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID
  const secret = process.env.SPOTIFY_CLIENT_SECRET
  if (!id || !secret) {
    console.error("The Spotify client ID or secret is not set")
    return NextResponse.json({ error: "Moodify is not connected to Spotify yet." }, { status: 500 })
  }

  const { code } = await request.json().catch(() => ({}))
  if (typeof code !== "string" || !code) return NextResponse.json({ error: "Spotify's code is missing." }, { status: 400 })

  try {
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT_URI }),
    })
    const answer = await response.json()
    if (response.ok) return NextResponse.json({ access_token: answer.access_token, expires_in: answer.expires_in })
    console.error("Spotify refused the sign-in:", answer.error)
    const expired = answer.error === "invalid_grant"
    return NextResponse.json({ error: expired ? "That sign-in took too long or was already used." : "Spotify refused the sign-in." }, { status: expired ? 400 : 502 })
  } catch {
    return NextResponse.json({ error: "Spotify could not be reached." }, { status: 502 })
  }
}
