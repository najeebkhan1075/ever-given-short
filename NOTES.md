# Ever Given — build notes

## Status (2026-12-06, built — NOT rendered)

Ready:
- Script `SCRIPT.md` (queue item after Vasa/Hindenburg/Halifax/Mississippi), facts
  with sources (Wikipedia, Springer, IUMI), analogy (walking too close to the
  edge of a swimming pool). Caveat: none needed — facts as sourced.
- Voice `voice/voice.wav` — 68.965 s, 48 kHz mono, 256 words, 3.71 w/s,
  TTS speed 135, voice `avocado_v2:vdc_3756` (same steady voice as
  Vasa/Hindenburg/Mississippi). Raw render kept: `voice_raw135.wav`.
- Word timings `voice/words.json` — 256 words, 23 sentences, estimated
  timings by sentence re-synthesis (same method as Hindenburg), scale 0.8678,
  last end 68.965 s. Within-sentence boundaries ±0.1–0.3 s estimates;
  sentence starts are the reliable anchors. (Sentence-sum raw 79.468 s vs
  full 68.965 s — the largest scale correction of the series; sentence starts
  remain exact by construction.)
- Shot plan `remotion/src/videos/evergiven/story.ts` — 10 shots, TOTAL
  2069 frames (68.965 s), boundaries timed to words.json sentence starts
  (139, 395, 597, 784, 1016, 1267, 1527, 1642, 1764). Canal physics: ship
  sails +x, yaw 0 → 30° (bow digs east bank z +19, stern to west bank z −11),
  sandstorm haze 13.18–26 s, queue 0 → 369 by the snap (30.27 s), spring tide
  frees her 58.79–63.51 s. Camera keys, DOF, kicks (gust 13.18, bow 19.91,
  stern 21.73, wedge 23.44, snap 30.27 s). `shots.json` validated (covers
  0–2069). `Bridge.tsx` renamed to `EverGivenShort`, `Root.tsx` registers it;
  look values copied unchanged from the bridge/Mississippi template.
  Camera fix 2026-12-06: the first hook still showed the 60 m ship filling
  the frame edge to edge (cameras were copied from the 12 m Mississippi
  boat) — all ship-scale cameras pulled back ~2.5x. Second pass: the ship
  still cropped at both edges from across-canal cameras, so ship-scale
  cameras were re-aimed down-canal (view closer to the ship's axis, hull
  foreshortened) at ~90–140 m; re-verified with stills.
- Audio mix `audio/mix.wav` — 68.965 s exact, 48 kHz stereo 24-bit,
  −14.0 LUFS, true peak −1.2 dBTP, LRA 2.6 LU (ffmpeg ebur128 cross-check
  matches: I −14.0 LUFS, Peak −1.2 dBFS). Music +3 dB / SFX −6 dB / voice
  unchanged (voice gain +7.11 dB, same gain on every stem). Stems
  `stem_voice/music/sfx.wav` + `audio/cues.md` present (36 cue rows).
  Two bugs fixed during the build: (1) queue horns added two brass clips of
  different lengths — padded both to 1.4 s; (2) snap gasp added a 1.6 s crash
  to a 0.5 s whoa — padded the whoa to 1.6 s. Music: same Bb march theme,
  dead stop on the sandstorm (13.18 s) through the snap, warm return,
  music-box pool analogy, swung callback ending on "three months late".
  SFX: sandstorm wind, ship horn, metal groan, bow crunch, tugs, dredger,
  water, crowd gasp/groans, hammer blows, chime, tide swell.
