"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { USED, type Preferences } from "@/lib/spotify"

const GENRES = [
  "Pop", "Rock", "Hip-Hop", "R&B", "Electronic", "Jazz", "Classical", "Country",
  "Indie", "Alternative", "Reggae", "Blues", "Folk", "Punk", "Metal", "Funk",
]

/** Spotify writes "indie" where the list says "Indie". */
const asListed = (name: string) => GENRES.find((genre) => genre.toLowerCase() === name.trim().toLowerCase()) ?? name.trim()
const has = (list: string[], name: string) => list.some((one) => one.toLowerCase() === name.toLowerCase())

/** Puts one in front, so that what was just added is used. */
const withOne = (list: string[], typed: string) => {
  const name = asListed(typed)
  return name ? [name, ...list.filter((one) => one.toLowerCase() !== name.toLowerCase())] : list
}

interface Props {
  preferences: Preferences | null
  onChange: (preferences: Preferences) => void
  onClose: () => void
}

/** Every change counts at once, so closing this can never lose one. */
export function UserPreferences({ preferences, onChange, onClose }: Props) {
  const artists = preferences?.favoriteArtists ?? []
  const genres = (preferences?.favoriteGenres ?? []).map(asListed)
  const setArtists = (favoriteArtists: string[]) => onChange({ favoriteArtists, favoriteGenres: genres })
  const setGenres = (favoriteGenres: string[]) => onChange({ favoriteArtists: artists, favoriteGenres })

  return (
    <section aria-labelledby="preferences" className="rounded-2xl bg-white p-5 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="preferences" className="text-2xl font-bold tracking-tight">What you like</h2>
        <button onClick={onClose} className="btn btn-line -mt-1">Done</button>
      </div>
      <p className="mt-1 max-w-prose">
        Your newest {USED.artists} artists and {USED.genres} genres go into every playlist. They are the dark ones here. Changes are kept as you make them.
      </p>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">Artists</h3>
          <Adder label="Favorite artist" button="Add artist" placeholder="Add an artist" onAdd={(name) => setArtists(withOne(artists, name))} />
          <Chosen names={artists} used={USED.artists} onRemove={(name) => setArtists(artists.filter((one) => one !== name))} />
        </div>
        <div className="min-w-0">
          <h3 className="text-lg font-bold">Genres</h3>
          <Adder label="Another genre" button="Add genre" placeholder="Add a genre" onAdd={(name) => setGenres(withOne(genres, name))} />
          <Chosen names={genres} used={USED.genres} onRemove={(name) => setGenres(genres.filter((one) => one !== name))} />
          <div className="mt-4 flex flex-wrap gap-2 border-t border-ink/20 pt-4">
            {GENRES.filter((genre) => !has(genres, genre)).map((genre) => (
              <button key={genre} onClick={() => setGenres(withOne(genres, genre))} aria-label={`Add ${genre}`} className="btn px-3 hover:bg-idle">
                <Plus aria-hidden className="size-4" />{genre}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Adder({ label, button, placeholder, onAdd }: { label: string; button: string; placeholder: string; onAdd: (name: string) => void }) {
  const [typed, setTyped] = useState("")
  const add = () => {
    if (typed.trim()) onAdd(typed)
    setTyped("")
  }
  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      {/* Leaving the box adds what is in it, so a name typed last is not lost. */}
      <input aria-label={label} placeholder={placeholder} maxLength={80} value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={add} className="box min-w-0" />
      <button aria-label={button} className="btn btn-ink w-11 shrink-0 px-0"><Plus aria-hidden className="size-5" /></button>
    </form>
  )
}

function Chosen({ names, used, onRemove }: { names: string[]; used: number; onRemove: (name: string) => void }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {names.map((name, i) => (
        <li key={name} className={`flex min-w-0 max-w-full items-center rounded-full pl-4 font-semibold ${i < used ? "bg-ink text-white" : "border-[1.5px] border-ink"}`}>
          <span className="min-w-0 truncate">{name}</span>
          {i < used && <span className="sr-only">, used</span>}
          <button aria-label={`Remove ${name}`} onClick={() => onRemove(name)} className="grid size-11 shrink-0 place-items-center rounded-full">
            <X aria-hidden className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}
