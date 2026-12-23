export const MOODS = ["happy", "sad", "calm", "energetic", "romantic", "angry", "nostalgic", "confident"] as const

export type Mood = (typeof MOODS)[number]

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
    "wonderful", "brilliant", "thrilled", "ecstatic", "elated", "positive", "bright", "celebration",
    "happier", "joyful", "glad", "delighted", "good"
  ],
  sad: [
    "sad", "depressed", "down", "melancholy", "blue", "lonely", "upset", "disappointed", "heartbroken",
    "miserable", "gloomy", "sorrowful", "crying", "tears", "hurt", "grief",
    "unhappy", "sadness", "sadder", "heartbreak", "cry", "low", "alone", "homesick"
  ],
  angry: [
    "angry", "mad", "frustrated", "annoyed", "furious", "rage", "irritated", "pissed", "livid",
    "outraged", "heated", "aggressive", "hostile", "bitter",
    "anger", "angrier", "hate", "fuming"
  ],
  calm: [
    "calm", "peaceful", "relaxed", "chill", "serene", "zen", "tranquil", "mellow", "soothing",
    "quiet", "still", "meditative", "centered", "balanced",
    "relaxing", "relax", "cozy", "sleepy", "tired"
  ],
  nostalgic: [
    "nostalgic", "memory", "memories", "past", "remember", "miss", "childhood", "old", "vintage",
    "throwback", "reminisce", "classic", "retro", "yesterday",
    "nostalgia", "remembering", "missing"
  ],
  confident: [
    "confident", "strong", "powerful", "bold", "fierce", "unstoppable", "determined", "fearless",
    "brave", "invincible", "boss", "leader", "champion",
    "confidence", "proud", "ready"
  ],
  romantic: [
    "love", "loving", "romantic", "heart", "crush", "valentine", "passion", "intimate", "tender",
    "affection", "adore", "romance", "dating", "relationship",
    "date", "kiss"
  ],
  energetic: [
    "energetic", "energy", "pump", "workout", "gym", "active", "dance", "dancing", "hyped", "pumped", "electric",
    "intense", "wild", "crazy", "party", "adrenaline", "explosive"
  ],
}

const NO = new Set(["not", "no", "never", "without", "hardly", "neither", "nor", "stopped", "isnt", "arent", "wasnt", "werent", "dont", "doesnt", "didnt", "cant", "cannot", "couldnt", "wont", "wouldnt", "aint", "havent", "hasnt"])

/**
 * Is the word at this place denied, as in "not very happy"? "Not only happy" and "can't stop dancing" deny nothing,
 * and "never been happier" or "couldn't be more relaxed" says the most of it.
 */
function denied(words: string[], at: number): boolean {
  for (let i = at - 1; i >= Math.max(0, at - 3); i--) {
    if (["only", "just", "stop", "wait", "help"].includes(words[i])) return false
    if (["never", "couldnt", "cant", "cannot"].includes(words[i]) && (/[^r]er$/.test(words[at]) || words.slice(i, at).includes("more"))) return false
    if (NO.has(words[i])) return true
  }
  return false
}

/** The moods a text speaks of, strongest first, with the words that say so. Empty when it says none of them. */
export function detectMoods(text: string): { mood: Mood; words: string[] }[] {
  const said = new Map<Mood, Set<string>>()
  const say = (mood: Mood, word: string) => said.set(mood, (said.get(mood) ?? new Set()).add(word))
  // A denial reaches no further than its own part of the sentence.
  for (const part of text.toLowerCase().replace(/['’]/g, "").split(/[^a-z\s-]+|\b(?:but|and|though|because|so)\b/)) {
    const words = part.match(/[a-z]+/g) ?? []
    words.forEach((word, i) => {
      for (const mood of MOODS) {
        if (!KEYWORDS[mood].includes(word)) continue
        if (!denied(words, i)) say(mood, word)
        else if (mood === "happy") say("sad", `not ${word}`)
      }
    })
  }
  return MOODS.flatMap((mood) => (said.has(mood) ? [{ mood, words: [...said.get(mood)!] }] : []))
    .sort((a, b) => b.words.length - a.words.length)
    .slice(0, 3)
}
