"use client"

import { useEffect, useRef, useState } from "react"
import { AlertCircle, ExternalLink, LogIn, Music, Plus, Settings, Sparkles, Type } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { UserPreferences } from "@/components/user-preferences"
import { detectMoods, MOODS, type Mood } from "@/lib/moods"
import { canSignIn, finishSignIn, readMade, readPreferences, readSession, signIn, signOut, writeMade, writePreferences, type Made, type Session } from "@/lib/session"
import { createPlaylist, findTracks, SignedOut, type Preferences, type Track } from "@/lib/spotify"

interface Playlist {
  mood: Mood
  name: string
  tracks: Track[]
  url?: string // once it is saved to Spotify
}

const gradient = "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
const quiet = "border-gray-600 hover:border-purple-400 bg-transparent"
const colorsOf = (mood: string) => MOODS.find((m) => m.mood === mood)?.colors ?? MOODS[0].colors
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

function Spinner({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span aria-hidden className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      {children}
    </>
  )
}

export default function MoodifyApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [signingIn, setSigningIn] = useState(true) // until the browser has been asked who is signed in
  const [available, setAvailable] = useState(true)
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [showPreferences, setShowPreferences] = useState(false)
  const [made, setMade] = useState<Made[]>([])
  const [tab, setTab] = useState("mood")
  const [text, setText] = useState("")
  const [found, setFound] = useState<ReturnType<typeof detectMoods> | null>(null)
  const [finding, setFinding] = useState<Mood | null>(null)
  const [playlist, setPlaylist] = useState<Playlist | null>(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState("")
  const search = useRef(0)

  const report = (error: unknown) => {
    if (error instanceof SignedOut) {
      signOut()
      setSession(null)
    }
    // A failed fetch throws a TypeError whose words mean nothing to a person.
    setProblem(error instanceof TypeError ? "Spotify could not be reached. Check your connection and try again." : (error as Error).message)
  }

  useEffect(() => {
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
        const today = new Date().toLocaleDateString()
        setPlaylist({ mood, name: `${mood[0].toUpperCase()}${mood.slice(1)} Vibes - ${today}`, tracks })
        setTab("playlist")
      }
    } catch (error) {
      if (mine === search.current) report(error)
    } finally {
      if (mine === search.current) setFinding(null)
    }
  }

  const readText = () => {
    const moods = detectMoods(text)
    setFound(moods)
    if (moods.length > 0) makePlaylist(moods[0].mood)
  }

  const saveToSpotify = async () => {
    if (!session || !playlist) return
    setSaving(true)
    setProblem("")
    try {
      const url = await createPlaylist(session.token, playlist.name, `Songs for a ${playlist.mood} mood, picked with Moodify`, playlist.tracks)
      setPlaylist((shown) => (shown === playlist ? { ...playlist, url } : shown))
      const next = [{ url, name: playlist.name, mood: playlist.mood, count: playlist.tracks.length, date: new Date().toISOString().slice(0, 10) }, ...made]
      setMade(next)
      writeMade(next)
    } catch (error) {
      report(error)
    } finally {
      setSaving(false)
    }
  }

  const startAgain = () => {
    search.current++
    setFinding(null)
    setText("")
    setFound(null)
    setPlaylist(null)
    setProblem("")
    setTab("mood")
  }

  const busy = finding !== null

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="fixed inset-0 bg-gradient-to-br from-purple-900/20 via-black to-blue-900/20" />

      <main className="relative z-10 p-4 max-w-6xl mx-auto space-y-6">
        <header className="text-center space-y-4">
          <h1>
            <img src="/moodify-logo.webp" alt="Moodify" width={384} height={90} className="h-12 w-auto mx-auto" />
          </h1>
          <p className="text-gray-300 text-xl font-medium">Spotify playlists that match your mood</p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {session ? (
              <div className="flex items-center gap-3 bg-green-600/20 border border-green-500/50 rounded-lg pl-3 pr-1 py-1 min-w-0 max-w-full">
                {session.user.picture && <img src={session.user.picture} alt="" width={32} height={32} className="size-8 rounded-full object-cover" />}
                <span className="text-green-400 font-medium truncate">{session.user.name}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    signOut()
                    setSession(null)
                  }}
                >
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button onClick={signIn} disabled={signingIn || !available} className="bg-green-500 hover:bg-green-400 text-black font-semibold">
                {signingIn ? <Spinner>Connecting</Spinner> : <><LogIn /> Connect Spotify</>}
              </Button>
            )}
            <Button onClick={() => setShowPreferences(!showPreferences)} aria-expanded={showPreferences} variant="outline" className={quiet}>
              <Settings /> Preferences
            </Button>
            {(found || playlist) && (
              <Button onClick={startAgain} variant="outline" className={quiet}>
                Start again
              </Button>
            )}
          </div>

          {!session && !signingIn && (
            <p className="text-gray-400">
              {available ? "Connect Spotify to make a playlist." : "Spotify can only be connected on Moodify's own address, not on this copy."}
            </p>
          )}
          {problem && (
            <p role="alert" className="mx-auto flex w-fit max-w-2xl items-start gap-2 rounded-lg border border-red-500/50 bg-red-900/20 p-3 text-left text-red-200">
              <AlertCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-red-400" />
              {problem}
            </p>
          )}
        </header>

        {showPreferences && (
          <UserPreferences
            initialPreferences={preferences}
            onSave={(next) => {
              setPreferences(next)
              writePreferences(next)
              setShowPreferences(false)
            }}
          />
        )}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full h-11 grid-cols-3 bg-gray-900 border border-gray-700">
            <TabsTrigger value="mood" className="dark:data-[state=active]:bg-purple-600">Your mood</TabsTrigger>
            <TabsTrigger value="playlist" className="dark:data-[state=active]:bg-purple-600">Playlist</TabsTrigger>
            <TabsTrigger value="made" className="dark:data-[state=active]:bg-purple-600">Saved</TabsTrigger>
          </TabsList>

          <TabsContent value="mood" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Type aria-hidden className="size-5 text-purple-400" /> Describe your mood</CardTitle>
                  <CardDescription className="text-gray-400">Say how you feel and get a playlist to match</CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault()
                      readText()
                    }}
                  >
                    <Textarea
                      aria-label="How do you feel?"
                      placeholder="I'm feeling pumped and ready to conquer the world!"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
                      }}
                      className="min-h-[120px] bg-gray-800 border-gray-600 placeholder:text-gray-400 focus:border-purple-400"
                    />
                    <Button type="submit" disabled={!text.trim() || busy || !session} className={`w-full h-11 ${gradient}`}>
                      {busy ? <Spinner>Finding songs</Spinner> : <><Sparkles /> Make a playlist</>}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle>Or pick a mood</CardTitle>
                  <CardDescription className="text-gray-400">One tap makes the playlist</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {MOODS.map(({ mood, emoji, hover }) => (
                    <Button
                      key={mood}
                      variant="outline"
                      className={`h-20 flex-col gap-2 dark:bg-gray-800 dark:border-gray-600 ${hover}`}
                      onClick={() => {
                        setFound(null)
                        makePlaylist(mood)
                      }}
                      disabled={busy || !session}
                    >
                      <span aria-hidden className="text-3xl">{emoji}</span>
                      <span className="text-xs capitalize">{finding === mood ? "Finding songs" : mood}</span>
                    </Button>
                  ))}
                </CardContent>
              </Card>
            </div>

            <div aria-live="polite">
              {found?.length === 0 && <p className="text-center text-gray-300">Those words don't tell me a mood. Try saying it another way, or pick one above.</p>}
              {found && found.length > 0 && (
                <Card className="bg-gray-900 border-gray-700">
                  <CardHeader>
                    <CardTitle>What your words say</CardTitle>
                    {found.length > 1 && <CardDescription className="text-gray-400">Pick another one to change the playlist</CardDescription>}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {found.map(({ mood, words }) => (
                      <div key={mood} className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          onClick={() => makePlaylist(mood)}
                          aria-pressed={playlist?.mood === mood}
                          disabled={busy || !session}
                          className={`capitalize ${playlist?.mood === mood ? gradient : "dark:bg-gray-800 dark:border-gray-600"}`}
                        >
                          {finding === mood ? <Spinner>Finding songs</Spinner> : mood}
                        </Button>
                        {words.map((word) => (
                          <Badge key={word} variant="secondary" className="bg-gray-800 text-purple-300">{word}</Badge>
                        ))}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="playlist">
            {playlist ? (
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <CardTitle className={`text-2xl sm:text-3xl leading-tight bg-gradient-to-r ${colorsOf(playlist.mood)} bg-clip-text text-transparent`}>{playlist.name}</CardTitle>
                    <CardDescription className="text-gray-400 mt-1">
                      {playlist.tracks.length} songs, {Math.round(playlist.tracks.reduce((sum, track) => sum + track.seconds, 0) / 60)} minutes
                    </CardDescription>
                  </div>
                  {playlist.url ? (
                    <Button asChild className="bg-green-500 hover:bg-green-400 text-black font-semibold">
                      <a href={playlist.url} target="_blank" rel="noreferrer"><ExternalLink /> Saved. Open in Spotify</a>
                    </Button>
                  ) : (
                    <Button onClick={saveToSpotify} disabled={!session || saving} className="bg-green-500 hover:bg-green-400 text-black font-semibold">
                      {saving ? <Spinner>Saving</Spinner> : <><Plus /> Save to Spotify</>}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="px-2 sm:px-6">
                  <ol>
                    {playlist.tracks.map((track) => (
                      <li key={track.id}>
                        <a
                          href={track.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-purple-400"
                        >
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold truncate">{track.name}</span>
                            <span className="block text-sm text-gray-400 truncate">{track.artists}</span>
                          </span>
                          <span className="text-sm text-gray-400 tabular-nums">{length(track.seconds)}</span>
                          <ExternalLink role="img" aria-label="Opens in Spotify" className="size-4 text-gray-400 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ) : (
              <Empty title={busy ? "Finding songs" : "No playlist yet"}>
                {busy ? "This takes a few seconds." : session ? "Say how you feel, or pick a mood, and your playlist shows here." : "Connect Spotify first, then tell me your mood."}
              </Empty>
            )}
          </TabsContent>

          <TabsContent value="made">
            {made.length > 0 ? (
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle>Saved to Spotify</CardTitle>
                  <CardDescription className="text-gray-400">Playlists you saved from this browser</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {made.map((one) => (
                      <li key={one.url} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-gray-800 border border-gray-700">
                        <div className="flex items-center gap-4 min-w-0">
                          <span aria-hidden className={`size-4 shrink-0 rounded-full bg-gradient-to-r ${colorsOf(one.mood)}`} />
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{one.name}</div>
                            <div className="text-sm text-gray-400">{one.count} songs</div>
                          </div>
                        </div>
                        <Button asChild size="sm" variant="outline" className="dark:border-green-600 text-green-400 dark:bg-transparent">
                          <a href={one.url} target="_blank" rel="noreferrer" aria-label={`Open ${one.name} in Spotify`}>Open in Spotify</a>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ) : (
              <Empty title="Nothing saved yet">Playlists you save to Spotify are listed here.</Empty>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="bg-gray-900 border-gray-700">
      <CardContent className="flex flex-col items-center py-12 text-center">
        <Music aria-hidden className="size-16 text-gray-600 mb-4" />
        <h2 className="text-xl font-semibold mb-2">{title}</h2>
        <p className="text-gray-400 max-w-md">{children}</p>
      </CardContent>
    </Card>
  )
}
