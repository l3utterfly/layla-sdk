# Layla SDK Diagnostics

A mini-app that exercises **every public `@layla-network/sdk` endpoint** plus the
**per-lane concurrency** behaviour, and reports pass / fail / skip for each. It's
the one-shot sanity test we keep updated as the SDK changes.

It imports the SDK straight from the sibling source (`../../../src/index`), like
the other examples.

## Two ways to run

- **In a browser (`npm run dev`)** — there's no native host, so `main.tsx`
  installs the browser mock, which answers every endpoint. The whole suite goes
  green with no host involved. Good for checking the SDK and this app itself.
- **On the host** — `npm run build` produces an importable mini-app in `dist/`.
  Its `index.html` is self-contained (via `vite-plugin-singlefile`), while
  `app.json`, `icon.png`, and `thumbnail.png` provide the Layla metadata and
  artwork. Zip the *contents* of `dist/` at the archive root and import it into
  Layla. The same app then drives the **real** bridge, so it verifies the host's
  protocol implementation.

The banner in the toolbar shows which environment was detected: *Browser mock*,
*Native host bridge*, or *No bridge detected*.

## Using it

- **Run all** runs every check except the *heavy* ones. Tick **include heavy** to
  also run the chat interfaces, tool calling, out-of-band messages, TTS
  synthesis/playback, image
  generation, video generation, music generation, the microphone, and the
  background-audio player.
- Each check (and each group) has its own **Run** button.
- **Rerun failures** re-runs only what failed.
- Each check has an expandable **Log** section containing plain text. Checks can
  write their own multiline diagnostic format; checks without custom log output
  show their result detail there instead.

Most checks have a 45s watchdog, so a missing or broken endpoint fails loudly
instead of hanging. On-device generation endpoints (TTS synthesis, image
generation, video generation, music generation) are designed to run for a long
time, so they are exempt from the watchdog and run until the host responds.

The Chat group also sends the same user message in two sequential completions
with unrelated system prompts. Each prompt requires a different marker word,
which verifies that the host replaces the active system prompt between calls.
Its log preserves both complete responses for debugging.

## Decision model checks

The **Classifier** group has four *safe* checks for `layla.classifier.decision`,
all included in **Run all**:

- **decision.getStatus** — validates the status shape and reports the provider,
  whether it is installed, and its limits. It passes when no model is installed:
  `available: false` is a valid answer.
- **decision.make (noul + choice + score)** — asks one question of each type
  about one state and checks every answer: its type, that probabilities lie
  between 0 and 1 and add up to 1 over exactly the question's options, that the
  choice is one of the options, and that the score and legend match the levels.
- **decision.make (JSON state, option list)** — sends the state as JSON and a
  choice whose `criteria` is a plain list of names.
- **decision.make rejects a request with no questions** — a malformed request
  must reject with a `LaylaError`.

The two answering checks *skip* when `getStatus` reports no installed model.
They validate shape only, not whether the answers are right: the full response
is in each check's log. The browser mock answers every question undecided (even
probabilities), which is enough to turn them green.

## Image tag dictionary checks

The **Image tag dictionaries** group covers all seven `layla.images` tag APIs and
is included in **Run all** without **include heavy**. It checks discovery,
paginated browsing (including count-only pages), exact and missing-name lookups,
create/update/rename, deletion and repeated deletion, and name/prefix/alias
search with category filtering. The `suggestTags` check exercises the native
picker's ranked fuzzy/alias path, checks bounded and blank-query results, and
logs first-after-edit versus repeated-call latency without imposing a device
speed threshold. Browser mode uses the mock's approximate name/alias scorer.

The write and search checks create unique `[diagnostics]` tags in the first
available dictionary and remove their original and renamed names in `finally`,
including after Stop. Existing tags are read but never edited. Cleanup failures
fail the check and log the temporary name so it can be removed manually.
Every check can run independently. If there are no dictionaries, discovery
passes with an empty list and the other six checks skip; create or import a
dictionary in the host tag manager and rerun them. Browser mode uses the SDK
mock's default `mock/tags.csv` dictionary.

## The tool-calling check

`tool calling (tools -> tool_calls -> result -> answer)` runs a full tool loop
and is *heavy*. It offers one tool that returns a code the model cannot know or
guess, runs whatever call the model asks for, feeds the result back as a `tool`
message, and fails unless the final answer carries that code. So it proves the
whole path end to end: `tools` reaching the model, the host's `<tool_call>`
markup being read back into `message.tool_calls`, `finish_reason` switching to
`tool_calls`, the call's id surviving the round trip, and the model actually
using what the tool returned.

It **skips** on a host older than **v7.5.0**, which is where tool calling
starts — older hosts drop `tools` before the request leaves the SDK. The
browser mock reports `v7.5.0` and stands in for a model that uses its tools, so
the check runs there too.

It is exempt from the watchdog: it takes at least two full generations, plus
the prompt reprocessing between them, which on-device runs well past 45s. Its
log records every round — `finish_reason`, the prose, and each call with its
arguments and id — so a model that answers without calling the tool, or calls
it with the wrong arguments, is visible rather than just a red dot.

