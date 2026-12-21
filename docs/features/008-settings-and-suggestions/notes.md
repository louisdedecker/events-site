# Feature 008: notes · autoplay of the preview on phones

Spec M14, M15; task 1. What plays by itself on a phone, why, and what was done about it.

## Why a phone may stay silent
A browser lets a page play sound by itself only right after a tap ("user activation"). Phones are the strictest:
- **iPhone Safari** (every browser on an iPhone uses Safari's engine): `play()` must be called **during** the tap (the
  click handler), or on an `<audio>` element that was already started once during a tap. An `<audio autoplay>` that
  appears later (after a `fetch`) is refused.
- **Android Chrome**: after a tap on the page, the page may play sound for a while ("sticky activation"); an `<iframe>`
  gets that right only when the page passes it on (`allow="autoplay"`), and what the page inside does with it is its
  own choice.

What the preview does after the tap on ▶ (or a card, an arrow, a swipe): it opens the pop-up, **then** asks
`/api/artist-audio`, **then** shows the player. So the player always comes after the tap:
- **Deezer widget**: Deezer's page in an `<iframe>` with `?autoplay=1`. It loads after the tap, on another site;
  nothing on our side can call `play()` inside it.
- **iTunes clips**: our own `<audio>`. We can start them from the tap (below).

## What was done (task 1)
- **iTunes clips: primed audio.** During the tap, `primeAudio()` (`src/lib/previews/autoplay.ts`) plays 0.1 s of
  silence (a WAV in a `data:` URL, no request) on one `<audio>` element, which unlocks that element. When the answer
  arrives, the first clip plays **in that element** (`PrimedClip`, `src/components/event-cell/songs.tsx`): its `src`
  changes, `play()` is allowed. The same element is reused for every event (each tap primes it again). Phones only: a
  computer keeps `<audio autoPlay>` as before. Refused anyway: the player stays, paused, and waits for a tap.
  "One clip at a time" and `preview-clip` (only for the clips the user starts) stay.
- **Deezer widget: no `?autoplay=1` on a phone** (`PHONE_QUERY`, `src/lib/phone.ts`): the widget shows with its play
  button and waits for a tap, like in the chat. The Deezer widget stays the player on phones (M15).
- The rule, one function: `playsByItself(player, device)` (computer: both; phone: iTunes only), unit-tested in
  `autoplay.test.ts`.

## How to test
- Dev, from a phone on the same Wi-Fi: `npm run dev` (it listens on every address), then open the Mac's address
  (`http://10.0.0.31:3000`, in `src/lib/dev-hosts.ts`). Or the prod site after the deploy.
- **Deezer event**: `/en/events?q=warhaus` → ▶ Preview on "Warhaus".
- **iTunes event**: `/en/events?q=muriel%20robin` → ▶ Preview on "Muriel Robin" (comedy at Forest National, 2028-01-29:
  Deezer has no match, iTunes has her songs; iTunes answers are rare, most artists are on Deezer).
- Then ‹ › (or a swipe) to the next events: each tap starts the next event's player the same way.

## Results
Expected from the browser rules above; the column "Tested" is the user's test on real phones (STOP of task 1, 2026-12-21).

| Browser | Player | Before task 1 | Now (expected) | Tested |
|---|---|---|---|---|
| computer (Chrome, Safari, Firefox) | Deezer widget | plays | plays (unchanged) | plays ✅ |
| computer | iTunes clips | plays | plays (unchanged) | plays ✅ |
| iPhone Safari | Deezer widget | doesn't play, the widget looks stuck (the user's report) | waits for a tap | waits for a tap ✅ |
| iPhone Safari | iTunes clips | doesn't play (`<audio autoplay>` after the fetch) | plays (primed element) | plays ✅ |
| Android Chrome | Deezer widget | not known | waits for a tap | waits for a tap ✅ |
| Android Chrome | iTunes clips | likely plays (sticky activation) | plays (primed element) | plays ✅ |

If the test shows the Deezer widget does play by itself on Android Chrome: the rule can only tell a phone from a
computer, not one browser from another (spec, "Limits and edge cases"), so the widget keeps waiting for a tap on every
phone.
