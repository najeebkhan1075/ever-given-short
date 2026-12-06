# Ever Given - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,310,316 samples = 68.965 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.6 LU, max momentary -7.7 LUFS, max short-term -11.2 LUFS
- Stems: voice -13.6 LUFS, music -24.5 LUFS, sfx -29.2 LUFS (voice gain +7.11 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.46 dB, active (>0.1 dB) on 17.22 % of samples, >0.5 dB on 8.68 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.6 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.4 LUFS
    LRA high:  -12.8 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.62 | -11.3 | -20.9 | -43.0 | -20.8 | 9.5 | 9.0 | 3.8 |
| setting | 4.62-13.18 | -12.5 | -23.5 | -29.0 | -22.4 | 9.8 | 9.0 | 4.9 |
| action | 11.18-13.18 | -12.6 | -24.3 | -33.0 | -23.7 | 11.1 | 10.5 | 6.5 |
| storm+wedge (dropout) | 13.18-33.86 | -14.2 | -44.7 | -28.2 | -28.2 | 14.0 | 13.9 | 7.7 |
| return | 33.86-50.90 | -14.0 | -26.0 | -36.3 | -25.6 | 11.6 | 10.8 | 4.9 |
| pool | 50.90-54.72 | -14.1 | -25.6 | -31.1 | -24.5 | 10.4 | 8.7 | 6.0 |
| consequence | 54.72-58.79 | -13.2 | -23.7 | -28.7 | -23.1 | 9.9 | 9.0 | 4.0 |
| callback | 58.79-68.96 | -14.3 | -25.7 | -30.5 | -25.0 | 10.7 | 11.2 | 5.9 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, pool -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -9.5, action -10.2, return -9.6, pool -11.6, consequence -9.3, callback -10.5, dropout -10.2.

Rides (music only, dB): 4.10-4.50 s -3.0, 12.30-13.10 s -4.0, 67.90-68.80 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.6-4.6 under 'and the Moon to move it.' |
| 4.62 | 139 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.62 | 259 | full band: theme A3-A4 (cymbal) under the four-hundred-metre ship sailing for the Netherlands |
| 11.18 | 335 | action: snare roll crescendo into the dead stop |
| 13.18 | 395 | DEAD STOP on the sandstorm - music silent through the storm, the wedge, the queue and the snap |
| 33.86 | 1016 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes on 'Luckily, nobody was hurt...' |
| 50.95 | 1528 | pool: music-box theme A1-A2 over the swimming-pool analogy |
| 54.90 | 1647 | consequence: march returns soft, 6 whistlers, theme A1-A2 |
| 59.00 | 1770 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 68.20 | 2046 | final Bb chord on 'three months late', rings out, faded to silence at 68.97 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.6 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_canal (bed, integrated) | Suez canal day air: water, breeze, birds (hook-setting) | -29 | -29.0 | -42.6 | +0.00 |
| 2 | 4.617 | 138.5 | canal_murmur | watchers on the canal bank: murmur of ~18 voices | -10 | -16.0 | -29.8 | +0.00 |
| 3 | 7.538 | 226.1 | ship_horn | the Ever Given sounds her horn as she enters the canal | -8 | -14.0 | -27.6 | +0.00 |
| 4 | 13.183 | 395.5 | amb_storm (bed, integrated) | sandstorm bed: hard wind + deep rumble through the snap (storm through deadpan) | -18 | -18.0 | -31.6 | +0.00 |
| 5 | 13.183 | 395.5 | storm_hit | a sandstorm hit, winds over forty knots: big wind whoosh + sand rattle | -4 | -10.0 | -23.6 | +0.00 |
| 6 | 15.461 | 463.8 | sail_catch | the containers caught the wind like a sail: rising whoosh + flag flutter | -7 | -13.0 | -26.6 | +0.00 |
| 7 | 18.304 | 549.1 | drift_groan | the ship drifted sideways: steel groan + low water swell | -7 | -13.0 | -26.6 | +0.00 |
| 8 | 19.913 | 597.4 | bow_crunch | the bow dug into one bank: earth thud + grinding steel + splash | -5 | -11.0 | -24.6 | +0.00 |
| 9 | 21.727 | 651.8 | stern_swing | the stern swung into the other bank: groan + whoosh + splash | -6 | -12.0 | -25.6 | +0.00 |
| 10 | 23.439 | 703.2 | wedge_crash | BIG SNAP as the ship wedges across the only lane: deep boom + big splash + grinding earth | -3 | -9.0 | -22.6 | +0.00 |
| 11 | 26.128 | 783.8 | queue_horns | ships queued behind: distant horns from the waiting convoy | -11 | -17.0 | -30.6 | -0.40 |
| 12 | 27.685 | 830.5 | queue_horns2 | by day five, three hundred and sixty-nine waiting: more distant horns | -12 | -18.0 | -31.6 | +0.40 |
| 13 | 30.271 | 908.1 | snap_gasp | the snap: deep boom + a crowd gasp as the trade figure lands | -3 | -9.0 | -22.6 | +0.00 |
| 14 | 33.860 | 1015.8 | amb_canal2 (bed, integrated) | quiet canal returns: gentle water, faint birds (deadpan-pool-callback) | -30 | -30.0 | -43.6 | +0.00 |
| 15 | 37.031 | 1110.9 | groans | a few quiet groans from the bank on 'Unluckily...' | -14 | -20.0 | -34.0 | +0.00 |
| 16 | 42.246 | 1267.4 | bank_groan | the bank effect: low steel groan as the stern is pulled in | -9 | -15.0 | -28.6 | +0.00 |
| 17 | 44.138 | 1324.1 | squeeze | the water between ship and bank gets squeezed: bubbles + rushing water | -10 | -16.0 | -29.6 | +0.00 |
| 18 | 48.986 | 1469.6 | pull_splash | the stern is pulled toward the bank: water rush + small splash | -10 | -16.0 | -29.6 | +0.00 |
| 19 | 50.904 | 1527.1 | pool_splash | walking too close to the pool edge: close sloshes, drips, a toe dips in | -10 | -16.0 | -29.6 | +0.00 |
| 20 | 56.090 | 1682.7 | sign_hammer | hammer blow 1/3 on the widened-canal sign ('widened' / 'narrow' / 'world') | -8 | -14.0 | -27.6 | +0.20 |
| 21 | 56.720 | 1701.6 | sign_hammer | hammer blow 2/3 on the widened-canal sign ('widened' / 'narrow' / 'world') | -8 | -14.0 | -27.6 | +0.20 |
| 22 | 58.450 | 1753.5 | sign_hammer | hammer blow 3/3 on the widened-canal sign ('widened' / 'narrow' / 'world') | -8 | -14.0 | -27.6 | +0.20 |
| 23 | 58.790 | 1763.7 | tide_rise | the high spring tide: gentle swell + water rising around the hull | -12 | -18.0 | -31.6 | +0.00 |
| 24 | 63.510 | 1905.3 | digger_rattle | one small digger beside it: engine rattle + a metallic clink | -11 | -17.0 | -30.6 | -0.20 |
| 25 | 66.405 | 1992.2 | sail_horn | the Ever Given sails on: a farewell horn as she leaves the canal | -8 | -14.0 | -27.6 | +0.00 |
| 26 | 67.900 | 2037.0 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.6 | +0.30 |
