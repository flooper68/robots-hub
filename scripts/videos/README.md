# The videos

There are two kinds: tutorials with a voice, and [short clips without sound](#the-clips-of-the-models), one for every robot and mechanism.

## The tutorials

Every lesson of the course and every page of the docs has a short video. They are filmed from the app itself: its models, its physics, its programs and its screens. Nothing in them is drawn by hand, so a video can be made again when the app changes.

| Step | Command |
|---|---|
| Write the script | `app/src/film/videos/<id>.tsx`. A lesson's video has the lesson's id, a docs page's is `docs-<page>`, and the landing page's is `demo` |
| Watch it without a voice | `node scripts/videos/record.mjs --draft --jobs=1 <id>` writes a sheet of pictures, one for every 2.2 seconds, to `.videos/draft/<id>.jpg` |
| Watch it move | `bun run --cwd app dev`, then `http://localhost:4322/app/film.html?v=<id>` |
| Print the words | `bun scripts/videos/words.mjs <id>` |
| Make the voice | Paste the words into ElevenLabs: model Eleven v4, voice "Arthur – Clear, Unhurried, British" (`TWc7ep5mednt9BzWOs2Q`). Save the file as `.videos/voice/<id>.mp3` |
| Film it | `node scripts/videos/record.mjs <id>` writes the video, its poster and its captions to `public/videos/` |

A changed sentence needs a new voice. A changed picture doesn't. The recorder finds each sentence in the voice by its pauses, and says when the voice and the words don't seem to match.

It needs Chrome and ffmpeg. A minute of video takes about a minute to make.

## Writing one

- **One idea, 45 to 80 seconds, five to eight scenes.** 600 to 1,000 characters of narration. The page below the video has the details, so leave them there.
- **Order:** what this is and why anyone needs it, one concrete thing on screen, what happens and why, the number or the rule, a robot or a real machine that uses it, then one thing to try.
- **Say what is on the picture, while it is on the picture.** Move one thing at a time, and give the eye time: a turn takes 3 to 6 seconds, and `hold` leaves silence after the words. Name a part before you talk about it, with a label.
- **Explain a new word the first time**, in the same sentence. Assume only the lessons that came before.
- **The words** follow `app/MODELS.md`: plain, short, specific, for a curious twelve-year-old and an adult who hasn't done this before. British spelling. Nothing that sells: no "amazing", "powerful", "easy", "simply", "just", no exclamation marks. Say what a thing can't do as plainly as what it can.
- **Every number is right.** Work it out, then see that the readouts agree. Say "about" where it is about.
- **For the ear:** sentences under 20 words. Write numbers as words ("thirty-six", "ninety degrees"), and no brackets, symbols or abbreviations. Text on the picture uses figures. Avoid a colon in the narration except after "Try it": the voice has to pause there. End every sentence with a full stop or a question mark.
- **The last scene** is something to do: `Try it: …`, with `tryit` on the picture. It must be possible in the app or with the parts in the set, and it shows the model it talks about.

## A script

`app/src/film/types.ts` has every field. `ratio.tsx` (gears, readouts, a robot), `pins.tsx` (labels, focus), `distance.tsx` (a program beside a robot) and `docs-first-robot.tsx` (the app's screens) are the ones to copy from.

A scene has `say`, `hold`, `show` (it stays until another scene names something else) and `acts`. An act starts with the scene, or at the words in `on`, which must be exactly in one sentence of that scene's `say`. `wait` adds seconds.

- `show: "mech:<id>"` or `"robot:<id>"`: the model on a plain background. `turn: { port, to, over }` moves a motor to an angle, counted from the start, so 90 and then 360 goes on by 270. `program` runs a program, as text or as its number in the model's list. `reset` starts again. A model with gravity and contact needs time to move and to settle.
- `label: { tag, text, hole, by }`: a tag of the mechanism, or a robot's component (`RH-07`), or one kind of part of a robot in one step (`gear@13`, or `beam@14#2` for the third of them; also for `focus` and `look`). `by` is where the text goes, in pixels from the point. At most two at once. Labels, `big` and `tryit` go away at the end of a scene.
- `look: { tag, hole, zoom, az, el, over }`: 1.12 shows the whole model, 2 is close. `az` and `el` turn the camera from the model's own view, in degrees. Use it when a part hides what matters. Without a tag, `hole` moves the middle of the picture. The camera goes along with a robot that drives; with `still: true` it stays, and needs a smaller zoom and a `hole` ahead of the robot.
- The recorder warns when the point of a label is behind another part, a second after it appears. Move the point with `hole`, turn the camera, or fade what is in front. It looks once, so check the sheet when the model moves on.
- `focus: [tags]` fades everything else, until `focus: null`.
- `big`: one short formula or rule, in a yellow box at the bottom. `readouts: true` shows the mechanism's live numbers; `readouts: ["Load up"]` only those named. Show no number that the words don't explain. A robot has none, so the video's `reads` says which. When a program draws a line graph, `readouts` shows it, and `graph` gives its axes and lines their names.
- `code: { file, text }` with `mark: [lines]`: a program of at most 19 lines and 56 characters wide on the left; the model moves to the right.
- `show: "card"` with `card: (reveal, t) => …`: a drawing or a table. `reveal` acts show it bit by bit, `t` is seconds since the scene began. `cards.tsx` has `Title`, `Row` and `Term`. Prefer the real model to a card.
- `show: "app"`: the workshop itself. `go: "#/mechanisms/gear"` opens a screen, then `click`, `point`, `drag`, `type`, `key`, `wheel` scrolls something; over a 3D view (`.viewport canvas`) it moves the camera away or closer. `see` stops the film if something isn't on the page: use it where the words say that something worked. They find things by CSS, by `text=Parts list`, or as a place in something: `at=0.6,0.4 .editstage`.

A length between two pins is counted in steps, from hole to hole. A place, or a beam's size, is in holes. After each `focus`, check that the part the words name is the strongest thing on the picture.

The picture has room for: the title at the top left, readouts at the top right, and `big` or `tryit` at the bottom, above the captions. Keep the model clear of them.

## The clips of the models

All of them are in `app/src/film/clips.tsx`, a few lines each. `app/MODELS.md` says what a clip has to show.

| Step | Command |
|---|---|
| Write it | `mech("<id>", [beats])` or `robot("<id>", [beats])`. A beat has its length in seconds, one line of text, and what moves |
| Look at it | `node scripts/videos/record.mjs --draft --jobs=1 mech-<id>` writes a picture for every second to `.videos/draft/mech-<id>.jpg` |
| Film it | `node scripts/videos/record.mjs mech-<id>` writes the clip and its poster to `public/videos/`. It needs no voice and has no captions |

- **Something moves all the time.** Match the length of a beat to its movement: the recorder says when a program ends, and a clip shouldn't stand still for more than about a second.
- **One line at a time**, up to about 50 characters, and true of what is on the picture at that moment.
- **The whole movement fits in the picture.** Check the ends of a swing. `look` sets the zoom, and `reads` names the numbers to show, two at most unless the numbers are the point.
- **Name what the line is about.** A part that is black on black or half hidden needs a `label`. It goes away with its beat; `then(seconds, text)` changes the words within a beat, and the label stays.
- **Give people time to read.** Something that is over in half a second starts about a second into the beat. `rate(0.5)` slows a program down; then the line ends with "half speed".
- **Lines a model draws** are red, then blue. `lines: 1` keeps only the first, `ink` gives it a colour that shows on the part behind it, and `under: true` puts lines on the table under the model.
- **Choose the still picture**: `poster` is the second of the film that says most. Without it, it is 1.6.
- A robot's build in fast motion is added to the end by itself.
