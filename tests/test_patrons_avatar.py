"""Avatar validation and leaderboard cache propagation.

``normalize_avatar`` used to cap every value at 16 characters, which rejected
Nostr kind-0 ``picture`` URLs and left stale emoji glyphs on the leaderboard.
These tests pin the glyph path and cover https URLs, rejected schemes, and
``set_avatar`` write-through to ``leaderboard_stats``.
"""

from __future__ import annotations

import pytest

from db import patrons


def test_normalize_avatar_keeps_short_emoji_and_tokens() -> None:
    assert patrons.normalize_avatar("  🦉  ") == "🦉"
    assert patrons.normalize_avatar("bull") == "bull"
    assert patrons.normalize_avatar("1234567890123456") == "1234567890123456"


def test_normalize_avatar_accepts_https_picture_urls() -> None:
    url = "https://cdn.example/patron.png?size=256"
    assert patrons.normalize_avatar(f"  {url}  ") == url
    long_url = "https://cdn.example/" + ("a" * 200)
    assert patrons.normalize_avatar(long_url) == long_url


def test_normalize_avatar_empty_clears() -> None:
    assert patrons.normalize_avatar("") == ""
    assert patrons.normalize_avatar("   ") == ""


@pytest.mark.parametrize(
    "bad",
    [
        "http://cdn.example/patron.png",
        "javascript:alert(1)",
        "data:image/png;base64,abc",
        "data:x",
        "https://cdn.example/has space.png",
        "https://cdn.example/foo\nbar",
        "https://",
        "https://cdn.example/" + ("a" * 2048),
        "12345678901234567",
        "owl\x00",
    ],
)
def test_normalize_avatar_rejects_bad_schemes_lengths_and_controls(bad: str) -> None:
    with pytest.raises(ValueError):
        patrons.normalize_avatar(bad)


async def test_set_avatar_propagates_https_url_to_leaderboard(monkeypatch) -> None:
    calls: list[tuple[str, tuple]] = []

    async def fake_upsert(npub: str) -> None:
        calls.append(("upsert", (npub,)))

    async def fake_execute(query: str, *args):
        calls.append((query, args))
        return {}

    monkeypatch.setattr(patrons, "upsert_patron", fake_upsert)
    monkeypatch.setattr(patrons, "execute", fake_execute)

    url = "https://cdn.example/patron.png"
    stored = await patrons.set_avatar("npub1test", url)
    assert stored == url
    patron_updates = [c for c in calls if "UPDATE patrons SET avatar" in c[0]]
    board_updates = [c for c in calls if "UPDATE leaderboard_stats SET avatar" in c[0]]
    assert patron_updates and patron_updates[0][1] == ("npub1test", url)
    assert board_updates and board_updates[0][1] == ("npub1test", url)


async def test_set_avatar_clears_empty_on_patron_and_leaderboard(monkeypatch) -> None:
    calls: list[tuple[str, tuple]] = []

    async def fake_upsert(npub: str) -> None:
        return None

    async def fake_execute(query: str, *args):
        calls.append((query, args))
        return {}

    monkeypatch.setattr(patrons, "upsert_patron", fake_upsert)
    monkeypatch.setattr(patrons, "execute", fake_execute)

    stored = await patrons.set_avatar("npub1test", "  ")
    assert stored == ""
    assert any(c[1] == ("npub1test", None) for c in calls if "patrons SET avatar" in c[0])
    assert any(c[1] == ("npub1test", None) for c in calls if "leaderboard_stats SET avatar" in c[0])
