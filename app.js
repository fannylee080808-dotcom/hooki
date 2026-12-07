"use strict";

const STRIP_WIDTH = 600;
const STRIP_HEIGHT = 1800;

const welcome = document.getElementById("welcome");
const booth = document.getElementById("booth");
const photoInput = document.getElementById("photo-input");
const galleryGrid = document.getElementById("gallery-grid");
const galleryEmpty = document.getElementById("gallery-empty");
const selectionCount = document.getElementById("selection-count");
const statusMessage = document.getElementById("status-message");
const previewHint = document.getElementById("preview-hint");
const previewCanvas = document.getElementById("strip-canvas");
const printCanvas = document.getElementById("print-canvas");
const printButton = document.getElementById("print-button");
const downloadButton = document.getElementById("download-button");
const frameGrid = document.getElementById("frame-grid");

const previewContext = previewCanvas.getContext("2d");
const printContext = printCanvas.getContext("2d");

const photos = [];
let nextPhotoId = 1;
let nextSelectionOrder = 1;
let renderVersion = 0;

// Positions are in the 600 x 1800 output canvas coordinate system.
// These slots cover the actual picture windows shown in each PNG preview.
const frames = [
  {
    id: "frame-4",
    name: "Frame 4",
    path: "frames/photo strips design - 4.png",
    slots: [
      { x: 92, y: 91, width: 416, height: 308 },
      { x: 92, y: 478, width: 416, height: 308 },
      { x: 92, y: 865, width: 416, height: 308 },
      { x: 92, y: 1252, width: 416, height: 308 }
    ]
  },
  {
    id: "frame-11",
    name: "Frame 11",
    path: "frames/photo strips design - 11.png",
    slots: [
      { x: 76, y: 93, width: 448, height: 330 },
      { x: 76, y: 510, width: 448, height: 330 },
      { x: 76, y: 927, width: 448, height: 330 },
      { x: 76, y: 1344, width: 448, height: 330 }
    ]
  },
  {
    id: "frame-12",
    name: "Frame 12",
    path: "frames/photo strips design - 12.png",
    slots: [
      { x: 78, y: 101, width: 444, height: 315 },
      { x: 78, y: 505, width: 444, height: 315 },
      { x: 78, y: 909, width: 444, height: 315 },
      { x: 78, y: 1313, width: 444, height: 315 }
    ]
  }
];

let selectedFrameId = frames[0].id;
const frameImages = new Map();

function selectedFrame() {
  return frames.find((frame) => frame.id === selectedFrameId) || frames[0];
}

function loadFrame(frame) {
  if (frameImages.has(frame.id)) {
    return Promise.resolve(frameImages.get(frame.id));
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      frameImages.set(frame.id, image);
      resolve(image);
    };
    image.onerror = () => reject(new Error(`Could not load ${frame.path}`));
    image.src = frame.path;
  });
}

function renderFrameOptions() {
  frameGrid.replaceChildren();

  frames.forEach((frame) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `frame-card${frame.id === selectedFrameId ? " is-selected" : ""}`;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(frame.id === selectedFrameId));
    button.setAttribute("aria-label", frame.name);

    const image = document.createElement("img");
    image.src = frame.path;
    image.alt = frame.name;
    button.append(image);

    button.addEventListener("click", () => {
      selectedFrameId = frame.id;
      renderFrameOptions();
      updateSelectionState();
    });

    frameGrid.append(button);
  });
}

renderFrameOptions();
frames.forEach((frame) => loadFrame(frame).catch((error) => console.error(error)));

document.getElementById("start-button").addEventListener("click", () => {
  welcome.classList.add("hidden");
  booth.classList.remove("hidden");
  booth.scrollIntoView({ behavior: "smooth", block: "start" });
});

document.getElementById("home-button").addEventListener("click", () => {
  booth.classList.add("hidden");
  welcome.classList.remove("hidden");
  welcome.scrollIntoView({ behavior: "smooth", block: "start" });
});

photoInput.addEventListener("change", async (event) => {
  const files = Array.from(event.target.files || []);
  photoInput.value = "";

  const imageFiles = files.filter((file) => file.type.startsWith("image/"));

  for (const file of imageFiles) {
    try {
      await addImageFile(file);
    } catch (error) {
      console.error("Could not load an image:", error);
      setStatus(`Could not load “${file.name}”. Try another image.`);
    }
  }

  // The first four selected photos fill slots 1 through 4 in upload order.
  for (const photo of photos) {
    if (!photo.selected && selectedPhotos().length < 4) {
      photo.selected = true;
      photo.selectionOrder = nextSelectionOrder++;
    }
  }

  normalizeSelection();
  renderGallery();
  updateSelectionState();
});

async function addImageFile(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;

  try {
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
    }
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }

  photos.push({
    id: nextPhotoId++,
    name: file.name,
    url,
    image,
    selected: false,
    selectionOrder: 0
  });
}

function normalizeSelection() {
  const selected = photos
    .filter((photo) => photo.selected)
    .sort((a, b) => a.selectionOrder - b.selectionOrder);

  selected.forEach((photo, index) => {
    photo.selectionOrder = index + 1;
  });

  nextSelectionOrder = selected.length + 1;
}

