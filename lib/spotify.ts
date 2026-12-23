import { SEARCH_TERMS, type Mood } from "./moods"

/** Spotify sends people back here after signing in. It has to match the address in the Spotify app's settings exactly. */
export const REDIRECT_URI =
  (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI) || "https://moodify-project-sable.vercel.app/"

export interface Preferences {
  favoriteArtists: string[]
  favoriteGenres: string[]
}

export interface Track {
  id: string
  uri: string
  name: string
  artists: string
  seconds: number
  url: string
  art?: { small: string; large: string } // the album cover
}

export interface User {
  id: string
  name: string
  picture?: string
}

/** How many of the favorites go into a playlist, from the front of each list. */
export const USED = { artists: 3, genres: 2 }

/** Spotify no longer accepts the sign-in, so the person has to connect again. */
export class SignedOut extends Error {}

export function signInUrl(clientId: string, state: string): string {
  return `https://accounts.spotify.com/authorize?${new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope: "playlist-modify-private user-top-read",
    state,
  })}`
}

async function spotify(token: string, path: string, body?: object) {
  const response = await fetch(`https://api.spotify.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  })
  if (response.status === 401) throw new SignedOut("Your Spotify sign-in has run out. Connect again to go on.")
  if (response.status === 403) throw new Error("Spotify did not allow this. The account may need to be added to the app's user list on Spotify.")
  if (response.status === 429) throw new Error("Spotify is busy. Wait a minute, then try again.")
  if (!response.ok) throw new Error("Spotify did not answer as expected. Try again.")
  return response.json()
}

export async function getUser(token: string): Promise<User> {
  const me = await spotify(token, "me")
  return { id: me.id, name: me.display_name || me.id, picture: me.images?.at(-1)?.url }
}

/** A starting point for the preferences: who the person listens to most. */
export async function getTopArtists(token: string): Promise<Preferences> {
  const { items } = await spotify(token, "me/top/artists?limit=10")
  return {
    favoriteArtists: items.slice(0, 5).map((artist: any) => artist.name),
    favoriteGenres: [...new Set<string>(items.flatMap((artist: any) => artist.genres ?? []))].slice(0, 5),
  }
}

/** Takes one from each list in turn, so every search has a say however many there are. */
function takeTurns<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length))
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1))).flat()
}

/** Up to 25 songs for a mood, or for two of them mixed, from the person's favorites as well when they gave any. */
export async function findTracks(token: string, moods: Mood[], preferences: Preferences | null): Promise<Track[]> {
  const terms = takeTurns(moods.map((mood) => SEARCH_TERMS[mood].slice(0, moods.length > 1 ? 2 : 3)))
  const quoted = (words: string) => `"${words.replaceAll('"', "")}"`
  const queries = [
    ...terms,
    ...(preferences?.favoriteArtists ?? []).slice(0, USED.artists).map((artist) => `artist:${quoted(artist)}`),
    ...(preferences?.favoriteGenres ?? []).slice(0, USED.genres).map((genre) => `${terms[0]} genre:${quoted(genre.toLowerCase())}`),
  ]
  // All at once. One search that fails only leaves its own songs out; if none works, say why.
  const results = await Promise.allSettled(
    queries.map((q) => spotify(token, `search?${new URLSearchParams({ q, type: "track", limit: "10" })}`)), // 10 is the most Spotify gives
  )
  const refused = results.flatMap((result) => (result.status === "rejected" ? [result.reason] : []))
  const signedOut = refused.find((reason) => reason instanceof SignedOut)
  if (signedOut || refused.length === results.length) throw signedOut ?? refused[0]

  const found = takeTurns(results.map((result) => (result.status === "fulfilled" ? result.value.tracks.items.filter(Boolean) : [])))
  const once = new Map<string, any>(found.map((track: any) => [track.id, track]))
  return [...once.values()].slice(0, 25).map((track) => ({
    id: track.id,
    uri: track.uri,
    name: track.name,
    artists: track.artists.map((artist: any) => artist.name).join(", "),
    seconds: Math.floor(track.duration_ms / 1000),
    url: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`,
    ...(track.album?.images?.length && { art: { small: track.album.images.at(-1).url, large: track.album.images.at(-2)?.url ?? track.album.images[0].url } }),
  }))
}

/** Playlists for a mood on Spotify itself, for someone who has not connected. */
export const searchPage = (mood: Mood) => `https://open.spotify.com/search/${encodeURIComponent(SEARCH_TERMS[mood].slice(0, 2).join(" "))}/playlists`

/** Makes a private playlist in the person's account and returns its address. */
export async function createPlaylist(token: string, name: string, description: string, tracks: Track[]): Promise<string> {
  const playlist = await spotify(token, "me/playlists", { name, description, public: false })
  await spotify(token, `playlists/${playlist.id}/items`, { uris: tracks.map((track) => track.uri) })
  return playlist.external_urls?.spotify ?? `https://open.spotify.com/playlist/${playlist.id}`
}
