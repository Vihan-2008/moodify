import type { Mood } from "@/lib/moods"

const ART: Record<Mood, React.ReactNode> = {
  happy: <path d="M10 78a40 40 0 0 1 80 0ZM50 8v18M20 20l9 13M80 20l-9 13" fill="currentColor" stroke="currentColor" strokeWidth="7" />,
  sad: <path d="M18 10v34M34 10v58M50 10v44M66 10v78M82 10v28" stroke="currentColor" strokeWidth="9" />,
  calm: <path d="M0 30q12.500-14 25 0t25 0 25 0 25 0M0 52q12.500-14 25 0t25 0 25 0 25 0M0 74q12.500-14 25 0t25 0 25 0 25 0" fill="none" stroke="currentColor" strokeWidth="8" />,
  energetic: <path d="M62 4 20 56h26l-8 40 42-54H54Z" fill="currentColor" />,
  romantic: <path d="M36 24a26 26 0 1 0 0 52 26 26 0 0 0 0-52Zm28 0a26 26 0 1 0 0 52 26 26 0 0 0 0-52Z" fill="currentColor" fillRule="evenodd" />,
  angry: <path d="m50 4 10 24 24-12-10 25 24 9-24 10 10 24-24-10-10 24-10-24-24 10 10-24-24-10 24-9-10-25 24 12Z" fill="currentColor" />,
  nostalgic: <path d="M50 10a40 40 0 1 0 0 80 40 40 0 0 0 0-80Zm0 13a27 27 0 1 0 0 54 27 27 0 0 0 0-54Zm0 13a14 14 0 1 0 0 28 14 14 0 0 0 0-28Z" fill="currentColor" fillRule="evenodd" />,
  confident: <path d="M8 90 50 10l42 80Zm42-46L27 90h46Z" fill="currentColor" fillRule="evenodd" />,
}

/** One plain shape for each mood, like the front of a record. */
export const MoodArt = ({ mood, className }: { mood: Mood; className?: string }) => (
  <svg aria-hidden viewBox="0 0 100 100" className={className}>{ART[mood]}</svg>
)
