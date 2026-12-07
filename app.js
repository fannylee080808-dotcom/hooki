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

const frames = [
  { id: "frame-4", name: "Frame 4", path: "frames/photo strips design - 4.png" },
  { id: "frame-11", name: "Frame 11", path: "frames/photo strips design - 11.png" },
  { id: "frame-12", name: "Frame 12", path: "frames/photo strips design - 12.png" }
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
      if (selectedPhotos().length === 4) drawStrip();
      else clearStrip();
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
  photos.push({ id: nextPhotoId++, name: file.name, url, image, selected: false });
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

function selectedPhotos() { return photos.filter((photo) => photo.selected); }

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
    if (selected.length > 0) setStatus(`Select ${4 - selected.length} more photo${4 - selected.length === 1 ? "" : "s"}.`);
    else if (photos.length === 0) setStatus("");
  }
}

function setStatus(message) { statusMessage.textContent = message; }

async function clearStrip() {
  for (const context of [previewContext, printContext]) {
    context.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
    context.fillStyle = backgroundInput.value;
    context.fillRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  }
  await drawSelectedFrame(previewContext);
  await drawSelectedFrame(printContext);
}

async function drawStrip() {
  const settings = {
    background: backgroundInput.value,
    border: borderColorInput.value,
    borderWidth: Number(borderWidthInput.value),
    businessName: businessNameInput.value.trim() || "The Velvet Frame",
    date: new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(new Date())
  };
  for (const context of [previewContext, printContext]) await renderPhotostrip(context, selectedPhotos(), settings);
}

async function renderPhotostrip(context, selected, settings) {
  const width = STRIP_WIDTH;
  const height = STRIP_HEIGHT;
  const sidePadding = 42;
  const headerHeight = 150;
  const footerHeight = 130;
  const photoGap = 20;
  const photoWidth = width - sidePadding * 2;
  const photoHeight = (height - sidePadding * 2 - headerHeight - footerHeight - photoGap * 3) / 4;
  context.clearRect(0, 0, width, height);
  context.fillStyle = settings.background;
  context.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const logoY = 48;
  drawStar(context, centerX, logoY, 12, 5, 8, settings.border);
  context.fillStyle = "#392b22";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "600 21px Georgia, serif";
  context.fillText(settings.businessName, centerX, 102, width - 80);

  selected.forEach((photo, index) => {
    const x = sidePadding;
    const y = sidePadding + headerHeight + index * (photoHeight + photoGap);
    const border = settings.borderWidth;
    context.fillStyle = settings.border;
    context.fillRect(x, y, photoWidth, photoHeight);
    drawImageCropped(context, photo.image, x + border, y + border, photoWidth - border * 2, photoHeight - border * 2);
  });

  await drawSelectedFrame(context);

  context.fillStyle = "#5b4b3e";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "12px Arial, sans-serif";
  context.fillText(settings.date, centerX, height - 57);
  drawStar(context, centerX, height - 28, 6, 4, 8, "#a64e35");
}

async function drawSelectedFrame(context) {
  const frame = frames.find((item) => item.id === selectedFrameId) || frames[0];
  try {
    const image = await loadFrame(frame);
    context.drawImage(image, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  } catch (error) { console.error(error); }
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

function drawStar(context, centerX, centerY, outerRadius, innerRadius, points, color) {
  context.beginPath();
  for (let point = 0; point < points * 2; point++) {
    const radius = point % 2 === 0 ? outerRadius : innerRadius;
    const angle = (Math.PI * point) / points - Math.PI / 2;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    if (point === 0) context.moveTo(x, y); else context.lineTo(x, y);
  }
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

for (const input of [businessNameInput, backgroundInput, borderColorInput, borderWidthInput]) {
  input.addEventListener("input", () => {
    borderWidthValue.textContent = borderWidthInput.value;
    backgroundColorValue.textContent = backgroundInput.value.toUpperCase();
    borderColorValue.textContent = borderColorInput.value.toUpperCase();
    if (selectedPhotos().length === 4) drawStrip(); else clearStrip();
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