- Canal world — `world.ts` / `cast.ts` / `toon.ts` rewritten from the
  Mississippi river copies: narrow canal (water z −15..+15, sandy banks
  15..30, embankment walls at ±15), the 400 m ship as a 60-unit hull with
  stacked colourful containers, white bridge tower and green funnel, wedged
  diagonally (yaw 30°); 8 queued ships behind her (shots 1 + 5); 4 tugs
  pushing in shot 10; the little yellow dredger beside the bow from the wedge
  on; swimming pool in the park for shot 8 (kid leans in, rings spread);
  text-free widened-canal sign in shot 9 (wedged ship + red X above, wide
  canal + green forward arrow below); sandstorm fog (fog pulls in and warms
  while the storm blows); crew on the ship deck (rotated by the ship's yaw)
  and watchers on the near sand bank; officer hammers the sign on "widened"
  56.12 / "narrow" 56.75 / "world" 58.48.
- Resilient render: `remotion/scripts/render-frames.mjs` (per-frame JPEGs,
  resume from last saved frame, ≤10-frame sub-batches, Chrome-wrapper
  SwiftShader fix, comp `EverGivenShort`) and `run-chunks-frames.sh`
  (42 × 50-frame chunks, verified skip of finished chunks). All scripts
  pass `node --check` / `bash -n`.
- `npx tsc --noEmit` clean (run after every edit, including the camera fix).

## Stills / test render
- 10 stills verified, all 10 shots, final set in `out/stills/` (x_ = first
  pass, w_ = after yaw flip, t_700 / u_1950 = final S4/S10b). Verdicts:
  hook (wedged ship across canal, queue behind), setting (whole ship in
  canal, town, bank people), sandstorm (haze over town), wedge (red bow
  wedge dug into the east sand bank, containers behind), queue/snap
  (queued ships + watchers), deadpan (townsfolk line on the quay, tower
  behind), bank effect (white tower + red stern face, gap water to the
  west bank), pool (kid at the pool's far edge, rings on the water,
  parent watching, golden light), sign (officer + pictogram legible),
  callback (tug + bow in golden sunset).
- Camera fixes (7 passes total): ship-scale cameras pulled back ~2.5x,
  down-canal re-aims, wides to 150-190 m, S6 re-aimed along the bank with
  DOF focused on the watchers, S7 re-aimed at the stern from the
  south-west, S8 pool moved east of the swing pit with the camera low
  over the pool, S10b changed to a bow-tug close-up from the east bank.
- Yaw-sign bug found by projecting camAt(7,1400) in node: three.js
  rotation.y takes local +x toward -z, but the story convention
  (bowAt/sternAt, tugs, crew, cameras) takes +x toward +z — the ship
  rendered mirrored (bow west, tower east) against every camera. Fixed
  in world.ts: hero.rotation.y = -b.yaw (tugs likewise). Verified by
  stills: stern/tower now read where the cameras aim.
- Watchers were soldiers (SOLDIER outfits inherited from Mississippi);
  switched survivors + sitters to townsfolk — canal watchers, not an army.
- 5-frame 2K test render DONE (2026-12-06 ~06:35-06:41 UTC):
  frames 60, 480, 700, 1150, 1700 via render-frames.mjs, ~89 s/frame,
  all 1440x2560, real rendered content (pixel means 159-197, not
  black/blank), in `out/test-2k/` (excluded from the repo by .gitignore).
  f700 at 2K confirms the bow wedge dug into the bank.
- `npx tsc --noEmit` clean after the final edits.

## Repo + workflow (2026-12-06)
- Repo: https://github.com/najeebkhan1075/ever-given-short (public,
  created with `gh repo create`, pushed 2026-12-06). 72 files, ~84 MB.
  No `.github/` in the repo — the workflow file is held out (see below).
- Workflow file: `/tmp/ever-given-workflow/render.yml` (5947 bytes,
  YAML-valid, 20 ranges covering 0-2068 = 2069 frames, final
  `ever-given-video.mp4`, artifact `ever-given-final`). Recreated
  2026-12-06 after /tmp was wiped (the first copy was lost with the VM
  /tmp cleanup); a backup copy is kept at
  `~/workspace/ever-given-workflow-render.yml` outside the repo.
  Includes ALL Hindenburg fixes: ffmpeg install before encode AND
  stitch, frames-XX backup artifacts before encode, ffprobe
  -count_frames nb_read_frames count check, absolute concat paths,
  image2 demuxer with -framerate 30 BEFORE -i + per-range -start_number
  (frames normalised via symlinks to %06d.jpeg), numpy+pillow install
  before short_qa.py, QA failure fails the job (no `|| echo` swallow).

## NOT done — before any render (local or GitHub)
1. GitHub Actions render (20 ranges × ~104 frames) + stitch + mux + QA
   via the workflow file. The workflow file goes in via browser (gh token
   lacks workflow scope). First run is the normal range render; watchman
   per the watchman-everywhere rule.

## Time estimates (honest, modelled not measured)
- GitHub render: Hindenburg's 2073-frame render ran in 20 parallel ranges;
  Ever Given is 2069 frames, same shape — expect a similar wall time
  (tens of minutes once the workflow is in place), plus stitch/mux/QA.
- Local fallback: ~17 h at Vasa's measured ~30 s/frame — do NOT run locally.

## Rules applied (user, standing)
- Not a single frame may be wasted, on ANY platform. Per-frame saving,
  50-frame chunks, verified skip of finished chunks, a separate watchman
  on every platform.
- Quality identical to Vasa/bridge: 2K 1440x2560, 30 fps, CRF 16,
  no captions, English steady voice, music +3 dB / SFX −6 dB.
- Payment rule (standing): NEVER pay anything — free tiers only. $0 spent here.
- Vasa was NOT disturbed: no local render started here, no Vasa files
  changed (only read: Mississippi project copied as the scaffold base).
