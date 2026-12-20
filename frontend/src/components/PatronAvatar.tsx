import { useEffect, useState } from "react";
import { Avatar } from "@tollbooth-dpyc/web/react";
import { avatarAfterLoadFailure, httpsPicture } from "../lib/leaderboardAvatar";

/**
 * Shared Avatar, with a fallback when an https picture fails to load.
 * Glyphs and cached URLs stay visible while a live kind-0 lookup is in flight.
 */
export default function PatronAvatar({
  value,
  fallback,
  size = 40,
}: {
  value?: string | null;
  fallback?: string | null;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const url = httpsPicture(value);
    if (!url) return;
    let live = true;
    const img = new Image();
    img.onload = () => {
      if (live) setFailed(false);
    };
    img.onerror = () => {
      if (live) setFailed(true);
    };
    img.referrerPolicy = "no-referrer";
    img.src = url;
    return () => {
      live = false;
    };
  }, [value]);

  const shown = failed ? avatarAfterLoadFailure(value, fallback) : value;
  return <Avatar value={shown} size={size} />;
}
