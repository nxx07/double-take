import { candidates, cases, catalog, markers, verdict } from "./cases.js";
import { createHandControl } from "./camera.js";

const get = (id) => document.getElementById(id);
const film = get("film");
const slider = get("exposure");
const slip = get("slip-body");
const notes = get("notes");
const video = get("camera-preview");
const choices = [
  { value: "same", label: "Same clone", symbol: "=" },
  { value: "different", label: "Different clones", symbol: "≠" },
  { value: "unresolved", label: "Insufficient evidence", symbol: "?" },
];
const labelFor = (value) =>
  choices.find((choice) => choice.value === value).label;
const symbolFor = (read) => (read === null ? "?" : read === 1 ? "+" : "−");
const nameFor = (read) =>
  read === null ? "no read" : read === 1 ? "alternate" : "reference";

let cut = 0;
let calls = [];
let developed = false;
let extraMarker = null;
let cameraState = "off";
let handNeedsReset = false;
let filmPointer = null;

function markupFrame(cell, index) {
  const readings = cell.reads
    .map((read, i) => {
      const kind = read === null ? "unknown" : read === 0 ? "ref" : "alt";
      return `<div class="marker ${kind}" aria-label="${markers[i]}: ${nameFor(read)}">
      <small>${markers[i]}</small><span class="band" aria-hidden="true"></span><code>${symbolFor(read)}</code>
    </div>`;
    })
    .join("");
  return `<div class="frame ${cell.rna.toLowerCase()}">
    <img class="portrait" alt="${cell.rna} RNA state illustration for cell ${cell.id}" src="./assets/cells/${cell.id}.webp" draggable="false">
    <div class="frame-head"><span class="frame-id">${cell.id}</span><span class="film-code">FR. 0${index + 1}</span></div>
    <div class="dna" aria-hidden="true"><div class="geno-block"><p class="dna-title">Marker strip</p><div class="genotype">${readings}</div></div></div>
    <span aria-hidden="true" class="sweep"></span>
    <div class="frame-foot"><span class="program" data-rna="${cell.rna}">${cell.rna}</span><span class="layer-tag">RNA state</span></div>
  </div>`;
}

function exposedCells() {
  return cases[cut].cells.map((cell, i) => {
    if (i !== 1 || extraMarker === null) return cell;
    // The fictional follow-up assay samples clone B for the last specimen.
    const reads = [...cell.reads];
    reads[extraMarker] = catalog.B[extraMarker];
    return { ...cell, reads };
  });
}

function renderFrames() {
  get("frames").innerHTML = exposedCells().map(markupFrame).join("");
}

function expose(value) {
  const percent = Math.round(Math.max(0, Math.min(100, value)));
  slider.value = percent;
  film.style.setProperty("--wipe", percent + "%");
  film.style.setProperty("--edge", percent > 0 && percent < 100 ? "1" : "0");
  const description =
    percent === 0
      ? "RNA state"
      : percent === 100
        ? "DNA markers"
        : percent + "% DNA";
  get("mix").textContent = description;
  slider.setAttribute("aria-valuetext", description);
  const showDNA = percent >= 60;
  film.classList.toggle("show-dna", showDNA);
  film.querySelectorAll(".frame").forEach((frame) => {
    const label = frame.querySelector(".program");
    label.textContent = showDNA ? "DNA" : label.dataset.rna;
    frame.querySelector(".layer-tag").textContent = showDNA
      ? "Marker calls"
      : "RNA state";
    frame
      .querySelector(".dna")
      .setAttribute("aria-hidden", String(percent < 90));
  });
  if (!developed && percent >= 90) {
    developed = true;
    get("move-hint").textContent =
      "Slide back to compare the RNA state with the calls.";
    slip.querySelectorAll(".choice").forEach((button) => {
      button.disabled = false;
    });
    const hint = get("call-hint");
    if (hint) hint.textContent = "Both strips are developed. Make your call.";
  }
}

