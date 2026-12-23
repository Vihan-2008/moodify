"use client"

import { useEffect, useRef, useState } from "react"
import * as Tabs from "@radix-ui/react-tabs"
import { ExternalLink, Pencil, Shuffle } from "lucide-react"
import { MoodArt } from "@/components/mood-art"
import { Player, Tracks } from "@/components/tracks"
import { UserPreferences } from "@/components/user-preferences"
import { detectMoods, MOODS, type Mood } from "@/lib/moods"
import { canSignIn, feel, finishSignIn, readFelt, readMade, readOpen, readPreferences, readSession, signIn, signOut, writeFelt, writeMade, writeOpen, writePreferences, type Felt, type Made, type Session } from "@/lib/session"
import { createPlaylist, findTracks, searchPage, SignedOut, type Preferences, type Track } from "@/lib/spotify"

interface Playlist {
  mood: Mood
  mixed?: Mood // the second mood, when two are mixed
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

const capital = (words: string) => words[0].toUpperCase() + words.slice(1)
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
  const [wanted, setWanted] = useState<Mood | null>(null) // picked before Spotify was connected
  const [signingIn, setSigningIn] = useState(true) // until the browser has been asked who is signed in
  const [available, setAvailable] = useState(true)
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [showPreferences, setShowPreferences] = useState(false)
  const [made, setMade] = useState<Made[]>([])
  const [felt, setFelt] = useState<Felt[]>([])
  const [playing, setPlaying] = useState<Track | null>(null)
  const [removed, setRemoved] = useState<{ track: Track; at: number } | null>(null)
  const [naming, setNaming] = useState(false)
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
    setFelt(readFelt())
    setAvailable(canSignIn())
    finishSignIn()
      .then((done) => {
        setSession(done?.session ?? readSession())
        if (done?.preferences) setPreferences(done.preferences)
      })
      .catch(report)
      .finally(() => setSigningIn(false))
  }, [])

  const remember = (mood: Mood) => {
    const next = feel(felt, mood)
    setFelt(next)
    writeFelt(next)
  }

  const makePlaylist = async (mood: Mood, mixed?: Mood) => {
    if (!session) {
      setWanted(mood)
      return remember(mood)
    }
    const mine = ++search.current
    setFinding(mood)
    setProblem("")
    try {
      const tracks = await findTracks(session.token, mixed ? [mood, mixed] : [mood], preferences)
      if (mine !== search.current) return
      if (tracks.length === 0) setProblem("Spotify found no songs for this mood. Try another one.")
      else {
        const now = new Date().toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
        change({ playlist: { mood, mixed, name: `${capital(mood)}${mixed ? ` and ${mixed}` : ""} vibes, ${now}`, tracks }, tab: "playlist" })
        setRemoved(null)
        setNaming(false)
        setPlaying(null)
        remember(mood)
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

  const alter = (next: Partial<Playlist>) => setOpen((now) => (now.playlist ? { ...now, playlist: { ...now.playlist, ...next } } : now))

  const removeSong = (track: Track) => {
    if (!playlist) return
    setRemoved({ track, at: playlist.tracks.indexOf(track) })
    alter({ tracks: playlist.tracks.filter((one) => one !== track) })
    if (playing?.id === track.id) setPlaying(null)
  }

  const putBack = () => {
    if (!playlist || !removed) return
    alter({ tracks: playlist.tracks.toSpliced(removed.at, 0, removed.track) })
    setRemoved(null)
  }

  const shuffle = () => {
    if (!playlist) return
    const tracks = [...playlist.tracks]
    for (let i = tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tracks[i], tracks[j]] = [tracks[j], tracks[i]]
    }
    alter({ tracks })
    setRemoved(null)
  }

  const saveToSpotify = async () => {
    if (!session || !playlist) return
    setSaving(true)
    setProblem("")
    try {
      const url = await createPlaylist(session.token, playlist.name, `Songs for a ${playlist.mood}${playlist.mixed ? ` and ${playlist.mixed}` : ""} mood, picked with Moodify`, playlist.tracks)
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
    setPlaying(null)
    setWanted(null)
    change({ text: "", found: null, playlist: null, tab: "mood" })
  }

  const disconnect = () => {
    stopFinding()
    signOut()
    setSession(null)
  }

  const busy = finding !== null

  return (
    <div data-mood={(tab === "playlist" ? playlist?.mood : tab === "mood" && !session && wanted) || "none"} data-mixed={(tab === "playlist" && playlist?.mixed) || undefined} className={`room min-h-dvh ${playing ? "pb-24" : ""}`}>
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
                  <button disabled={!text.trim() || busy} className="btn btn-ink">
                    {busy ? <Spinner>Finding songs</Spinner> : "Make a playlist"}
                  </button>
                  {(found || playlist || wanted) && <button type="button" onClick={startAgain} className="btn btn-line">Start again</button>}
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
                          aria-pressed={(session ? playlist?.mood : wanted) === mood}
                          disabled={busy}
                          className="tile btn capitalize aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                        >
                          {finding === mood ? <Spinner>Finding songs</Spinner> : mood}
                        </button>
                        <span className="min-w-0 break-words">{words.join(", ")}</span>
                      </li>
                    ))}
                  </ul>
                  {found.length > 1 && session && (
                    <button onClick={() => makePlaylist(found[0].mood, found[1].mood)} disabled={busy} className="btn btn-line mt-3">
                      Mix {found[0].mood} and {found[1].mood}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-xl font-bold">Or pick a mood</h2>
              <div role="status">
                {wanted && !session && (
                  <div ref={(note) => note?.scrollIntoView({ block: "nearest" })} className="mt-2 scroll-my-4 rounded-xl bg-ink px-4 py-3 font-semibold text-white">
                    <p>{available ? `Connect Spotify and I'll make a ${wanted} playlist for you. Or listen to one that is already there.` : `Spotify can only be connected on Moodify's own address. You can still listen to a ${wanted} playlist on Spotify.`}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {available && <button onClick={signIn} disabled={signingIn} className="btn btn-spotify">Connect Spotify</button>}
                      <a href={searchPage(wanted)} target="_blank" rel="noreferrer" className="btn border-[1.5px] border-white hover:bg-white/15 focus-visible:outline-white">
                        {capital(wanted)} playlists on Spotify <ExternalLink aria-hidden className="size-4" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    data-mood={mood}
                    onClick={() => {
                      change({ found: null })
                      makePlaylist(mood)
                    }}
                    disabled={busy}
                    aria-pressed={!session && wanted === mood}
                    data-alive={finding === mood || undefined}
                    className={`tile flex aspect-[4/5] flex-col justify-between rounded-lg p-3 text-left aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-ink ${busy && finding !== mood ? "opacity-50" : ""}`}
                  >
                    <MoodArt mood={mood} className="w-full" />
                    <span className="text-lg font-bold leading-tight">{finding === mood ? "Finding songs" : capital(mood)}</span>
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
                <div key={playlist.name} data-alive className="sleeve grid aspect-square w-40 place-items-center rounded-lg bg-ink text-(--mood) md:w-full">
                  {playlist.mixed ? (
                    <div className="grid size-full grid-cols-2 grid-rows-2 overflow-hidden rounded-lg">
                      <MoodArt mood={playlist.mood} className="m-auto w-4/5" />
                      <span data-mood={playlist.mixed} className="col-start-2 row-start-2 grid bg-(--mood) text-ink"><MoodArt mood={playlist.mixed} className="m-auto w-4/5" /></span>
                    </div>
                  ) : (
                    <MoodArt mood={playlist.mood} className="w-3/5" />
                  )}
                </div>
                {naming && !playlist.url ? (
                  <form
                    className="mt-5 flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const name = String(new FormData(e.currentTarget).get("name")).trim()
                      if (name) alter({ name })
                      setNaming(false)
                    }}
                  >
                    <input name="name" aria-label="Name of the playlist" defaultValue={playlist.name} maxLength={100} autoFocus onFocus={(e) => e.target.select()} onKeyDown={(e) => e.key === "Escape" && setNaming(false)} className="box text-xl font-bold" />
                    <button className="btn btn-ink">Keep this name</button>
                  </form>
                ) : (
                  <h1 className="mt-5 text-balance break-words text-4xl font-extrabold leading-none tracking-tight">
                    {playlist.name}
                    {!playlist.url && (
                      <button onClick={() => setNaming(true)} aria-label="Change the name" title="Change the name" className="ml-1 inline-grid size-11 place-items-center rounded-full align-middle hover:bg-ink/10"><Pencil aria-hidden className="size-5" /></button>
                    )}
                  </h1>
                )}
                <p className="mt-2">
                  {playlist.tracks.length} songs, {Math.round(playlist.tracks.reduce((sum, track) => sum + track.seconds, 0) / 60)} minutes
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {playlist.url ? (
                    <a href={playlist.url} target="_blank" rel="noreferrer" className="btn btn-spotify">Saved. Open in Spotify <ExternalLink aria-hidden className="size-4" /></a>
                  ) : (
                    <button onClick={saveToSpotify} disabled={!session || saving || !playlist.tracks.length} className="btn btn-spotify">
                      {saving ? <Spinner>Saving</Spinner> : "Save to Spotify"}
                    </button>
                  )}
                  {!playlist.url && <button onClick={shuffle} disabled={saving} className="btn btn-line"><Shuffle aria-hidden className="size-4" />Shuffle</button>}
                  <button onClick={startAgain} className="btn btn-line">Start again</button>
                </div>
                {session && (
                  <div className="mt-7">
                    <h2 className="font-bold">Mix in another mood</h2>
                    <ul className="mt-2 grid w-fit grid-cols-7 gap-1.5 md:grid-cols-4 md:gap-2">
                      {MOODS.filter((mood) => mood !== playlist.mood).map((mood) => (
                        <li key={mood}>
                          <button
                            data-mood={mood}
                            data-alive={finding === mood || undefined}
                            onClick={() => makePlaylist(playlist.mood, playlist.mixed === mood ? undefined : mood)}
                            disabled={busy || saving}
                            aria-pressed={playlist.mixed === mood}
                            aria-label={capital(mood)}
                            title={capital(mood)}
                            className="tile grid size-11 place-items-center rounded-lg border-[1.5px] border-ink aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-ink disabled:opacity-60 md:size-14"
                          >
                            <MoodArt mood={mood} className="w-3/5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p role="status" className="mt-2 min-h-6">{busy ? "Finding songs" : ""}</p>
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div role="status">
                  {removed && !playlist.url && (
                    <p className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-ink pl-4 text-white">
                      <span className="min-w-0 truncate">Removed {removed.track.name}</span>
                      <button onClick={putBack} className="min-h-11 rounded-xl px-4 font-bold underline underline-offset-4 focus-visible:outline-white">Put it back</button>
                    </p>
                  )}
                </div>
                <Tracks tracks={playlist.tracks} playing={playing?.id} onPlay={setPlaying} onRemove={playlist.url || saving ? undefined : removeSong} />
              </div>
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
          {felt.length > 0 && (
            <section aria-labelledby="felt" className="mt-14">
              <h2 id="felt" className="text-2xl font-extrabold tracking-tight">How you have felt</h2>
              <p>The moods you picked, newest first. Kept in this browser only.</p>
              <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                {felt.map(({ mood, date }) => (
                  <li key={mood + date} data-mood={mood} className="rounded-lg bg-(--mood) p-2">
                    <MoodArt mood={mood} className="mx-auto w-3/5" />
                    <span className="mt-1 block truncate text-center text-[0.9375rem] font-bold capitalize">{mood}</span>
                    <span className="block text-center text-[0.9375rem]">{new Date(`${date}T12:00`).toLocaleDateString([], { day: "numeric", month: "short" })}</span>
                  </li>
                ))}
              </ol>
              <button
                onClick={() => {
                  setFelt([])
                  writeFelt([])
                }}
                className="btn btn-line mt-4"
              >
                Clear these
              </button>
            </section>
          )}
        </Tabs.Content>
        </main>
      </Tabs.Root>
      {playing && <Player track={playing} onClose={() => setPlaying(null)} />}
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
