/** Mirror a patron's Nostr kind-0 into Optionality's leaderboard cache. */

import { fetchProfile, getStoredNpub, type Kind0 } from "@tollbooth-dpyc/web";
import { setProfile } from "./mcp";
import { kind0MirrorPatch } from "./leaderboardAvatar";

/** Best-effort cache write. Never blocks publish, sign-in, or Profile. */
export function mirrorKind0ToStore(
  profile: Kind0,
  opts: { fromRelay?: boolean } = {},
): void {
  const patch = kind0MirrorPatch(profile, opts);
  if (Object.keys(patch).length === 0) return;
  void setProfile(patch).catch(() => { /* cache mirror is best-effort */ });
}

/** Read the live kind-0 and copy picture / name / bio into the store. */
export async function refreshKind0Cache(npub: string = getStoredNpub()): Promise<void> {
  if (!npub) return;
  try {
    const profile = await fetchProfile(npub);
    if (profile) mirrorKind0ToStore(profile, { fromRelay: true });
  } catch {
    /* silent — the leaderboard still resolves pictures live */
  }
}
