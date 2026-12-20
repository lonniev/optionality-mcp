- Leaderboard avatars now accept and show a patron's Nostr kind-0 `picture`.
  `normalize_avatar` stores `https://` picture URLs (glyphs still work), Profile
  and sign-in mirror the live kind-0 into the cache, and the Leaderboard
  resolves each visible npub's current picture so a stale glyph such as `🦉`
  is superseded.
