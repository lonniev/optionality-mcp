/** What `npubToHex` makes of every shape of npub a DM can be addressed with, pinned as it is. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { getPublicKey, nip19 } from "nostr-tools";
import { registerOptionality } from "../i18n/index.ts";
import { npubToHex } from "./nostr.ts";

await registerOptionality();

/** NSEC is NPUB's own secret key. */
const SECRET = new Uint8Array(32).fill(7);
const HEX = getPublicKey(SECRET);
const NPUB = nip19.npubEncode(HEX);
const INPUTS: Record<string, unknown> = {
  valid: NPUB,
  uppercase: NPUB.toUpperCase(),
  mixedCase: `N${NPUB.slice(1)}`,
  hex: HEX,
  leadingSpace: ` ${NPUB}`,
  trailingWhitespace: `${NPUB}\n`,
  nostrUri: `nostr:${NPUB}`,
  badChecksum: NPUB.slice(0, -1) + (NPUB.endsWith("q") ? "p" : "q"),
  nsec: nip19.nsecEncode(SECRET),
  note: nip19.noteEncode("22".repeat(32)),
  nprofile: nip19.nprofileEncode({ pubkey: HEX, relays: [] }),
  npub33Bytes: nip19.encodeBytes("npub", new Uint8Array(33).fill(0x33)),
  npub31Bytes: nip19.encodeBytes("npub", new Uint8Array(31).fill(0x31)),
  truncated: "npub1abc123",
  empty: "",
  null: null,
};

const said = (fn: () => unknown) => {
  try {
    return fn();
  } catch (e) {
    return `throws ${(e as Error).message}`;
  }
};
/** Text that is not bech32 shows nostr-tools' own message to the patron. */
const nostrTools = (name: string) => said(() => nip19.decode(INPUTS[name] as string));
const badNpub = (name: string) => `throws Not a valid npub: ${INPUTS[name]}`;

test("npubToHex reads an npub, lowercase or all-uppercase, and says what is wrong with anything else", () => {
  const seen = Object.fromEntries(Object.entries(INPUTS).map(([name, text]) => [name, said(() => npubToHex(text as string))]));
  assert.deepEqual(seen, {
    valid: HEX,
    uppercase: HEX,
    mixedCase: nostrTools("mixedCase"),
    hex: nostrTools("hex"),
    leadingSpace: nostrTools("leadingSpace"),
    trailingWhitespace: nostrTools("trailingWhitespace"),
    nostrUri: nostrTools("nostrUri"),
    badChecksum: nostrTools("badChecksum"),
    nsec: badNpub("nsec"),
    note: badNpub("note"),
    nprofile: badNpub("nprofile"),
    // Was the 66- and 62-hex payload, which no key has; the SDK reads only a 32-byte key.
    npub33Bytes: badNpub("npub33Bytes"),
    npub31Bytes: badNpub("npub31Bytes"),
    truncated: nostrTools("truncated"),
    empty: nostrTools("empty"),
    null: nostrTools("null"),
  });
  // The pass-through messages are nostr-tools' own, not some generic text.
  assert.equal(seen.badChecksum, `throws Invalid checksum in ${INPUTS.badChecksum}: expected "7fsn89"`);
});
