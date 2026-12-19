# Character voice clips

Recorded sounds the runners make. `src/voices.js` loads everything listed in `manifest.json`
(paths are relative to this folder) and plays a random clip per action, never the same one twice
in a row. Anything missing falls back to the sounds synthesised in `src/voices.js`.

| list      | when it plays                                   |
|-----------|-------------------------------------------------|
| `jump`    | jumping off the ground ("hup!", "hoo!")          |
| `bigjump` | super-sneaker jump (falls back to `jump`)        |
| `roll`    | rolling / ducking ("huh", "hngh")               |
| `land`    | landing after dropping off a train roof ("oof")  |
| `whoosh`  | switching lanes (no voice)                       |

Kai, Dex and Zip use the `male` set at slightly different speeds; Mia uses `female`.
`rates` sets a playback speed per action (the landing plays lower and heavier), `gain` scales every
clip. Short `.ogg`, `.mp3` or `.wav` files work.

## Credits and licences

List every clip's source, author and licence here. Only add clips whose licence allows
redistribution in a public web game (CC0 ideally; CC-BY needs the credit below).

| file | made from | author | licence |
|------|-----------|--------|---------|
| `male/jump.wav`, `male/effort.wav`, `male/bigjump.wav` | "Effort Sounds (Male)" clips 01, 02 and 07 — <https://opengameart.org/content/effort-sounds-male-audio-pack> | VoiceBosch / SoundBiter (www.voicebosch.com/soundbiter) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `female/*.wav` | nine short grunts from "Female Gruntwork 1" — <https://opengameart.org/content/female-gruntwork-1> (seconds into the original: jump 35.9, 29.5, 34.0 · bigjump 15.4, 27.8 · roll 28.6, 31.6 · land 3.4, 4.4) | Simone Bruhn | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

Changes made: each clip was trimmed to a single grunt, given short fades, level-matched and
converted to mono 22.05 kHz WAV. These edited clips are shared under the same licence
(CC BY-SA 4.0). The game's code is not affected by this licence.

