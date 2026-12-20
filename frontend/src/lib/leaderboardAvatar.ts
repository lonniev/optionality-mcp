/** Leaderboard avatars: live Nostr kind-0 pictures over the cached store value. */

import { npubCard } from "@tollbooth-dpyc/web";

const HTTPS_PICTURE = /^https:\/\/\S+$/;
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const MAX_GLYPH_LEN = 16;
const MAX_URL_LEN = 2048;

/** A kind-0 picture the Avatar component can render as an image. */
export function httpsPicture(value: string | null | undefined): string {
  const cleaned = (value ?? "").trim();
  if (!cleaned || cleaned.length > MAX_URL_LEN) return "";
  if (!HTTPS_PICTURE.test(cleaned)) return "";
  return cleaned;
}

/**
 * Prefer a live kind-0 `picture` when it is an https URL. While the lookup
 * is in flight, or when the patron has no picture, keep the cached glyph
 * or previously mirrored URL from `leaderboard_stats.avatar`.
 */
export function resolveLeaderboardAvatar(
  cached: string | null | undefined,
  livePicture: string | null | undefined,
): string | null {
  const live = httpsPicture(livePicture);
  if (live) return live;
  const fallback = (cached ?? "").trim();
  return fallback || null;
}

/**
 * After an https image fails to load, fall back to the cached avatar when
 * that value is a different glyph or URL. A cached copy of the same broken
 * URL is dropped so Avatar can show its default glyph.
 */
export function avatarAfterLoadFailure(
  shown: string | null | undefined,
  cached: string | null | undefined,
): string | null {
  const current = (shown ?? "").trim();
  const fallback = (cached ?? "").trim();
  if (httpsPicture(current) && fallback && fallback !== current) return fallback;
  if (httpsPicture(current)) return null;
  return current || fallback || null;
}

/**
 * What Profile / sign-in should write into `patrons.avatar`.
 *
 * - https picture → the URL
 * - short glyph → the glyph (kind-0 cannot carry it)
 * - empty → "" so the store clears
 * - other schemes / overlong junk → `undefined` (leave the cache alone)
 */
export function avatarPatchFromKind0(picture: string | null | undefined): string | undefined {
  const cleaned = (picture ?? "").trim();
  if (!cleaned) return "";
  const url = httpsPicture(cleaned);
  if (url) return url;
  if (SCHEME.test(cleaned)) return undefined;
  if (cleaned.length <= MAX_GLYPH_LEN) return cleaned;
  return undefined;
}

export interface Kind0MirrorSource {
  name?: string;
  display_name?: string;
  about?: string;
  picture?: string;
}

export interface Kind0MirrorPatch {
  display_name?: string;
  avatar?: string;
  bio?: string;
}

/**
 * Fields worth writing. Empty display names are skipped (the store rejects them).
 *
 * `fromRelay`: a kind-0 read never carries a local glyph, so an empty picture
 * must not clear `patrons.avatar`. A publish draft can clear or keep a glyph.
 */
export function kind0MirrorPatch(
  profile: Kind0MirrorSource,
  { fromRelay = false }: { fromRelay?: boolean } = {},
): Kind0MirrorPatch {
  const patch: Kind0MirrorPatch = {};
  const displayName = (profile.display_name || profile.name || "").trim();
  if (displayName) patch.display_name = displayName;
  if (fromRelay) {
    const live = httpsPicture(profile.picture);
    if (live) patch.avatar = live;
  } else {
    const avatar = avatarPatchFromKind0(profile.picture);
    if (avatar !== undefined) patch.avatar = avatar;
  }
  if (typeof profile.about === "string") patch.bio = profile.about;
  return patch;
}

export type PictureLookup = (npub: string) => Promise<string>;

/** Look up each npub's kind-0 picture through the shared `npubCard` cache. */
export async function livePictureFor(npub: string): Promise<string> {
  try {
    const card = await npubCard(npub);
    return httpsPicture(card.picture);
  } catch {
    return "";
  }
}

/** Resolve live pictures for every visible leaderboard npub. */
export async function loadLivePictures(
  npubs: readonly string[],
  lookup: PictureLookup = livePictureFor,
): Promise<Record<string, string>> {
  const unique = [...new Set(npubs.filter(Boolean))];
  const entries = await Promise.all(
    unique.map(async (npub) => [npub, await lookup(npub)] as const),
  );
  const out: Record<string, string> = {};
  for (const [npub, picture] of entries) {
    if (picture) out[npub] = picture;
  }
  return out;
}
