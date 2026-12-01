# Double Take

A three-cut game of clonal identity by Lingxi Cai. Two tumor cells sit side by side on a film table. Pull a second exposure across them with your hand to see their genetic markers, then decide whether they belong to the same clone.

**[Play Double Take](https://nxx07.github.io/double-take/)**

![The first pair of cells on the film table, the DNA exposure moving across both frames, and the next pair loading](./assets/preview.gif)

## At the table

1. Look at the two RNA state portraits. Make a guess before you touch the film.
2. Choose **Enable camera**, show one hand, and move it to the right. You can also drag the film, move the slider, or focus the slider and press **End**. Sliding back lets you compare the two exposures.
3. Compare the marker strips with the clone reference key. Click or tap your call, or focus it and press **Enter**. On the last cut you can order one more marker read and see what it changes.

The camera controls exposure. It runs locally in the browser and starts when you enable it. The model, fonts and illustrations ship with the game.

## The experiment

The portraits encode two RNA programs, cycling and resting. Their colors and shapes are illustrations. All six cells and their marker observations are fictional.

This tumor has two known genetic clones. A plus denotes the alternate allele, a minus denotes the reference allele, and a question mark denotes a missing observation.

| Reference clone | M1 | M2 | M3 |
| --- | :---: | :---: | :---: |
| A | + | + | − |
| B | + | − | + |

For each cell the game keeps every catalogue entry consistent with the observed markers. If both cells map uniquely to the same clone, the call is **same clone**. Disjoint candidate sets imply **different clones**. When the evidence admits both relationships, **insufficient evidence** is a valid result. The contact sheet scores the first call on each pair using the original observations.

The question behind the game is how much a cell's expression state tells us about its ancestry. Neftel and colleagues studied cell states and plasticity in glioblastoma. Petti and colleagues examined how sparse variant observations affect genotyping from single-cell RNA. The game uses a simplified DNA overlay to let players explore these two ideas in under a minute. [Neftel et al., Cell (2019)](https://pubmed.ncbi.nlm.nih.gov/31327527/) · [Petti et al., Nature Communications (2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6694122/)

## A 30-second demonstration

Open the first pair and ask, “Both cells are cycling. Would you put them in the same clone?” Move your palm right until the marker strips appear. Point out M2 and M3, select your call, and load the second pair. Its change in color sets up the reverse question.

## Run locally, including offline

Download the [v1.0.0 source archive](https://github.com/nxx07/double-take/archive/refs/tags/v1.0.0.zip), unpack it, and run this command from the folder containing `index.html` with Python 3 installed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000) in your browser. Localhost supports webcam permission and all runtime assets are served from the folder. During a video call, the slider remains available if the meeting app holds the camera.

## Implementation

The app is static HTML, CSS and JavaScript. The film uses original, seeded pointillist illustrations. The same reveal is driven by touch, pointer, keyboard and a smoothed palm position. Hand tracking starts on demand with MediaPipe Hand Landmarker.

- The [case engine](./src/cases.js) contains the marker catalogue and inference rule. Run its tests with Node 20 or later using `node --test`.
- The [rendering script](./scripts/render_cells.py) reproduces all six portraits with NumPy and Pillow.
- The [camera module](./src/camera.js) owns video capture, tracking and shutdown. The [MediaPipe notice](./assets/vision/NOTICE.md) lists the runtime and model sources.
- The typefaces are Instrument Serif and IBM Plex Mono, distributed under the SIL Open Font License. [Instrument Serif license](./assets/type/INSTRUMENT-OFL.txt) · [IBM Plex Mono license](./assets/type/PLEX-OFL.txt)
