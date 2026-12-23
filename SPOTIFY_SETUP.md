# Connecting Moodify to Spotify

1. In the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), open the Moodify app (or create one that uses the Web API).
2. Under **Redirect URIs**, add the address people are sent back to. It has to match exactly, with the slash at the end:
   - on the web: `https://moodify-project-sable.vercel.app/`, which is set in `lib/spotify.ts`
   - on your own computer: `http://127.0.0.1:3000/` (Spotify does not accept `localhost`)
3. Set these where the app runs, in Vercel's project settings or in a `.env.local` file on your computer:

   ```
   NEXT_PUBLIC_SPOTIFY_CLIENT_ID=
   SPOTIFY_CLIENT_SECRET=
   ```

   On your own computer, also add `NEXT_PUBLIC_SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/` and open the app at that address.
4. While the Spotify app is in development mode, only people listed under **User Management** in the dashboard can connect.

The secret stays on the server. Never put it in a variable that starts with `NEXT_PUBLIC_`.
