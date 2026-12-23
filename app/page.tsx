"use client"

import { useEffect, useRef, useState } from "react"
import * as Tabs from "@radix-ui/react-tabs"
import { ExternalLink } from "lucide-react"
import { MoodArt } from "@/components/mood-art"
import { UserPreferences } from "@/components/user-preferences"
import { detectMoods, MOODS, type Mood } from "@/lib/moods"
import { canSignIn, finishSignIn, readMade, readOpen, readPreferences, readSession, signIn, signOut, writeMade, writeOpen, writePreferences, type Made, type Session } from "@/lib/session"
import { createPlaylist, findTracks, SignedOut, type Preferences, type Track } from "@/lib/spotify"

interface Playlist {
  mood: Mood
  name: string
  tracks: Track[]
  url?: string // once it is saved to Spotify
}

interface Open {
  text: string
  found: ReturnType<typeof detectMoods> | null
  playlist: Playlist | null
  tab: string
}

const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
const TABS = [["mood", "Your mood"], ["playlist", "Playlist"], ["made", "Saved"]]

function Spinner({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span aria-hidden className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
      {children}
    </>
  )
}

export default function MoodifyApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [connectFirst, setConnectFirst] = useState(false)
  const [signingIn, setSigningIn] = useState(true) // until the browser has been asked who is signed in
  const [available, setAvailable] = useState(true)
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [showPreferences, setShowPreferences] = useState(false)
  const [made, setMade] = useState<Made[]>([])
  const [open, setOpen] = useState<Open>({ text: "", found: null, playlist: null, tab: "mood" })
  const [finding, setFinding] = useState<Mood | null>(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState("")
  const search = useRef(0)
  const restored = useRef(false)
  const { text, found, playlist, tab } = open
  const change = (next: Partial<Open>) => setOpen((now) => ({ ...now, ...next }))

  const report = (error: unknown) => {
    if (error instanceof SignedOut) {
      signOut()
      setSession(null)
    }
    // A failed fetch throws a TypeError whose words mean nothing to a person.
    setProblem(error instanceof TypeError ? "Spotify could not be reached. Check your connection and try again." : (error as Error).message)
  }

  useEffect(() => {
    if (restored.current) writeOpen(open)
  }, [open])

  useEffect(() => {
    change(readOpen<Open>() ?? {})
    restored.current = true
    setPreferences(readPreferences())
    setMade(readMade())
    setAvailable(canSignIn())
    finishSignIn()
      .then((done) => {
        setSession(done?.session ?? readSession())
        if (done?.preferences) setPreferences(done.preferences)
      })
      .catch(report)
      .finally(() => setSigningIn(false))
  }, [])

  const makePlaylist = async (mood: Mood) => {
    if (!session) return
    const mine = ++search.current
    setFinding(mood)
    setProblem("")
    try {
      const tracks = await findTracks(session.token, mood, preferences)
      if (mine !== search.current) return
      if (tracks.length === 0) setProblem("Spotify found no songs for this mood. Try another one.")
      else {
        const now = new Date().toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
        change({ playlist: { mood, name: `${mood[0].toUpperCase()}${mood.slice(1)} vibes, ${now}`, tracks }, tab: "playlist" })
        window.scrollTo({ top: 0 })
      }
    } catch (error) {
      if (mine === search.current) report(error)
    } finally {
      if (mine === search.current) setFinding(null)
    }
  }

  const readText = () => {
    const moods = detectMoods(text)
    change({ found: moods })
    if (moods.length > 0) makePlaylist(moods[0].mood)
  }

  const saveToSpotify = async () => {
    if (!session || !playlist) return
    setSaving(true)
    setProblem("")
    try {
      const url = await createPlaylist(session.token, playlist.name, `Songs for a ${playlist.mood} mood, picked with Moodify`, playlist.tracks)
      setOpen((now) => (now.playlist === playlist ? { ...now, playlist: { ...playlist, url } } : now))
      const next = [{ url, name: playlist.name, mood: playlist.mood, count: playlist.tracks.length, date: new Date().toISOString().slice(0, 10) }, ...made]
      setMade(next)
      writeMade(next)
    } catch (error) {
      report(error)
    } finally {
      setSaving(false)
    }
  }

  const stopFinding = () => {
    search.current++
    setFinding(null)
    setProblem("")
  }

  const startAgain = () => {
    stopFinding()
    change({ text: "", found: null, playlist: null, tab: "mood" })
  }

  const disconnect = () => {
    stopFinding()
    signOut()
    setSession(null)
  }

  const busy = finding !== null

  return (
    <div data-mood={(tab === "playlist" && playlist?.mood) || "none"} className="room min-h-dvh">
      <Tabs.Root value={tab} onValueChange={(next) => change({ tab: next })} className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
        <header className="flex flex-wrap items-center gap-x-8 gap-y-2 py-4">
          <p className="text-2xl font-extrabold tracking-tight">Moodify</p>
          <Tabs.List className="order-3 flex w-full gap-6 sm:order-none sm:w-auto">
            {TABS.map(([value, name]) => (
              <Tabs.Trigger
                key={value}
                value={value}
                className="min-h-11 border-b-[3px] border-transparent font-semibold hover:border-ink/40 data-[state=active]:border-ink"
              >
                {name}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            {session ? (
              <>
                {session.user.picture && <img src={session.user.picture} alt="" width={32} height={32} className="size-8 rounded-full object-cover" />}
                <span className="max-w-32 truncate pl-1 font-semibold">{session.user.name}</span>
                <button onClick={disconnect} className="min-h-11 px-2 underline underline-offset-4 hover:no-underline">Disconnect</button>
              </>
            ) : (
              <button onClick={signIn} disabled={signingIn || !available} className="btn btn-spotify">
                {signingIn ? <Spinner>Connecting</Spinner> : "Connect Spotify"}
              </button>
            )}
          </div>
        </header>

        <main>
        {!session && !signingIn && (
          <p className="pb-2">{available ? "Connect Spotify to make a playlist." : "Spotify can only be connected on Moodify's own address, not on this copy."}</p>
        )}
        {problem && (
          <p role="alert" className="mt-2 w-fit max-w-prose rounded-xl bg-ink px-4 py-3 font-semibold text-white">{problem}</p>
        )}

        <Tabs.Content value="mood" className="pt-6 sm:pt-12">
          <div className="grid gap-10 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
            <div className="min-w-0">
              <h1 className="text-balance text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">How do you feel?</h1>
              <form
                className="mt-6"
                onSubmit={(e) => {
                  e.preventDefault()
                  readText()
                }}
              >
                <textarea
                  aria-label="How do you feel?"
                  aria-describedby="mood-answer"
                  placeholder="Pumped, and ready to conquer the world"
                  value={text}
                  onChange={(e) => change({ text: e.target.value, found: null })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
                  }}
                  rows={3}
                  className="box resize-y text-xl"
                />
                <div id="mood-answer" aria-live="polite">
                  {found?.length === 0 && <p className="mt-2 font-semibold">Those words don't tell me a mood. Try saying it another way, or pick one here.</p>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button disabled={!text.trim() || busy || !session} className="btn btn-ink">
                    {busy ? <Spinner>Finding songs</Spinner> : "Make a playlist"}
                  </button>
                  {(found || playlist) && <button type="button" onClick={startAgain} className="btn btn-line">Start again</button>}
                </div>
              </form>

              {found && found.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-xl font-bold">What your words say</h2>
                  {found.length > 1 && <p>Pick another one to change the playlist.</p>}
                  <ul className="mt-3 space-y-2">
                    {found.map(({ mood, words }) => (
                      <li key={mood} data-mood={mood} className="flex min-w-0 flex-wrap items-center gap-x-3">
                        <button
                          onClick={() => makePlaylist(mood)}
                          aria-pressed={playlist?.mood === mood}
                          disabled={busy || !session}
                          className="tile btn capitalize aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                        >
                          {finding === mood ? <Spinner>Finding songs</Spinner> : mood}
                        </button>
                        <span className="min-w-0 break-words">{words.join(", ")}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-xl font-bold">Or pick a mood</h2>
              <div role="status">
                {connectFirst && !session && (
                  <div ref={(note) => note?.scrollIntoView({ block: "nearest" })} className="mt-2 flex scroll-my-4 flex-wrap items-center gap-3 rounded-xl bg-ink px-4 py-3 font-semibold text-white">
                    <p>{available ? "Connect Spotify first, then pick a mood." : "Spotify can only be connected on Moodify's own address."}</p>
                    {available && <button onClick={signIn} disabled={signingIn} className="btn btn-spotify">Connect Spotify</button>}
                  </div>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    data-mood={mood}
                    onClick={() => {
                      if (!session) return setConnectFirst(true)
                      change({ found: null })
                      makePlaylist(mood)
                    }}
                    disabled={busy}
                    className={`tile flex aspect-[4/5] flex-col justify-between rounded-lg p-3 text-left ${busy && finding !== mood ? "opacity-50" : ""}`}
                  >
                    <MoodArt mood={mood} className="w-full" />
                    <span className="text-lg font-bold capitalize leading-tight">{finding === mood ? "Finding songs" : mood}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-14">
            {showPreferences ? (
              <UserPreferences
                preferences={preferences}
                onChange={(next) => {
                  setPreferences(next)
                  writePreferences(next)
                }}
                onClose={() => setShowPreferences(false)}
              />
            ) : (
              <button onClick={() => setShowPreferences(true)} className="btn btn-line">Choose artists and genres you like</button>
            )}
          </div>
        </Tabs.Content>

        <Tabs.Content value="playlist" className="pt-6 sm:pt-12">
          {playlist ? (
            <div data-mood={playlist.mood} className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-14">
              <div className="md:sticky md:top-8 md:self-start">
                <div key={playlist.name} className="sleeve grid aspect-square w-40 place-items-center rounded-lg bg-ink text-(--mood) md:w-full">
                  <MoodArt mood={playlist.mood} className="w-3/5" />
                </div>
                <h1 className="mt-5 text-balance break-words text-4xl font-extrabold leading-none tracking-tight">{playlist.name}</h1>
                <p className="mt-2">
                  {playlist.tracks.length} songs, {Math.round(playlist.tracks.reduce((sum, track) => sum + track.seconds, 0) / 60)} minutes
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {playlist.url ? (
                    <a href={playlist.url} target="_blank" rel="noreferrer" className="btn btn-spotify">Saved. Open in Spotify <ExternalLink aria-hidden className="size-4" /></a>
                  ) : (
                    <button onClick={saveToSpotify} disabled={!session || saving} className="btn btn-spotify">
                      {saving ? <Spinner>Saving</Spinner> : "Save to Spotify"}
                    </button>
                  )}
                  <button onClick={startAgain} className="btn btn-line">Start again</button>
                </div>
              </div>
              <ol className="border-t-2 border-ink">
                {playlist.tracks.map((track) => (
                  <li key={track.id} className="border-b border-ink/25">
                    <a href={track.url} target="_blank" rel="noreferrer" className="flex items-center gap-4 py-3 hover:bg-ink/10 sm:px-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-lg font-bold leading-snug">{track.name}</span>
                        <span className="block truncate">{track.artists}</span>
                      </span>
                      <span className="tabular-nums">{length(track.seconds)}</span>
                      <ExternalLink role="img" aria-label="Opens in Spotify" className="size-4 shrink-0" />
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <Empty title={busy ? "Finding songs" : "No playlist yet"}>
              {busy ? "This takes a few seconds." : session ? "Say how you feel, or pick a mood, and your playlist shows here." : "Connect Spotify first, then tell me your mood."}
            </Empty>
          )}
        </Tabs.Content>

        <Tabs.Content value="made" className="pt-6 sm:pt-12">
          {made.length > 0 ? (
            <>
              <h1 className="text-4xl font-extrabold tracking-tight">Saved to Spotify</h1>
              <p className="mt-1">Playlists you saved from this browser.</p>
              <ul className="mt-6 grid gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
                {made.map((one) => {
                  const mood = MOODS.find((known) => known === one.mood) ?? "happy"
                  return (
                    <li key={one.url}>
                      <a href={one.url} target="_blank" rel="noreferrer" aria-label={`Open ${one.name} in Spotify`} className="flex items-center gap-4 sm:block">
                        <span data-mood={mood} className="tile grid aspect-square w-24 shrink-0 place-items-center rounded-lg sm:w-full">
                          <MoodArt mood={mood} className="w-3/5" />
                        </span>
                        <span className="block min-w-0 sm:mt-3">
                          <span className="block break-words text-lg font-bold leading-snug">{one.name}</span>
                          <span className="block">{one.count} songs</span>
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <Empty title="Nothing saved yet">Playlists you save to Spotify are listed here.</Empty>
          )}
        </Tabs.Content>
        </main>
      </Tabs.Root>
    </div>
  )
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-prose text-lg">{children}</p>
    </>
  )
}
