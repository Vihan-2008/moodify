import type { Mood } from "@/lib/moods"

// The parts that move have a name of their own; app/globals.css says how each mood moves.
const ART: Record<Mood, React.ReactNode> = {
  happy: <><path d="M10 78a40 40 0 0 1 80 0Z" fill="currentColor" /><path className="rays" d="M50 8v18M20 20l9 13M80 20l-9 13" stroke="currentColor" strokeWidth="7" /></>,
  sad: <g className="rain" stroke="currentColor" strokeWidth="9"><path d="M18 10v34" /><path d="M34 10v58" /><path d="M50 10v44" /><path d="M66 10v78" /><path d="M82 10v28" /></g>,
  calm: <g className="waves" fill="none" stroke="currentColor" strokeWidth="8">{[30, 52, 74].map((y) => <path key={y} d={`M-50 ${y}q12.500-14 25 0t25 0 25 0 25 0 25 0 25 0`} />)}</g>,
  energetic: <path className="bolt" d="M62 4 20 56h26l-8 40 42-54H54Z" fill="currentColor" />,
  romantic: <g className="pair" fill="none" stroke="currentColor"><path className="overlap" stroke="none" fill="currentColor" d="M50 28a26 26 0 0 1 0 44 26 26 0 0 1 0-44Z" /><circle cx="36" cy="50" r="22.500" strokeWidth="7" /><circle cx="64" cy="50" r="22.500" strokeWidth="7" /></g>,
  angry: <path className="burst" d="m50 4 10 24 24-12-10 25 24 9-24 10 10 24-24-10-10 24-10-24-24 10 10-24-24-10 24-9-10-25 24 12Z" fill="currentColor" />,
  nostalgic: <g className="record"><circle cx="50" cy="50" r="33.500" fill="none" stroke="currentColor" strokeWidth="13" /><circle cx="50" cy="50" r="14" fill="currentColor" /></g>,
  confident: <g className="peak" fill="currentColor"><path d="M8 90 50 10l42 80H73L50 44 27 90Z" /></g>,
}

/** One plain shape for each mood, like the front of a record. */
export const MoodArt = ({ mood, className }: { mood: Mood; className?: string }) => (
  <svg aria-hidden viewBox="0 0 100 100" className={className}>{ART[mood]}</svg>
)