function renderGallery() {
  galleryGrid.replaceChildren();
  galleryEmpty.classList.toggle("hidden", photos.length > 0);

  for (const photo of photos) {
    const tile = document.createElement("div");
    tile.className = "photo-tile";

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = `photo-card${photo.selected ? " is-selected" : ""}`;
    selectButton.setAttribute("aria-label", `${photo.name}${photo.selected ? ", selected" : ""}`);
    selectButton.setAttribute("aria-pressed", String(photo.selected));

    const image = document.createElement("img");
    image.src = photo.url;
    image.alt = "";
    image.loading = "lazy";
    selectButton.append(image);

    selectButton.addEventListener("click", () => {
      if (!photo.selected && selectedPhotos().length >= 4) {
        setStatus("Your strip is full. Deselect a photo before choosing another.");
        return;
      }

      photo.selected = !photo.selected;
      if (photo.selected) {
        photo.selectionOrder = nextSelectionOrder++;
      } else {
        photo.selectionOrder = 0;
      }

      normalizeSelection();
      renderGallery();
      updateSelectionState();
    });

    tile.append(selectButton);

    if (photo.selected) {
      const number = document.createElement("span");
      number.className = "photo-number";
      number.textContent = String(selectedPhotos().findIndex((item) => item.id === photo.id) + 1);
      number.setAttribute("aria-hidden", "true");
      tile.append(number);
    }

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-photo";
    removeButton.textContent = "×";
    removeButton.setAttribute("aria-label", `Remove ${photo.name}`);

    removeButton.addEventListener("click", () => {
      URL.revokeObjectURL(photo.url);
      const index = photos.findIndex((item) => item.id === photo.id);
      if (index !== -1) photos.splice(index, 1);
      normalizeSelection();
      renderGallery();
      updateSelectionState();
      setStatus("Photo removed.");
    });

    tile.append(removeButton);
    galleryGrid.append(tile);
  }
}

function selectedPhotos() {
  return photos
    .filter((photo) => photo.selected)
    .sort((a, b) => a.selectionOrder - b.selectionOrder);
}

function updateSelectionState() {
  normalizeSelection();

  const selected = selectedPhotos();
  selectionCount.textContent = `${selected.length} / 4`;
  const ready = selected.length === 4;

  printButton.disabled = !ready;
  downloadButton.disabled = !ready;
  previewHint.classList.toggle("hidden", selected.length > 0);

  if (selected.length > 0) {
    setStatus(ready ? "Lovely — your four-photo strip is ready." : `Choose ${4 - selected.length} more photo${selected.length === 3 ? "" : "s"}.`);
    drawStrip();
  } else {
    clearStrip();
    if (photos.length === 0) setStatus("");
  }
}

function setStatus(message) {
  statusMessage.textContent = message;
}

async function clearStrip() {
  const version = ++renderVersion;
  const frame = selectedFrame();

  for (const context of [previewContext, printContext]) {
    context.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  }

  try {
    const image = await loadFrame(frame);
    if (version !== renderVersion) return;
    previewContext.drawImage(image, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
    printContext.drawImage(image, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  } catch (error) {
    console.error(error);
  }
}

async function drawStrip() {
  const version = ++renderVersion;
  const selected = selectedPhotos();
  const frame = selectedFrame();

  try {
    const frameImage = await loadFrame(frame);
    if (version !== renderVersion) return;

    renderPhotostrip(previewContext, selected, frame, frameImage);
    renderPhotostrip(printContext, selected, frame, frameImage);
  } catch (error) {
    console.error(error);
    setStatus("The selected frame could not be loaded. Please try another frame.");
  }
}

function renderPhotostrip(context, selected, frame, frameImage) {
  context.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);

  // Start with the original frame PNG, then replace only the four photo windows.
  context.drawImage(frameImage, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);

  selected.slice(0, 4).forEach((photo, index) => {
    const slot = frame.slots[index];
    if (!slot) return;

    context.save();
    context.beginPath();
    context.rect(slot.x, slot.y, slot.width, slot.height);
    context.clip();

    context.fillStyle = "#ffffff";
    context.fillRect(slot.x, slot.y, slot.width, slot.height);

    drawImageCropped(context, photo.image, slot.x, slot.y, slot.width, slot.height);

    context.restore();
  });
}

function drawImageCropped(context, image, x, y, width, height) {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = width / height;

  let cropX = 0;
  let cropY = 0;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;

  if (sourceRatio > targetRatio) {
    cropWidth = sourceHeight * targetRatio;
    cropX = (sourceWidth - cropWidth) / 2;
  } else {
    cropHeight = sourceWidth / targetRatio;
    cropY = (sourceHeight - cropHeight) / 2;
  }

  context.drawImage(
    image,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height
  );
}

const borderWidthInput = document.getElementById("border-width");
const borderWidthValue = document.getElementById("border-width-value");
const backgroundInput = document.getElementById("background-color");
const borderColorInput = document.getElementById("border-color");
const backgroundColorValue = document.getElementById("background-color-value");
const borderColorValue = document.getElementById("border-color-value");

for (const input of [borderWidthInput, borderColorInput]) {
  input.addEventListener("input", () => {
    borderWidthValue.textContent = borderWidthInput.value;
    borderColorValue.textContent = borderColorInput.value.toUpperCase();
    updateSelectionState();
  });
}

downloadButton.addEventListener("click", () => {
  if (selectedPhotos().length !== 4) return;

  printCanvas.toBlob((blob) => {
    if (!blob) {
      setStatus("The PNG could not be created. Please try again.");
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "the-velvet-frame-photostrip.png";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setStatus("Your PNG photostrip is ready.");
  }, "image/png");
});

printButton.addEventListener("click", () => {
  if (selectedPhotos().length !== 4) return;
  window.print();
});

clearStrip();
