import { MOODS, type Mood } from "./moods"
import { getTopArtists, getUser, REDIRECT_URI, signInUrl, type Preferences, type User } from "./spotify"

export interface Session {
  token: string
  expires: number
  user: User
}

export interface Made {
  url: string
  name: string
  mood: string
  count: number
  date: string // YYYY-MM-DD
}

/** A mood the person had, for the row of colours under Saved. */
export interface Felt {
  mood: Mood
  date: string // YYYY-MM-DD, in the person's own time zone
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null")
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage is full or turned off: the app still works, it only forgets on the next visit.
  }
}

export const readPreferences = () => read<Preferences>("moodify-preferences")
export const writePreferences = (preferences: Preferences) => write("moodify-preferences", preferences)
export const readMade = () => read<Made[]>("moodify-playlists") ?? []
export const writeMade = (made: Made[]) => write("moodify-playlists", made)

export const readFelt = () => {
  const felt = read<Felt[]>("moodify-moods")
  return Array.isArray(felt) ? felt.filter((one) => MOODS.includes(one?.mood) && typeof one.date === "string") : []
}
export const writeFelt = (felt: Felt[]) => write("moodify-moods", felt)

/** The moods with this one added, newest first. The same mood twice in a day counts once. */
export function feel(felt: Felt[], mood: Mood, now = new Date()): Felt[] {
  const two = (n: number) => String(n).padStart(2, "0")
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  return [{ mood, date }, ...felt.filter((one) => one.mood !== mood || one.date !== date)].slice(0, 28)
}

/** What is on the page, kept while this tab is open: signing in leaves the page and comes back. */
export function readOpen<T>(): T | null {
  try {
    return JSON.parse(sessionStorage.getItem("moodify-open") ?? "null")
  } catch {
    return null
  }
}

export function writeOpen(open: unknown) {
  try {
    sessionStorage.setItem("moodify-open", JSON.stringify(open))
  } catch {
    // The same as above: only a reload would lose it.
  }
}

export function readSession(): Session | null {
  const session = read<Session>("moodify-session")
  if (session && session.expires > Date.now()) return session
  signOut()
  return null
}

export function signOut() {
  // The last two were left by the first version of the app.
  for (const key of ["moodify-session", "spotify_access_token", "spotify_user_data"]) localStorage.removeItem(key)
}

export function signIn() {
  const state = crypto.randomUUID()
  sessionStorage.setItem("moodify-state", state)
  window.location.href = signInUrl(process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID!, state)
}

/** Finishes a sign-in when Spotify has just sent the person back; null on any other visit. */
export async function finishSignIn(): Promise<{ session: Session; preferences: Preferences | null } | null> {
  const back = new URLSearchParams(window.location.search)
  const code = back.get("code")
  const refused = back.get("error")
  if (!code && !refused) return null
  window.history.replaceState({}, "", window.location.pathname) // the code works once, so a reload must not send it again
  if (refused) throw new Error(refused === "access_denied" ? "You did not connect Spotify. Connect it to make playlists." : "Spotify could not sign you in. Try again.")

  const expected = sessionStorage.getItem("moodify-state")
  sessionStorage.removeItem("moodify-state")
  if (!expected || back.get("state") !== expected) throw new Error("That sign-in did not start here. Connect Spotify again.")

  const response = await fetch("/api/spotify/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  })
  const answer = await response.json().catch(() => ({}))
  if (!answer.access_token) throw new Error(`${answer.error ?? "Spotify could not sign you in."} Connect Spotify again.`)

  const token: string = answer.access_token
  const [user, top] = await Promise.all([getUser(token), readPreferences() ? null : getTopArtists(token).catch(() => null)])
  const session = { token, expires: Date.now() + (answer.expires_in - 60) * 1000, user }
  write("moodify-session", session)
  if (top) writePreferences(top)
  return { session, preferences: top }
}

/** Signing in ends at this one address, so it cannot work from a preview copy of the app. */
export const canSignIn = () => !!process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID && window.location.origin === new URL(REDIRECT_URI).origin