function renderCut() {
  const pair = cases[cut];
  developed = false;
  get("move-hint").textContent =
    "Drag the slider right to develop both DNA strips.";
  extraMarker = null;
  handNeedsReset = cut > 0 && cameraState === "tracking";
  get("cut-number").textContent = pair.id;
  get("slip-id").textContent = "DT / " + pair.id;
  slip.innerHTML = `<h2 tabindex="-1">${pair.title}</h2><p class="prompt">${pair.prompt}</p>
    <div class="choices" role="group" aria-label="Choose your verdict">${choices
      .map(
        ({ value, label, symbol }) =>
          `<button type="button" class="choice" disabled data-verdict="${value}"><span aria-hidden="true" class="choice-symbol">${symbol}</span>${label}</button>`,
      )
      .join("")}</div>
    <p class="call-hint" id="call-hint" role="status">Develop the strips to unlock your call.</p>`;
  renderFrames();
  expose(0);
  updateInstructions();
}

function makeCall(value) {
  if (!developed || calls[cut]) return;
  const pair = cases[cut];
  const supported = verdict(pair);
  calls[cut] = value;
  const matches = value === supported;
  expose(100);
  slip.innerHTML = `<span class="stamp ${matches ? "" : "miss"}">${matches ? "Call supported" : "Revised call"}</span>
    <h2 tabindex="-1">${labelFor(supported)}</h2>
    <p class="explanation">${pair.explanation}</p>
    ${
      cut === cases.length - 1
        ? `<div class="extra"><p>Try one more read in C-42.</p><div class="extra-actions">${markers
            .map(
              (m, i) =>
                `<button class="read-action" data-read="${i}" aria-label="Read ${m} in C-42">${m}</button>`,
            )
            .join("")}</div>
      <p class="extra-result" role="status"></p></div>`
        : ""
    }
    <button class="next" data-next>${cut === cases.length - 1 ? "View contact sheet" : "Load next pair"}</button>`;
  slip.querySelector("h2").focus({ preventScroll: true });
}

// M1 is shared by both reference clones. Only a distinguishing call can resolve C-42.
function followUp(index) {
  const message = slip.querySelector(".extra-result");
  if (index === 0) {
    message.textContent = "M1 is still +. Both clones carry it. Try M2 or M3.";
    return;
  }
  extraMarker = index;
  renderFrames();
  expose(100);
  const read = catalog.B[index];
  const cells = exposedCells();
  const cloneIDs = cells.map((cell) => candidates(cell).join(" or "));
  const stamp = slip.querySelector(".stamp");
  stamp.className = "stamp";
  stamp.textContent = "Follow-up exposure";
  slip.querySelector("h2").textContent = labelFor(verdict({ cells }));
  slip.querySelector(".explanation").textContent =
    `The extra read at ${markers[index]} is ${symbolFor(read)} in C-42. C-21 matches clone ${cloneIDs[0]} and C-42 matches clone ${cloneIDs[1]}.`;
  slip.querySelector(".extra > p").textContent = "On the original strips";
  message.textContent =
    "Insufficient evidence. Both clones matched the first read in C-42.";
  slip.querySelector(".extra-actions").hidden = true;
  slip.querySelector("h2").focus({ preventScroll: true });
}

