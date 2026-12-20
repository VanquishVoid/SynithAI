# Synchronized Elite lyrics test report

20 December 2026 · Local PostgreSQL 17 · Production client build · Playwright

The development branch matched all 45 local recordings on artist, title, media filename and original duration. Tests that changed data used a disposable catalog and test listeners. The original media and the Neon data were left unchanged.

## Results

- The player rendered 1,690 selectable timed lines across 45 distinct song IDs. The live provider run passed 45 automatic transitions and 90 line seeks with no browser errors or failed requests. There were 41 plain-text and four timed tracks in the earlier build.
- For each recording, playback began just before one cue. The check required that line to become active within 500 ms of its timestamp. While paused, the test clicked a later line and then an earlier one. Both the active line and media position had to match, with a seek tolerance of 120 ms.
- The player passed rapid track switching, rewind before the first line, fractional seeks while paused, keyboard activation, manual scrolling and resuming Follow. At 1366 × 820 and 390 × 844 the active line was visible and there was no horizontal page overflow. Synthetic cues exercised specific edge cases without publishing lyrics.
- Standard requests returned HTTP 403 for all 45 tracks. The locked player offered the upgrade prompt without fetching lyrics. A signed-out request returned 401. The song list excluded lyrics.
- Server tests cover provider failures, wrong recordings, matched Genius links, video cuts, artist overrides, cached results after a downgrade and the partial MP3 byte ranges.

These checks verify the playback clock against the cue data. They do not independently validate every lyric against the sung words. No public deployment was tested.

## Recording limitations

- **BEAUTY IN DEATH** ends at 1:43.42. Its MP3 header advertised 4:24. The stream checks the original file hash and corrects the frame count and seek metadata in memory. The player labels the clip and shows 31 cues. The missing audio needs a complete authorized replacement.
- **Roommates (Music Video)** has a measured 32.3-second lead-in relative to the studio track. Only the two matched vocal sections are timed. The highlight clears at 2:35.30 because the later edit differs from the studio version. Dialogue and the unmatched ending have no timed lines.
- **Just** and **Street Spirit (Fade Out)** use estimated offsets of +13.0 and +0.5 seconds for the catalog recordings. These corrections are specific to the matched files. Check them by ear before release.

## Per-track results

Rows follow the local import order. Times are seconds from the start of playback. Counts exclude blank cues and timestamps beyond the playable audio.

| # | Recording | Lines | First cue | Last cue | Auto advance | Seeks |
| ---: | --- | ---: | ---: | ---: | --- | ---: |
| 1 | Planet Telex | 27 | 41.07 | 223.47 | Pass | 2/2 |
| 2 | The Bends | 43 | 44.93 | 234.49 | Pass | 2/2 |
| 3 | High and Dry | 36 | 27.68 | 248.40 | Pass | 2/2 |
| 4 | Fake Plastic Trees | 34 | 2.99 | 252.96 | Pass | 2/2 |
| 5 | Bones | 16 | 29.43 | 151.42 | Pass | 2/2 |
| 6 | (Nice Dream) | 30 | 22.45 | 217.75 | Pass | 2/2 |
| 7 | Just | 35 | 31.46 | 242.67 | Pass | 2/2 |
| 8 | My Iron Lung | 55 | 20.03 | 272.09 | Pass | 2/2 |
| 9 | Bullet Proof ... I Wish I Was | 16 | 40.86 | 190.86 | Pass | 2/2 |
| 10 | Black Star | 33 | 20.15 | 231.80 | Pass | 2/2 |
| 11 | Sulk | 20 | 21.90 | 203.58 | Pass | 2/2 |
| 12 | Street Spirit (Fade Out) | 22 | 14.44 | 236.63 | Pass | 2/2 |
| 13 | Creep | 37 | 18.29 | 222.79 | Pass | 2/2 |
| 14 | Let Down | 39 | 22.38 | 272.60 | Pass | 2/2 |
| 15 | Lift | 44 | 25.98 | 234.65 | Pass | 2/2 |
| 16 | Yellow | 37 | 33.44 | 257.18 | Pass | 2/2 |
| 17 | Fix You | 27 | 11.31 | 270.44 | Pass | 2/2 |
| 18 | Fix You | 27 | 11.31 | 270.44 | Pass | 2/2 |
| 19 | Earrings | 39 | 1.00 | 149.22 | Pass | 2/2 |
| 20 | Earrings | 39 | 1.00 | 149.22 | Pass | 2/2 |
| 21 | Roommates | 27 | 19.98 | 206.41 | Pass | 2/2 |
| 22 | Roommates (Music Video) | 16 | 52.28 | 151.39 | Pass | 2/2 |
| 23 | On My Shoulder | 44 | 2.36 | 167.00 | Pass | 2/2 |
| 24 | Sweet Boy | 26 | 0.00 | 129.14 | Pass | 2/2 |
| 25 | 4Me 4Me | 47 | 0.63 | 205.45 | Pass | 2/2 |
| 26 | Mr. Incorrect | 42 | 0.12 | 135.32 | Pass | 2/2 |
| 27 | Mr. Incorrect | 42 | 0.12 | 135.32 | Pass | 2/2 |
| 28 | Into It | 40 | 29.33 | 185.60 | Pass | 2/2 |
| 29 | Swim | 51 | 9.14 | 204.88 | Pass | 2/2 |
| 30 | Angeline | 33 | 14.25 | 190.06 | Pass | 2/2 |
| 31 | Anchor Tattoo | 38 | 6.88 | 202.76 | Pass | 2/2 |
| 32 | Roxanne | 41 | 34.05 | 208.78 | Pass | 2/2 |
| 33 | HEAVEN AND BACK | 62 | 19.76 | 225.03 | Pass | 2/2 |
| 34 | BEAUTY IN DEATH | 31 | 6.78 | 102.62 | Pass | 2/2 |
| 35 | DEMON TIME | 43 | 12.76 | 162.57 | Pass | 2/2 |
| 36 | One Last Time | 45 | 9.29 | 188.25 | Pass | 2/2 |
| 37 | Break Free | 45 | 6.53 | 193.25 | Pass | 2/2 |
| 38 | Best Mistake | 51 | 12.25 | 219.79 | Pass | 2/2 |
| 39 | Be My Baby | 49 | 5.62 | 202.66 | Pass | 2/2 |
| 40 | Love Me Harder | 57 | 3.28 | 224.22 | Pass | 2/2 |
| 41 | My Everything | 42 | 8.66 | 161.72 | Pass | 2/2 |
| 42 | needy | 38 | 11.22 | 144.32 | Pass | 2/2 |
| 43 | Binhi | 36 | 15.76 | 209.94 | Pass | 2/2 |
| 44 | Life Puzzle | 51 | 9.50 | 251.75 | Pass | 2/2 |
| 45 | Higa | 37 | 20.36 | 231.33 | Pass | 2/2 |

## Repeat the checks

Run the [automated tests](../README.md#tests) against disposable PostgreSQL. For browser tests, start an isolated local instance with the 45 imported recordings and sign in as an Elite test listener in a Playwright CLI session. These checks change the local listener’s play history and play counts. The catalog test uses live lookups. The second script uses synthetic lyrics and needs two recordings over 90 seconds long.

```powershell
playwright-cli.cmd run-code --filename=client/test/catalog-lyrics.playwright.js
playwright-cli.cmd run-code --filename=client/test/lyrics.playwright.js
```
