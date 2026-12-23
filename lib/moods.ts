export const MOODS = [
  { mood: "happy", emoji: "😊", hover: "hover:bg-yellow-500/20 hover:border-yellow-500", colors: "from-yellow-400 to-orange-500" },
  { mood: "sad", emoji: "😢", hover: "hover:bg-blue-500/20 hover:border-blue-500", colors: "from-blue-400 to-purple-500" },
  { mood: "calm", emoji: "😌", hover: "hover:bg-teal-500/20 hover:border-teal-500", colors: "from-teal-400 to-blue-500" },
  { mood: "energetic", emoji: "⚡", hover: "hover:bg-red-500/20 hover:border-red-500", colors: "from-red-500 to-pink-600" },
  { mood: "romantic", emoji: "😍", hover: "hover:bg-pink-500/20 hover:border-pink-500", colors: "from-pink-400 to-rose-500" },
  { mood: "angry", emoji: "😤", hover: "hover:bg-red-600/20 hover:border-red-600", colors: "from-red-500 to-orange-600" },
  { mood: "nostalgic", emoji: "🥺", hover: "hover:bg-amber-500/20 hover:border-amber-500", colors: "from-amber-400 to-orange-600" },
  { mood: "confident", emoji: "😎", hover: "hover:bg-purple-500/20 hover:border-purple-500", colors: "from-purple-400 to-indigo-500" },
] as const

export type Mood = (typeof MOODS)[number]["mood"]

/** What to look for on Spotify for each mood. */
export const SEARCH_TERMS: Record<Mood, string[]> = {
  happy: ["happy", "upbeat", "cheerful", "positive", "joy", "celebration"],
  sad: ["sad", "melancholy", "heartbreak", "emotional", "tears", "lonely"],
  energetic: ["energy", "pump", "workout", "power", "intense", "hype"],
  calm: ["calm", "peaceful", "relax", "chill", "zen", "meditation"],
  romantic: ["love", "romantic", "heart", "valentine", "romance", "intimate"],
  confident: ["confident", "boss", "power", "strong", "fierce", "unstoppable"],
  nostalgic: ["classic", "retro", "vintage", "throwback", "memories", "nostalgia"],
  angry: ["angry", "rage", "mad", "furious", "intense", "aggressive"],
}

const KEYWORDS: Record<Mood, string[]> = {
  happy: [
    "happy", "joy", "excited", "cheerful", "upbeat", "amazing", "awesome", "great", "fantastic",
    "wonderful", "brilliant", "thrilled", "ecstatic", "elated", "positive", "bright", "celebration"
  ],
  sad: [
    "sad", "depressed", "down", "melancholy", "blue", "lonely", "upset", "disappointed", "heartbroken",
    "miserable", "gloomy", "sorrowful", "crying", "tears", "hurt", "grief"
  ],
  angry: [
    "angry", "mad", "frustrated", "annoyed", "furious", "rage", "irritated", "pissed", "livid",
    "outraged", "heated", "aggressive", "hostile", "bitter"
  ],
  calm: [
    "calm", "peaceful", "relaxed", "chill", "serene", "zen", "tranquil", "mellow", "soothing",
    "quiet", "still", "meditative", "centered", "balanced"
  ],
  nostalgic: [
    "nostalgic", "memory", "memories", "past", "remember", "miss", "childhood", "old", "vintage",
    "throwback", "reminisce", "classic", "retro", "yesterday"
  ],
  confident: [
    "confident", "strong", "powerful", "bold", "fierce", "unstoppable", "determined", "fearless",
    "brave", "invincible", "boss", "leader", "champion"
  ],
  romantic: [
    "love", "loving", "romantic", "heart", "crush", "valentine", "passion", "intimate", "tender",
    "affection", "adore", "romance", "dating", "relationship"
  ],
  energetic: [
    "energetic", "energy", "pump", "workout", "gym", "active", "dance", "dancing", "hyped", "pumped", "electric",
    "intense", "wild", "crazy", "party", "adrenaline", "explosive"
  ],
}

/** The moods a text speaks of, strongest first, with the words that say so. Empty when it says none of them. */
export function detectMoods(text: string): { mood: Mood; words: string[] }[] {
  const said = new Set(text.toLowerCase().match(/[a-z]+/g))
  return MOODS.map(({ mood }) => ({ mood, words: KEYWORDS[mood].filter((word) => said.has(word)) }))
    .filter((found) => found.words.length > 0)
    .sort((a, b) => b.words.length - a.words.length)
    .slice(0, 3)
}
