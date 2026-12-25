# Memory Universe

[Türkçe](README.tr.md)

A local 3D map of your Markdown notes. Notes are stars, `[[links]]` are lines, folders and projects are galaxies.
Each galaxy grows like tree rings: the oldest note sits in the middle, newer ones on the outer rings. Drag the time bar and the whole map rewinds.

[![Preview: notes appear one by one and form galaxies, then a search lights up the matching notes](docs/onizleme.gif)](docs/tanitim.mp4?raw=true)

[Download the 30-second video](docs/tanitim.mp4?raw=true) (MP4, 7.7 MB, silent, 1080p). Everything in it is made-up demo data. The app's interface is in Turkish.

## Try it

You need Windows and [Node.js](https://nodejs.org) 22.13 or newer. There is no `npm install` step and no account.

1. Double-click `Demo.cmd` to explore 55 made-up notes.
2. To see your own notes, create `ayar.json` in this folder: `{"kasa": "C:/path/to/your/notes", "port": 7373}`. Notes need to be in subfolders; files at the top level are skipped. To rename a galaxy, add `"alanAdlari": {"side-projects": "Side projects"}`.
3. Double-click `Hafiza Evreni.cmd`.

The server stops by itself ten minutes after you close the page.

## Use it

| To do this | Do that |
|---|---|
| Search | Press `/`, type, then `Enter` |
| Read a note and focus on its neighbours | Click a star |
| Play the history | Space bar or ▶ |
| Move day by day | `←` `→`, add `Shift` for weeks |
| Rotate, pan, zoom | Drag, right-drag, wheel |
| Back to the whole map | `Esc` or `Home` |

A bright star was touched recently; its brightness halves every 14 days. A hollow star has no known date.
A dashed line is a possible link, found by comparing words on your computer, without a language model. "Bağla" (link) and "Geç" (skip) are saved only in this folder's `veri/`, never in your notes.

## What it promises

- **Your notes are only read.** The server runs in Node's permission mode and has no right to write to your notes folder. A test tries to create a note, append to one and delete one, and expects all three to be refused.
- **Nothing is sent out.** The server listens on `127.0.0.1` only. There are no external addresses, libraries or analytics.
- **Private stays private.** Notes marked `visibility: private` appear nowhere, and lines that mention them are removed from other notes too. If a note's visibility cannot be understood, it is left out and counted.
- **It stays smooth.** 2,000 made-up notes ran at 140 fps at 1920×1080 on a desktop graphics card. Yours may differ.

## Where dates come from

Note headers, the notes folder's git history and work records (`receipts/`). File system dates are not used.
Uncertain dates are shown as uncertain. Links have no dates of their own, so a link appears once both of its notes exist.

## Tests

```
npm test
```

The video is made by `docs/video/cek.mjs` from the demo. It needs Microsoft Edge and ffmpeg.

## License

[MIT](LICENSE)
