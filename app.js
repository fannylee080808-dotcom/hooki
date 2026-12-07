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
const businessNameInput = document.getElementById("business-name");
const backgroundInput = document.getElementById("background-color");
const borderColorInput = document.getElementById("border-color");
const borderWidthInput = document.getElementById("border-width");
const borderWidthValue = document.getElementById("border-width-value");
const backgroundColorValue = document.getElementById("background-color-value");
const borderColorValue = document.getElementById("border-color-value");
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

// Photo windows are measured in the 600 x 1800 output coordinate system.
// Keep a separate calibration for each original PNG so the positions can be
// tuned independently without changing the source artwork. These positions
// follow the four-window strip layout used by the existing studio controls.
const frames = [
  {
    id: "frame-4", name: "Frame 4", path: "frames/photo strips design - 4.png",
    slots: [
      { x: 42, y: 192, width: 516, height: 344 },
      { x: 42, y: 556, width: 516, height: 344 },
      { x: 42, y: 920, width: 516, height: 344 },
      { x: 42, y: 1284, width: 516, height: 344 }
    ]
  },
  {
    id: "frame-11", name: "Frame 11", path: "frames/photo strips design - 11.png",
    slots: [
      { x: 42, y: 192, width: 516, height: 344 },
      { x: 42, y: 556, width: 516, height: 344 },
      { x: 42, y: 920, width: 516, height: 344 },
      { x: 42, y: 1284, width: 516, height: 344 }
    ]
  },
  {
    id: "frame-12", name: "Frame 12", path: "frames/photo strips design - 12.png",
    slots: [
      { x: 42, y: 192, width: 516, height: 344 },
      { x: 42, y: 556, width: 516, height: 344 },
      { x: 42, y: 920, width: 516, height: 344 },
      { x: 42, y: 1284, width: 516, height: 344 }
    ]
  }
];
let selectedFrameId = frames[0].id;
const frameImages = new Map();

function loadFrame(frame) {
  if (frameImages.has(frame.id)) return Promise.resolve(frameImages.get(frame.id));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => { frameImages.set(frame.id, image); resolve(image); };
    image.onerror = () => reject(new Error(`Could not load ${frame.path}`));
    image.src = frame.path;
  });
}

function selectedFrame() {
  return frames.find((frame) => frame.id === selectedFrameId) || frames[0];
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
  document.getElementById("booth-title").focus?.({ preventScroll: true });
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
  if (imageFiles.length !== files.length) setStatus("Some files were skipped because they are not images.");
  for (const file of imageFiles) {
    try { await addImageFile(file); }
    catch (error) { console.error("Could not load an image:", error); setStatus(`Could not load “${file.name}”. Try another image.`); }
  }
  // Put newly imported photos into the next available numbered positions.
  for (const photo of photos) {
    if (!photo.selected && selectedPhotos().length < 4) {
      photo.selected = true;
      photo.selectionOrder = nextSelectionOrder++;
    }
  }
  renderGallery();
  updateSelectionState();
});

async function addImageFile(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  try {
    if (typeof image.decode === "function") await image.decode();
    else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
  } catch (error) { URL.revokeObjectURL(url); throw error; }
  photos.push({ id: nextPhotoId++, name: file.name, url, image, selected: false, selectionOrder: 0 });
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
      if (!photo.selected && selectedPhotos().length >= 4) { setStatus("Your strip is full. Deselect a photo before choosing another."); return; }
      photo.selected = !photo.selected;
      photo.selectionOrder = photo.selected ? nextSelectionOrder++ : 0;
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
      renderGallery();
      updateSelectionState();
      setStatus("Photo removed.");
    });
    tile.append(removeButton);
    galleryGrid.append(tile);
  }
}

function selectedPhotos() {
  return photos.filter((photo) => photo.selected).sort((a, b) => a.selectionOrder - b.selectionOrder);
}

function updateSelectionState() {
  const selected = selectedPhotos();
  selectionCount.textContent = `${selected.length} / 4`;
  const ready = selected.length === 4;
  printButton.disabled = !ready;
  downloadButton.disabled = !ready;
  previewHint.classList.toggle("hidden", ready);
  if (ready) { setStatus("Lovely — your four-photo strip is ready."); drawStrip(); }
  else {
    clearStrip();
    if (selected.length > 0) setStatus(`Select ${4 - selected.length} more photo${selected.length === 3 ? "" : "s"}.`);
    else if (photos.length === 0) setStatus("");
  }
}