function finish() {
  hand.stop();
  get("workbench").hidden = true;
  get("camera-button").hidden = true;
  const score = cases.filter((pair, i) => verdict(pair) === calls[i]).length;
  const recap = get("recap");
  recap.innerHTML = `<p class="overline"><span class="redline"></span>Contact sheet</p>
    <h2>That’s a wrap.</h2><p>${score} of 3 calls supported by the original marker strips.</p>
    <div class="contact-list">${cases
      .map(
        (
          pair,
          i,
        ) => `<article class="contact"><span class="recap-code">Cut ${pair.id}</span>
      <div class="contact-art">${pair.cells.map((cell) => `<img src="./assets/cells/${cell.id}.webp" alt="">`).join("")}</div>
      <h3>${pair.title}</h3><p>Your call · ${labelFor(calls[i])}</p><p>Supported · <strong>${labelFor(verdict(pair))}</strong></p>
    </article>`,
      )
      .join(
        "",
      )}</div><button class="restart" id="replay">Rewind &amp; play again</button>`;
  recap.hidden = false;
  recap.focus();
  get("replay").addEventListener("click", () => {
    cut = 0;
    calls = [];
    recap.hidden = true;
    get("workbench").hidden = false;
    get("camera-button").hidden = false;
    renderCut();
    slider.focus({ preventScroll: true });
    get("workbench").scrollIntoView({ block: "nearest" });
  });
}

slip.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.verdict) makeCall(button.dataset.verdict);
  else if (button.hasAttribute("data-read"))
    followUp(Number(button.dataset.read));
  else if (button.hasAttribute("data-next")) {
    if (cut === cases.length - 1) finish();
    else {
      cut++;
      renderCut();
      slider.focus({ preventScroll: true });
      film.scrollIntoView({ block: "nearest" });
    }
  }
});

slider.addEventListener("input", () => expose(Number(slider.value)));
function scrubFilm(event) {
  const rect = film.getBoundingClientRect();
  expose((100 * (event.clientX - rect.left)) / rect.width);
}
film.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  filmPointer = event.pointerId;
  film.setPointerCapture(filmPointer);
  scrubFilm(event);
});
film.addEventListener("pointermove", (event) => {
  if (event.pointerId === filmPointer) scrubFilm(event);
});
film.addEventListener("lostpointercapture", () => {
  filmPointer = null;
});

function updateInstructions() {
  const manual = cameraState === "off" || cameraState === "error";
  get("move-hint").hidden = !manual;
  if (handNeedsReset && cameraState === "tracking") {
    get("camera-status").textContent =
      "Move your hand left to start the next exposure.";
  }
}
const hand = createHandControl({
  video,
  onPosition(x) {
    if (notes.open || calls[cut] || filmPointer !== null) return;
    if (handNeedsReset) {
      if (x > 0.28) return;
      handNeedsReset = false;
      get("camera-status").textContent = "Move your hand left or right.";
    }
    expose(x * 100);
  },
  onStatus(state, message) {
    cameraState = state;
    const active = !["off", "error"].includes(state);
    if (!active) handNeedsReset = false;
    const button = get("camera-button");
    button.setAttribute("aria-pressed", String(active));
    get("camera-label").textContent = active
      ? state === "loading"
        ? "Cancel camera"
        : "Camera on · Stop"
      : "Enable camera";
    get("camera-status").textContent = state === "off" ? "" : message;
    video.hidden = !["searching", "tracking"].includes(state);
    updateInstructions();
  },
});
get("camera-button").addEventListener("click", () => {
  if (["off", "error"].includes(cameraState)) hand.start();
  else hand.stop();
});

get("catalog").innerHTML =
  `<table aria-label="Marker patterns of the two known clones"><thead><tr><th>Clone</th>${markers
    .map((m) => `<th scope="col">${m}</th>`)
    .join("")}</tr></thead><tbody>${Object.entries(catalog)
    .map(
      ([id, pattern]) =>
        `<tr><th scope="row">${id}</th>${pattern.map((read) => `<td>${symbolFor(read)}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
get("key").open = true;
get("notes-open").addEventListener("click", () => notes.showModal());
get("notes-close").addEventListener("click", () => notes.close());
notes.addEventListener("click", (event) => {
  if (event.target !== notes) return;
  const { left, right, top, bottom } = notes.getBoundingClientRect();
  if (
    event.clientX < left ||
    event.clientX > right ||
    event.clientY < top ||
    event.clientY > bottom
  )
    notes.close();
});
renderCut();
