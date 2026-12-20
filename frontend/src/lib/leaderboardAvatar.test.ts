/** Leaderboard avatar resolution: live kind-0 pictures win, cached glyphs remain the fallback. */

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avatarAfterLoadFailure,
  avatarPatchFromKind0,
  httpsPicture,
  kind0MirrorPatch,
  loadLivePictures,
  resolveLeaderboardAvatar,
} from "./leaderboardAvatar.ts";

const OWL = "🦉";
const LIVE = "https://cdn.example/patron.png";
const CACHED_URL = "https://cdn.example/old.png";

test("httpsPicture accepts a trimmed https URL and rejects other schemes", () => {
  assert.equal(httpsPicture(`  ${LIVE}  `), LIVE);
  assert.equal(httpsPicture("http://cdn.example/patron.png"), "");
  assert.equal(httpsPicture("javascript:alert(1)"), "");
  assert.equal(httpsPicture("data:image/png;base64,abc"), "");
  assert.equal(httpsPicture(OWL), "");
  assert.equal(httpsPicture(""), "");
});

test("resolveLeaderboardAvatar prefers a live kind-0 picture over a stale glyph", () => {
  assert.equal(resolveLeaderboardAvatar(OWL, LIVE), LIVE);
  assert.equal(resolveLeaderboardAvatar(CACHED_URL, LIVE), LIVE);
});

test("resolveLeaderboardAvatar keeps the cached avatar while loading or when kind-0 has no picture", () => {
  assert.equal(resolveLeaderboardAvatar(OWL, undefined), OWL);
  assert.equal(resolveLeaderboardAvatar(OWL, ""), OWL);
  assert.equal(resolveLeaderboardAvatar(OWL, "http://insecure.example/a.png"), OWL);
  assert.equal(resolveLeaderboardAvatar(null, null), null);
});

test("avatarAfterLoadFailure falls back to the cached glyph when the live image breaks", () => {
  assert.equal(avatarAfterLoadFailure(LIVE, OWL), OWL);
  assert.equal(avatarAfterLoadFailure(LIVE, LIVE), null);
  assert.equal(avatarAfterLoadFailure(OWL, OWL), OWL);
});

test("avatarPatchFromKind0 mirrors https pictures and glyphs, clears empty, skips bad schemes", () => {
  assert.equal(avatarPatchFromKind0(LIVE), LIVE);
  assert.equal(avatarPatchFromKind0(OWL), OWL);
  assert.equal(avatarPatchFromKind0(""), "");
  assert.equal(avatarPatchFromKind0(undefined), "");
  assert.equal(avatarPatchFromKind0("javascript:alert(1)"), undefined);
  assert.equal(avatarPatchFromKind0("http://cdn.example/a.png"), undefined);
});

test("kind0MirrorPatch stores an https picture and a published glyph", () => {
  assert.deepEqual(
    kind0MirrorPatch({
      display_name: "Ada",
      picture: LIVE,
      about: "trader",
    }),
    { display_name: "Ada", avatar: LIVE, bio: "trader" },
  );
  assert.equal(kind0MirrorPatch({ picture: OWL }).avatar, OWL);
});

test("kind0MirrorPatch clears an empty published picture and skips a non-https scheme", () => {
  assert.equal(kind0MirrorPatch({ picture: "" }).avatar, "");
  assert.equal("avatar" in kind0MirrorPatch({ picture: "javascript:alert(1)" }), false);
});

test("kind0MirrorPatch from a relay read writes https pictures and leaves a missing picture alone", () => {
  assert.equal(kind0MirrorPatch({ picture: LIVE }, { fromRelay: true }).avatar, LIVE);
  assert.equal("avatar" in kind0MirrorPatch({ picture: "" }, { fromRelay: true }), false);
  assert.equal("avatar" in kind0MirrorPatch({}, { fromRelay: true }), false);
});

test("kind0MirrorPatch omits an empty display name so set_profile does not fail", () => {
  assert.equal("display_name" in kind0MirrorPatch({ display_name: "  ", picture: OWL }), false);
  assert.equal(kind0MirrorPatch({ name: "Ada" }).display_name, "Ada");
});

test("loadLivePictures asks the shared lookup once per npub and drops empty pictures", async () => {
  const seen: string[] = [];
  const pictures = await loadLivePictures(
    ["npub1a", "npub1b", "npub1a", ""],
    async (npub) => {
      seen.push(npub);
      return npub === "npub1a" ? LIVE : "";
    },
  );
  assert.deepEqual(seen.sort(), ["npub1a", "npub1b"]);
  assert.deepEqual(pictures, { npub1a: LIVE });
});
