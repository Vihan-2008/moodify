import { ExternalLink, Play, X } from "lucide-react"
import type { Track } from "@/lib/spotify"

const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

interface Props {
  tracks: Track[]
  playing?: string
  onPlay: (track: Track) => void
  onRemove?: (track: Track) => void // not once it is saved: the list on Spotify would no longer match
}

export const Tracks = ({ tracks, playing, onPlay, onRemove }: Props) => (
  <ol className="border-t-2 border-ink">
    {tracks.map((track, i) => (
      <li key={track.id} className={`flex items-center border-b border-ink/25 ${track.id === playing ? "bg-ink/10" : ""}`}>
        <button onClick={() => onPlay(track)} aria-pressed={track.id === playing} aria-label={`Listen to ${track.name} by ${track.artists}`} className="group flex min-w-0 flex-1 items-center gap-3 py-2 text-left hover:bg-ink/10 sm:gap-4 sm:px-3">
          <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded bg-ink text-(--mood)">
            {track.art ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={track.art.large} srcSet={`${track.art.small} 64w, ${track.art.large} 300w`} sizes="48px" width={48} height={48} alt="" loading={i < 8 ? "eager" : "lazy"} decoding="async" className="size-12 object-cover" />
            ) : (
              <Play aria-hidden className="size-5 fill-current" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-bold leading-snug group-hover:underline group-hover:underline-offset-4">{track.name}</span>
            <span className="block truncate">{track.artists}</span>
          </span>
          <span className="tabular-nums">{length(track.seconds)}</span>
        </button>
        <a href={track.url} target="_blank" rel="noreferrer" aria-label={`Open ${track.name} in Spotify`} title="Open in Spotify" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/10">
          <ExternalLink aria-hidden className="size-4" />
        </a>
        {onRemove && (
          <button onClick={() => onRemove(track)} aria-label={`Remove ${track.name}`} title="Remove" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/10 sm:mr-0">
            <X aria-hidden className="size-5" />
          </button>
        )}
      </li>
    ))}
  </ol>
)

/** Spotify's own small player. It is only asked for once the person has picked a song. */
export const Player = ({ track, onClose }: { track: Track; onClose: () => void }) => (
  <section aria-label="Player" className="fixed inset-x-0 bottom-0 z-10 bg-ink px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-white">
    <div className="mx-auto flex max-w-3xl items-center gap-1">
      <iframe
        key={track.id}
        title={`${track.name} on Spotify`}
        src={`https://open.spotify.com/embed/track/${encodeURIComponent(track.id)}?theme=0`}
        height={80}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        className="min-w-0 flex-1 rounded-xl"
      />
      <button onClick={onClose} aria-label="Close the player" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-white"><X aria-hidden className="size-5" /></button>
    </div>
  </section>
)