## The Layla Cloud check

`login (access token)` asks the host for the access token of the Layla Cloud
account signed in on the device. It passes when the host returns a non-empty
token, and reports *skip* when it returns `null` — no account is signed in, or
the user declined the login — since that is a valid answer rather than a broken
endpoint. The log records the token's length and first few characters only,
never the token itself: it is a live bearer credential.

It is *safe* (it runs with **Run all**), but exempt from the watchdog, because
the host may put an interactive sign-in in front of the user, which easily
outlasts 45s. The browser mock answers with a placeholder token, so the check is
green there without a real account.

## The out-of-band message checks

The **Contextual** group has four *heavy* checks for
`contextual.sendOutOfBandMessage`, each of which runs a generation:

- **plain text** — asks for a single marker word and fails unless the reply
  contains it.
- **+jsonSchema** — sends a JSON Schema and validates the reply against it.
  Because `jsonSchema` is best-effort, a reply that isn't schema-shaped JSON is
  a *skip* (the engine doesn't constrain decoding), not a fail.
- **+imageBase64** — attaches the bundled `icon.png` and passes on any
  non-empty reply; whether the description is accurate depends on the engine's
  vision support.
- **abort** — aborting an in-flight request must reject with `LaylaAbortError`.
  On the host this also sends a `cancel` stamped with the request's id.

Each check logs the full reply. The browser mock answers the plain-text check
by echoing the question and the schema check with schema-shaped JSON, so all
four are green there.

## Concurrency checks

The **Concurrency** group covers the per-lane bridge change:

- **cross-lane** — a fast `db.executeSql` fired alongside a slow chat stream must
  finish first (it isn't stuck behind the generation in a global queue).
- **fan-out** — one read per surface fired at once; wall time should be far below
  their sum.
- **same-lane** — two simultaneous chat generations each return their own answer
  (no cross-talk).
- **error isolation** — a failing request must not take down a concurrent healthy
  one. This one **requires the host to echo request ids**: if it fails on the
  host (the healthy request also dies), the host isn't attributing errors by id
  yet. It reports *skip* under the browser mock, which is id-less by design.

## Notes for the host run

The media group includes these pinned-model checks:

- **images.generateImage (+referenceImages)** — **heavy**, using
  `qwen-image-2.1-turbo-htp`. Sends `apple.png` as a base64 image data URI in
  `referenceImages`, asking to turn the red apple green while retaining the blue
  mug and composition. This uses native reference conditioning, without an
  img2img base image.
- **nightmareMobile.getModels** — safe; lists model IDs, downloaded state,
  limits and saved settings, and checks a downloaded `wan22_ti2v_turbo` reports
  its settings, preview support and `max_frames` on current hosts.
- **nightmareMobile.generateVideo (+image, progress, settings)** — **heavy**,
  using `wan22_ti2v_turbo`. Animates the same apple image at 512x320, 25 frames,
  24 FPS, seed 42. On current hosts it asks for a 330 px height and 24 frames
  (rounded to 320 and 25), a negative prompt, start image strength 0.8 and
  previews, plus a `vaceStrength` and an end image the model cannot use, and
  checks the reported `settings`: rounded size and frames, the applied values,
  previews received, and the unusable settings ignored. Older hosts get the
  exact values only. Verifies the MP4 data URI, returned metadata, and phase
  progress either way.

Both heavy checks are excluded from **Run all** unless **include heavy** is
enabled, and are exempt from the watchdog. They skip with the exact model ID
when the pinned model is not installed; there is no fallback to another model.
Download the Qwen model in Local Dream and the WAN model in Nightmare Mobile
before running them on-device. Generation uses the host's current model settings
apart from the explicit API overrides.

`public/apple.png` is copied unchanged from the Local Dream integration-test
output at
`Layla/modules/local-dream/tests/out/windows-sdcpp/20261107-021601-316f9b59/vulkan-qwen21turbo/txt2img_0.png`.
It depicts a red apple beside a blue mug on a wooden table. Vite copies it to
`dist/apple.png`; include it when zipping the contents of `dist/`. Both checks
fetch `./apple.png` and convert its bytes to a data URI at runtime.

The browser mock advertises the pinned Qwen model and already includes the WAN
model. Its image and video outputs are placeholders; the checks verify the API
round trips, not whether the apple was visually edited or animated correctly.

- *Heavy* checks include chat interfaces, tool calling, and operations with real
  host side effects (audio playback, image generation, video generation, music
  generation, microphone access). Leave them off unless you're testing them.
- The video-generation check downloads the bundled `icon.png` with a relative
  URL, converts it to a PNG data URI, and asks NeoDragon to animate it at native
  resolution. It validates the returned MP4 metadata without logging the large
  encoded video.
- Write checks are labelled and use `[diagnostics]` content. The scheduled-chat
  and scheduled-notification checks cancel what they create; the notification
  probe uses the mini-app's bundled `icon.png` and verifies it disappears from
  the pending list.