function setStatus(message) { statusMessage.textContent = message; }

async function clearStrip() {
  const version = ++renderVersion;
  for (const context of [previewContext, printContext]) {
    context.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
    context.fillStyle = backgroundInput.value;
    context.fillRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  }
  await drawSelectedFrame(previewContext);
  await drawSelectedFrame(printContext);
  if (version !== renderVersion) return;
}

async function drawStrip() {
  const version = ++renderVersion;
  const settings = {
    background: backgroundInput.value,
    border: borderColorInput.value,
    borderWidth: Number(borderWidthInput.value),
    businessName: businessNameInput.value.trim() || "The Velvet Frame",
    date: new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(new Date())
  };
  const selected = selectedPhotos();
  const frame = selectedFrame();
  try {
    const frameImage = await loadFrame(frame);
    if (version !== renderVersion) return;
    for (const context of [previewContext, printContext]) {
      renderPhotostrip(context, selected, frame, frameImage, settings);
    }
  } catch (error) {
    console.error(error);
    setStatus("The selected frame could not be loaded. Please try another frame.");
  }
}

function renderPhotostrip(context, selected, frame, frameImage, settings) {
  context.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  context.fillStyle = settings.background;
  context.fillRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);

  // Paint into each calibrated photo window. The clip prevents any image from
  // spilling into neighboring slots, and cover-cropping preserves proportions.
  selected.slice(0, 4).forEach((photo, index) => {
    const slot = frame.slots[index];
    const border = Math.min(settings.borderWidth, slot.width / 4, slot.height / 4);
    context.save();
    context.beginPath();
    context.rect(slot.x, slot.y, slot.width, slot.height);
    context.clip();
    context.fillStyle = settings.border;
    context.fillRect(slot.x, slot.y, slot.width, slot.height);
    drawImageCropped(context, photo.image,
      slot.x + border, slot.y + border,
      slot.width - border * 2, slot.height - border * 2);
    context.restore();
  });

  // The original PNG is the topmost artwork layer, preserving its decorations,
  // labels, and branding in both preview and exported/printed output.
  context.drawImage(frameImage, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
}

function drawSelectedFrame(context) {
  const frame = selectedFrame();
  const image = frameImages.get(frame.id);
  if (image) context.drawImage(image, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  else loadFrame(frame).then((loaded) => {
    if (selectedFrameId === frame.id && selectedPhotos().length !== 4) {
      context.drawImage(loaded, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
    }
  }).catch((error) => console.error(error));
}

function drawImageCropped(context, image, x, y, width, height) {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = width / height;
  let cropX = 0, cropY = 0, cropWidth = sourceWidth, cropHeight = sourceHeight;
  if (sourceRatio > targetRatio) { cropWidth = sourceHeight * targetRatio; cropX = (sourceWidth - cropWidth) / 2; }
  else { cropHeight = sourceWidth / targetRatio; cropY = (sourceHeight - cropHeight) / 2; }
  context.drawImage(image, cropX, cropY, cropWidth, cropHeight, x, y, width, height);
}

for (const input of [businessNameInput, backgroundInput, borderColorInput, borderWidthInput]) {
  input.addEventListener("input", () => {
    borderWidthValue.textContent = borderWidthInput.value;
    backgroundColorValue.textContent = backgroundInput.value.toUpperCase();
    borderColorValue.textContent = borderColorInput.value.toUpperCase();
    updateSelectionState();
  });
}

downloadButton.addEventListener("click", () => {
  if (selectedPhotos().length !== 4) return;
  printCanvas.toBlob((blob) => {
    if (!blob) { setStatus("The PNG could not be created. Please try again."); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "the-velvet-frame-photostrip.png";
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setStatus("Your PNG photostrip is ready.");
  }, "image/png");
});

printButton.addEventListener("click", () => {
  if (selectedPhotos().length !== 4) return;
  window.print();
});

clearStrip();
