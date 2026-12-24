const $ = (id) => document.getElementById(id);
const fullName = $("fullName");
const designation = $("designation");
const state = $("state");
const photoInput = $("photo");
const photoPreview = $("photoPreview");
const photoPlaceholder = $("photoPlaceholder");
const statusBox = $("status");

const startCameraButton = $("startCamera");
const capturePhotoButton = $("capturePhoto");
const stopCameraButton = $("stopCamera");
const switchCameraButton = $("switchCamera");
const cameraPreview = $("cameraPreview");
const cameraCanvas = $("cameraCanvas");

let photoDataUrl = "";
let cameraStream = null;
let cameraFacingMode = "user";

function updatePreview() {
  $("namePreview").textContent = fullName.value.trim() || "FULL NAME";
  $("rolePreview").textContent = designation.value || "Select designation";
  $("statePreview").textContent = state.value || "[Name of State]";
}

[fullName, designation, state].forEach((element) => {
  element.addEventListener("input", updatePreview);
  element.addEventListener("change", updatePreview);
});

function showPhoto(dataUrl) {
  photoDataUrl = dataUrl;
  photoPreview.src = dataUrl;
  photoPreview.hidden = false;
  photoPlaceholder.hidden = true;
}

photoInput.addEventListener("change", () => {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    statusBox.textContent = "Please choose a valid image file.";
    photoInput.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    showPhoto(reader.result);
    statusBox.textContent = "Photograph loaded in this browser.";
  };
  reader.onerror = () => {
    statusBox.textContent = "The photograph could not be read. Please try another image.";
  };
  reader.readAsDataURL(file);
});

async function openCamera(facingMode = cameraFacingMode, requireFacingMode = false) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    statusBox.textContent = "Camera access is unavailable. Open this site through HTTPS or localhost in a supported browser.";
    return false;
  }
  closeCamera();
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: requireFacingMode ? { exact: facingMode } : { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } }
    });
    cameraFacingMode = facingMode;
    cameraPreview.srcObject = cameraStream;
    cameraPreview.style.transform = facingMode === "user" ? "scaleX(-1)" : "none";
    cameraPreview.hidden = false;
    await cameraPreview.play();
    capturePhotoButton.disabled = false;
    switchCameraButton.disabled = false;
    stopCameraButton.disabled = false;
    statusBox.textContent = facingMode === "user"
      ? "Front camera is ready. You can switch to the back camera if your device has one."
      : "Back camera is ready. You can switch to the front camera.";
    return true;
  } catch (error) {
    console.error("Camera error:", error);
    let message = "Unable to open the camera. Check browser camera permissions.";
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      message = "Camera permission was denied. Allow camera access in your browser settings and try again.";
    } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      message = "No camera was found on this device.";
    } else if (error.name === "NotReadableError") {
      message = "The camera may already be in use by another application. Close it there and try again.";
    }
    statusBox.textContent = message;
    closeCamera();
    return false;
  }
}

async function switchCamera() {
  const previousFacingMode = cameraFacingMode;
  const nextFacingMode = previousFacingMode === "user" ? "environment" : "user";
  const switched = await openCamera(nextFacingMode, true);
  if (!switched) {
    const restored = await openCamera(previousFacingMode);
    if (restored) {
      statusBox.textContent = `This device/browser may not provide the ${nextFacingMode === "environment" ? "back" : "front"} camera. The previous camera is still active.`;
    }
  }
}

function closeCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  cameraPreview.srcObject = null;
  cameraPreview.hidden = true;
  capturePhotoButton.disabled = true;
  stopCameraButton.disabled = true;
  switchCameraButton.disabled = true;
}

startCameraButton.addEventListener("click", () => openCamera("user"));
switchCameraButton.addEventListener("click", switchCamera);

capturePhotoButton.addEventListener("click", () => {
  if (!cameraStream || !cameraPreview.videoWidth || !cameraPreview.videoHeight) {
    statusBox.textContent = "Please wait for the camera preview to become ready.";
    return;
  }
  cameraCanvas.width = cameraPreview.videoWidth;
  cameraCanvas.height = cameraPreview.videoHeight;
  const context = cameraCanvas.getContext("2d");
  // Mirror only the front-camera selfie; keep the back-camera image natural.
  if (cameraFacingMode === "user") {
    context.translate(cameraCanvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(cameraPreview, 0, 0, cameraCanvas.width, cameraCanvas.height);
  showPhoto(cameraCanvas.toDataURL("image/jpeg", 0.95));
  photoInput.value = "";
  closeCamera();
  statusBox.textContent = "Photograph captured successfully.";
});

stopCameraButton.addEventListener("click", () => {
  closeCamera();
  statusBox.textContent = "Camera closed.";
});

function validateForm() {
  if (!fullName.value.trim() || !designation.value || !state.value || !photoDataUrl) {
    statusBox.textContent = "Please enter the full name, select a designation and state, and upload or take a photograph.";
    return false;
  }
  return true;
}

async function renderCard(element) {
  await document.fonts.ready;
  return html2canvas(element, {
    scale: 3,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false
  });
}

function downloadCanvas(canvas, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/jpeg", 0.96);
  link.click();
}

async function withButton(button, task) {
  button.disabled = true;
  statusBox.textContent = "Preparing your download…";
  try {
    await task();
    statusBox.textContent = "Your download is ready.";
  } catch (error) {
    console.error(error);
    statusBox.textContent = "The download could not be created. Check your internet connection and try again.";
  } finally {
    button.disabled = false;
  }
}

$("downloadFront").addEventListener("click", () => {
  if (!validateForm()) return;
  withButton($("downloadFront"), async () => {
    const canvas = await renderCard($("frontCard"));
    downloadCanvas(canvas, "MNI-ID-Front.jpg");
  });
});

$("downloadBack").addEventListener("click", () => {
  if (!validateForm()) return;
  withButton($("downloadBack"), async () => {
    const canvas = await renderCard($("backCard"));
    downloadCanvas(canvas, "MNI-ID-Back.jpg");
  });
});

$("downloadPdf").addEventListener("click", () => {
  if (!validateForm()) return;
  withButton($("downloadPdf"), async () => {
    const frontCanvas = await renderCard($("frontCard"));
    const backCanvas = await renderCard($("backCard"));
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error("PDF library did not load.");
    }
    const { jsPDF } = window.jspdf;
    // Each card is exported on its own portrait page, preserving the card ratio.
    const pageWidth = 630;
    const pageHeight = 1000;
    const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: [pageWidth, pageHeight], compress: true });
    pdf.addImage(frontCanvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, pageWidth, pageHeight);
    pdf.addPage([pageWidth, pageHeight], "portrait");
    pdf.addImage(backCanvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, pageWidth, pageHeight);
    pdf.save("MNI-Field-Staff-ID-Card.pdf");
  });
});

$("reset").addEventListener("click", () => {
  closeCamera();
  fullName.value = "";
  designation.value = "";
  state.value = "";
  photoInput.value = "";
  photoDataUrl = "";
  photoPreview.removeAttribute("src");
  photoPreview.hidden = true;
  photoPlaceholder.hidden = false;
  statusBox.textContent = "";
  updatePreview();
});

window.addEventListener("pagehide", closeCamera);
updatePreview();
