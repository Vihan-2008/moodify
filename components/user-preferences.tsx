"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { X, Plus, Music2, Users } from 'lucide-react'
import type { Preferences } from "@/lib/spotify"

interface UserPreferencesProps {
  onSave: (preferences: Preferences) => void
  initialPreferences: Preferences | null
}

const popularGenres = [
  "Pop", "Rock", "Hip-Hop", "R&B", "Electronic", "Jazz", "Classical", "Country",
  "Indie", "Alternative", "Reggae", "Blues", "Folk", "Punk", "Metal", "Funk"
]

/** Adds one, unless it is empty or there already. Spotify writes "indie" where the list says "Indie". */
const withOne = (list: string[], typed: string) => {
  const name = popularGenres.find((genre) => genre.toLowerCase() === typed.trim().toLowerCase()) ?? typed.trim()
  return !name || list.some((one) => one.toLowerCase() === name.toLowerCase()) ? list : [...list, name]
}

export function UserPreferences({ onSave, initialPreferences }: UserPreferencesProps) {
  const [favoriteArtists, setFavoriteArtists] = useState<string[]>(initialPreferences?.favoriteArtists || [])
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>((initialPreferences?.favoriteGenres ?? []).reduce(withOne, []))
  const [newArtist, setNewArtist] = useState("")
  const [customGenre, setCustomGenre] = useState("")

  const addArtist = () => {
    setFavoriteArtists(withOne(favoriteArtists, newArtist))
    setNewArtist("")
  }

  const removeArtist = (artist: string) => {
    setFavoriteArtists(favoriteArtists.filter(a => a !== artist))
  }

  const toggleGenre = (genre: string) => {
    if (favoriteGenres.includes(genre)) {
      setFavoriteGenres(favoriteGenres.filter(g => g !== genre))
    } else {
      setFavoriteGenres([...favoriteGenres, genre])
    }
  }

  const addCustomGenre = () => {
    setFavoriteGenres(withOne(favoriteGenres, customGenre))
    setCustomGenre("")
  }

  const handleSave = () => {
    // What is still in the boxes counts too.
    onSave({ favoriteArtists: withOne(favoriteArtists, newArtist), favoriteGenres: withOne(favoriteGenres, customGenre) })
  }

  return (
    <Card className="bg-gray-900 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white">
          <Music2 className="w-5 h-5 text-purple-400" />
          Your Music Preferences
        </CardTitle>
        <CardDescription className="text-gray-400">
          Your first three artists and first two genres are mixed into every playlist
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Favorite Artists */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Users className="w-4 h-4" />
            Favorite Artists
          </h3>
          <div className="flex gap-2">
            <Input
              aria-label="Favorite artist"
              placeholder="Add an artist"
              value={newArtist}
              onChange={(e) => setNewArtist(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addArtist()}
              className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
            />
            <Button onClick={addArtist} aria-label="Add artist" size="sm" className="bg-purple-600 hover:bg-purple-700 text-white">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {favoriteArtists.map((artist, index) => (
              <Badge
                key={index}
                variant="secondary"
                className="bg-purple-600/20 text-purple-300 border-purple-500/30 flex items-center gap-1"
              >
                {artist}
                <button type="button" aria-label={`Remove ${artist}`} onClick={() => removeArtist(artist)} className="p-1 hover:text-red-400">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>

        {/* Favorite Genres */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-white">Favorite Genres</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[...popularGenres, ...favoriteGenres.filter((genre) => !popularGenres.includes(genre))].map((genre) => (
              <Button
                key={genre}
                aria-pressed={favoriteGenres.includes(genre)}
                variant={favoriteGenres.includes(genre) ? "default" : "outline"}
                size="sm"
                onClick={() => toggleGenre(genre)}
                className={
                  favoriteGenres.includes(genre)
                    ? "bg-purple-600 hover:bg-purple-700 text-white"
                    : "bg-gray-800 border-gray-600 hover:border-purple-400 text-white"
                }
              >
                {genre}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              aria-label="Another genre"
              placeholder="Add another genre"
              value={customGenre}
              onChange={(e) => setCustomGenre(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustomGenre()}
              className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
            />
            <Button onClick={addCustomGenre} aria-label="Add genre" size="sm" className="bg-purple-600 hover:bg-purple-700 text-white">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <Button onClick={handleSave} className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white">
          Save Preferences
        </Button>
      </CardContent>
    </Card>
  )
}
