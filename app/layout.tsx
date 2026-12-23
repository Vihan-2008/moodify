import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Moodify - Spotify playlists for your mood",
  description: "Say how you feel and get a Spotify playlist that matches.",
}

export const viewport: Viewport = { themeColor: "#efebf8" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
