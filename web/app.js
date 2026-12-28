(() => {
  "use strict";

  const ALPHABET = {
    A: { fingers: [0, 0, 0, 0], thumb: "side", cue: "Make a fist with your thumb resting alongside the fingers.", note: "Keep the thumb beside the index finger rather than tucked across the palm." },
    B: { fingers: [1, 1, 1, 1], thumb: "across", cue: "Hold the fingers straight and together, with the thumb folded across the palm.", note: "The palm generally faces outward; pay attention to hand orientation." },
    C: { fingers: [0, 0, 0, 0], thumb: "curve", cue: "Curve the fingers and thumb to form a relaxed C shape.", note: "Leave a visible curved opening between the thumb and fingers." },
    D: { fingers: [1, 0, 0, 0], thumb: "touch", cue: "Point the index finger up while the other fingers meet the thumb.", note: "The thumb and middle finger form a small circle." },
    E: { fingers: [0, 0, 0, 0], thumb: "across", cue: "Curl the fingers down toward the thumb.", note: "Keep the fingertips visible rather than hiding them behind the palm." },
    F: { fingers: [0, 1, 1, 1], thumb: "touch", cue: "Touch the index finger and thumb; extend the other three fingers.", note: "The thumb and index finger make a small circle." },
    G: { fingers: [0, 0, 0, 0], thumb: "point-side", cue: "Extend the index finger and thumb sideways, held apart.", note: "This handshape is oriented to the side; the diagram is a simplified front view." },
    H: { fingers: [0, 0, 0, 0], thumb: "point-side", cue: "Extend the index and middle fingers together, pointing sideways.", note: "H includes a specific hand orientation; a static front-facing cue cannot show it fully." },
    I: { fingers: [0, 0, 0, 1], thumb: "side", cue: "Make a fist and extend the little finger.", note: "Keep the other fingers curled and the thumb resting at the side." },
    J: { fingers: [0, 0, 0, 1], thumb: "side", motion: true, cue: "Begin with the little finger extended, then trace a J movement.", note: "J is a motion sign. The current static-landmark model can only classify a still handshape, not the J movement." },
    K: { fingers: [1, 1, 0, 0], thumb: "between", cue: "Extend the index and middle fingers; place the thumb between them.", note: "The middle finger and thumb angle away from one another." },
    L: { fingers: [1, 0, 0, 0], thumb: "point-side", cue: "Extend the index finger and thumb at right angles.", note: "The remaining fingers stay curled in the palm." },
    M: { fingers: [0, 0, 0, 0], thumb: "under-three", cue: "Curl three fingers over the thumb.", note: "The thumb is tucked beneath the index, middle, and ring fingers." },
    N: { fingers: [0, 0, 0, 0], thumb: "under-two", cue: "Curl two fingers over the thumb.", note: "The thumb is tucked beneath the index and middle fingers." },
    O: { fingers: [0, 0, 0, 0], thumb: "curve", cue: "Curve all fingers and the thumb to make an O shape.", note: "Keep the fingertips curved toward the thumb." },
    P: { fingers: [1, 1, 0, 0], thumb: "between", cue: "Use a K-like handshape angled downward.", note: "P uses a specific downward orientation not represented by this simplified drawing." },
    Q: { fingers: [0, 0, 0, 0], thumb: "point-side", cue: "Use a G-like handshape angled downward.", note: "Q uses a specific downward orientation not represented by this simplified drawing." },
    R: { fingers: [1, 1, 0, 0], thumb: "side", cue: "Extend and cross the index and middle fingers.", note: "Finger crossing and hand orientation are important details." },
    S: { fingers: [0, 0, 0, 0], thumb: "across", cue: "Make a fist with the thumb crossing in front of the fingers.", note: "Keep the thumb across the front of the fist." },
    T: { fingers: [0, 0, 0, 0], thumb: "between-curled", cue: "Make a fist with the thumb placed between the index and middle fingers.", note: "The thumb placement is the distinguishing feature." },
    U: { fingers: [1, 1, 0, 0], thumb: "side", cue: "Extend the index and middle fingers together.", note: "Keep the two extended fingers side by side, not crossed." },
    V: { fingers: [1, 1, 0, 0], thumb: "side", cue: "Extend the index and middle fingers apart in a V shape.", note: "Separate the two extended fingers clearly." },
    W: { fingers: [1, 1, 1, 0], thumb: "side", cue: "Extend the index, middle, and ring fingers apart.", note: "Keep the little finger curled." },
    X: { fingers: [0, 0, 0, 0], thumb: "side", cue: "Curl the index finger into a hook and close the other fingers.", note: "The index finger has a distinct bent shape." },
    Y: { fingers: [0, 0, 0, 1], thumb: "point-side", cue: "Extend the thumb and little finger while curling the middle fingers.", note: "The thumb and little finger point away from one another." },
    Z: { fingers: [1, 0, 0, 0], thumb: "side", motion: true, cue: "Extend the index finger and trace a Z movement.", note: "Z is a motion sign. The current static-landmark model cannot evaluate the tracing movement." }
  };

  const STORAGE_KEY = "signsense.practice.v1";
  const STABILITY_FRAMES = 3;
  const DUPLICATE_COOLDOWN_MS = 1300;
  const MIN_CONFIDENCE = 0.5;
  const API_INTERVAL_MS = 230;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const video = $("#video");
  const canvas = $("#canvas");
  const ctx = canvas.getContext("2d");
  const navButtons = $$(".nav-link[data-page]");
  const pageNames = {
    home: "Overview",
    recognition: "Live recognition",
    sentence: "Sentence builder",
    learn: "Learn ASL",
    practice: "Practice mode",
    analytics: "Analytics",
    about: "About SignSense"
  };
  const pairs = [];
  for (let i = 0; i < 21; i += 1) {
    for (let j = i + 1; j < 21; j += 1) pairs.push([i, j]);
  }

  let state = loadState();
  let hands = null;
  let camera = null;
  let stream = null;
  let latestPrediction = null;
  let latestConfidence = null;
  let requestInFlight = false;
  let lastRequestAt = 0;
  let candidateLabel = null;
  let candidateCount = 0;
  let candidateFired = false;
  let latestStableLabel = null;
  let targetLetter = null;
  let practiceRound = 0;
  let activeFilter = "all";
  const lastConfirmedAt = new Map();

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        recognitions: Array.isArray(saved.recognitions) ? saved.recognitions : [],
        practices: Array.isArray(saved.practices) ? saved.practices : [],
        sentence: typeof saved.sentence === "string" ? saved.sentence : ""
      };
    } catch (error) {
      console.error("Could not load SignSense browser data.", error);
      return { recognitions: [], practices: [], sentence: "" };
    }
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Could not save SignSense browser data.", error);
      showToast("Browser storage is unavailable. Your latest activity may not persist.", "error");
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character]));
  }

  function showToast(message, kind = "info") {
    let toast = $("#app-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "app-toast";
      toast.className = "app-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.toggle("error", kind === "error");
    toast.classList.add("visible");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => toast.classList.remove("visible"), 3300);
  }

  function navigate(page) {
    if (!pageNames[page]) return;
    $$(".page").forEach((section) => section.classList.toggle("active", section.id === `page-${page}`));
    navButtons.forEach((button) => button.classList.toggle("active", button.dataset.page === page));
    $("#page-crumb").textContent = pageNames[page];
    $("#sidebar").classList.remove("open");
    if (page === "home" || page === "analytics" || page === "practice") renderDashboardData();
    if (page === "recognition") renderRecognitionHistory();
    if (page === "sentence") renderSentence();
  }

  function setModelStatus(online, text) {
    $("#model-status").textContent = text;
    $("#model-dot").parentElement.classList.toggle("offline", !online);
  }

  async function checkApi() {
    try {
      const response = await fetch("/api/health", { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Health check returned ${response.status}`);
      const health = await response.json();
      if (health.model_loaded) setModelStatus(true, "Model ready");
      else setModelStatus(false, "Model not loaded");
    } catch (error) {
      console.error("SignSense API health check failed.", error);
      setModelStatus(false, "API unavailable");
    }
  }

  function featuresFromLandmarks(landmarks) {
    return pairs.map(([i, j]) => {
      const first = landmarks[i];
      const second = landmarks[j];
      return Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);
    });
  }

  function clearCandidate() {
    candidateLabel = null;
    candidateCount = 0;
    candidateFired = false;
    $("#stability-label").textContent = "Ready";
  }

  function updatePredictionDisplay(label, confidence) {
    latestPrediction = label;
    latestConfidence = confidence;
    const prediction = $("#prediction");
    prediction.textContent = label;
    prediction.classList.remove("updated");
    void prediction.offsetWidth;
    prediction.classList.add("updated");
    $("#confidence-text").textContent = confidence === null
      ? "Prediction ready · probability unavailable"
      : `Model probability ${(confidence * 100).toFixed(1)}%`;
    $("#confidence-value").textContent = confidence === null ? "N/A" : `${(confidence * 100).toFixed(0)}%`;
    $("#confidence-bar").style.width = confidence === null ? "0%" : `${Math.max(0, Math.min(100, confidence * 100))}%`;
    $("#append-sign").disabled = false;
    $("#sentence-live-letter").textContent = label;
    $("#sentence-live-status").innerHTML = '<i></i> Current model prediction';
  }

  function updateHandStatus(detected) {
    const badge = $("#hand-status");
    badge.classList.toggle("detected", detected);
    badge.innerHTML = detected ? "<i></i> Hand detected" : "<i></i> No hand";
    if (!detected) {
      $("#prediction").textContent = "—";
      $("#confidence-text").textContent = camera ? "Show one hand" : "Waiting for a hand";
      $("#confidence-value").textContent = "0%";
      $("#confidence-bar").style.width = "0%";
      $("#sentence-live-letter").textContent = "—";
      $("#sentence-live-status").innerHTML = camera
        ? "<i></i> No hand detected"
        : "<i></i> Waiting for camera";
      $("#append-sign").disabled = true;
      latestPrediction = null;
      latestConfidence = null;
      clearCandidate();
    }
  }

  function drawHand(landmarks) {
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    if (typeof drawConnectors === "function" && typeof HAND_CONNECTIONS !== "undefined") {
      drawConnectors(ctx, landmarks, HAND_CONNECTIONS, { color: "#7dd3fc", lineWidth: 3 });
      drawLandmarks(ctx, landmarks, { color: "#c4b5fd", lineWidth: 2 });
    }
  }

  async function requestPrediction(landmarks) {
    if (requestInFlight || performance.now() - lastRequestAt < API_INTERVAL_MS) return;
    requestInFlight = true;
    lastRequestAt = performance.now();
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ features: featuresFromLandmarks(landmarks) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || `Prediction failed (${response.status})`);
      if (typeof data.prediction !== "string" || data.prediction.length === 0) {
        throw new Error("The prediction API returned an invalid label.");
      }
      const confidence = typeof data.confidence === "number" && Number.isFinite(data.confidence)
        ? Math.max(0, Math.min(1, data.confidence))
        : null;
      updatePredictionDisplay(data.prediction, confidence);
      setModelStatus(true, "Model ready");
      $("#camera-message").textContent = "Camera is active. Hold a handshape steady to confirm it.";
      updateStability(data.prediction, confidence);
    } catch (error) {
      console.error("SignSense prediction request failed.", error);
      $("#camera-message").textContent = `Prediction error: ${error.message}`;
      $("#confidence-text").textContent = "Could not get a prediction";
      setModelStatus(false, "Prediction error");
    } finally {
      requestInFlight = false;
    }
  }

  function onResults(results) {
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    const landmarks = results.multiHandLandmarks && results.multiHandLandmarks[0];
    if (!landmarks) {
      updateHandStatus(false);
      return;
    }
    updateHandStatus(true);
    drawHand(landmarks);
    void requestPrediction(landmarks);
  }

  function updateStability(label, confidence) {
    if (confidence !== null && confidence < MIN_CONFIDENCE) {
      clearCandidate();
      $("#stability-label").textContent = "Low confidence";
      return;
    }
    if (candidateLabel !== label) {
      candidateLabel = label;
      candidateCount = 1;
      candidateFired = false;
    } else {
      candidateCount += 1;
    }
    $("#stability-label").textContent = `${Math.min(candidateCount, STABILITY_FRAMES)} / ${STABILITY_FRAMES}`;
    if (candidateCount < STABILITY_FRAMES || candidateFired) return;
    candidateFired = true;
    const now = Date.now();
    if (now - (lastConfirmedAt.get(label) || 0) < DUPLICATE_COOLDOWN_MS) {
      $("#stability-label").textContent = "Cooldown";
      return;
    }
    lastConfirmedAt.set(label, now);
    latestStableLabel = label;
    $("#stability-label").textContent = "Confirmed";
    recordRecognition(label, confidence);
    evaluatePractice(label, confidence);
  }

  function recordRecognition(label, confidence) {
    const event = { label, confidence, at: new Date().toISOString() };
    state.recognitions.unshift(event);
    state.recognitions = state.recognitions.slice(0, 500);
    if (label === "Space") {
      if (state.sentence && !/\s$/.test(state.sentence)) state.sentence += " ";
    } else if (label.length === 1 && /^[A-Z]$/i.test(label)) {
      state.sentence += label.toUpperCase();
    }
    persistState();
    renderDashboardData();
    renderRecognitionHistory();
    renderSentence();
    renderAnalytics();
  }

  async function startCamera() {
    if (camera || stream) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      $("#camera-message").textContent = "Camera access requires HTTPS or localhost and a supported browser.";
      showToast("This browser cannot access a camera. Use HTTPS or localhost.", "error");
      return;
    }
    if (typeof Hands !== "function" || typeof Camera !== "function") {
      $("#camera-message").textContent = "MediaPipe could not load. Check your internet connection and reload.";
      showToast("MediaPipe could not load. Check your internet connection.", "error");
      return;
    }
    $("#start-camera").disabled = true;
    $("#camera-message").textContent = "Requesting camera permission…";
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
      hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7
      });
      hands.onResults(onResults);
      camera = new Camera(video, {
        onFrame: async () => {
          if (hands && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) await hands.send({ image: video });
        },
        width: 640,
        height: 480
      });
      await camera.start();
      $("#camera-placeholder").classList.add("hidden");
      $("#camera-status").classList.add("running");
      $("#camera-status").innerHTML = "<i></i> Camera running";
      $("#start-camera").disabled = true;
      $("#stop-camera").disabled = false;
      $("#camera-message").textContent = "Camera is active. Hold a handshape steady to confirm it.";
      setModelStatus(true, "Model ready");
    } catch (error) {
      console.error("Could not start the SignSense camera.", error);
      await stopCamera(false);
      const message = error.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in your browser settings, then try again."
        : error.name === "NotFoundError"
          ? "No camera was found. Connect a camera and try again."
          : `Camera could not start: ${error.message}`;
      $("#camera-message").textContent = message;
      showToast(message, "error");
      $("#start-camera").disabled = false;
    }
  }

  async function stopCamera(showStoppedMessage = true) {
    if (camera) {
      camera.stop();
      camera = null;
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    if (hands) {
      const currentHands = hands;
      hands = null;
      try {
        await currentHands.close();
      } catch (error) {
        console.error("Could not close the MediaPipe Hands instance cleanly.", error);
      }
    }
    video.srcObject = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    $("#camera-placeholder").classList.remove("hidden");
    $("#camera-status").classList.remove("running");
    $("#camera-status").innerHTML = "<i></i> Camera stopped";
    $("#start-camera").disabled = false;
    $("#stop-camera").disabled = true;
    updateHandStatus(false);
    if (showStoppedMessage) $("#camera-message").textContent = "Camera stopped. Your saved practice data remains in this browser.";
  }

  function renderSentence() {
    const display = $("#sentence-display");
    display.textContent = "";
    if (state.sentence) display.textContent = state.sentence;
    else {
      const placeholder = document.createElement("span");
      placeholder.className = "empty-sentence";
      placeholder.textContent = "Your recognized letters will appear here…";
      display.append(placeholder);
    }
    const length = Array.from(state.sentence).length;
    $("#char-count").textContent = `${length} ${length === 1 ? "character" : "characters"}`;
  }

  function appendCurrentSign() {
    if (!latestPrediction) {
      showToast("Start recognition and wait for a model prediction first.");
      return;
    }
    if (latestPrediction === "Space") {
      if (state.sentence && !/\s$/.test(state.sentence)) state.sentence += " ";
    } else if (latestPrediction.length === 1 && /^[A-Z]$/i.test(latestPrediction)) {
      state.sentence += latestPrediction.toUpperCase();
    } else {
      showToast(`The model label “${latestPrediction}” cannot be added as a letter.`);
      return;
    }
    persistState();
    renderSentence();
  }

  function addSpace() {
    if (state.sentence && !/\s$/.test(state.sentence)) {
      state.sentence += " ";
      persistState();
      renderSentence();
    }
  }

  function undoSentence() {
    const chars = Array.from(state.sentence);
    if (chars.length) {
      chars.pop();
      state.sentence = chars.join("");
      persistState();
      renderSentence();
    }
  }

  async function copySentence() {
    if (!state.sentence) {
      showToast("Add a sign to your sentence before copying.");
      return;
    }
    try {
      await navigator.clipboard.writeText(state.sentence);
      showToast("Sentence copied to clipboard.");
    } catch (error) {
      console.error("Could not copy the sentence.", error);
      showToast("Clipboard access failed. Check your browser permissions and try again.", "error");
    }
  }

  function speakSentence() {
    if (!state.sentence.trim()) {
      showToast("Add a sign to your sentence before using speech.");
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("Text-to-speech is not supported by this browser.", "error");
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(state.sentence));
  }

  function illustration(letter) {
    const data = ALPHABET[letter];
    const xs = [18, 31, 44, 57];
    const fingers = data.fingers.map((extended, index) => {
      const top = extended ? 8 + (index === 1 ? 0 : 4) : 34 + (index % 2) * 3;
      const width = index === 0 ? 8 : 9;
      const x = xs[index] - width / 2;
      return `<path d="M${x} 49 L${x} ${top + 5} Q${x} ${top} ${x + width / 2} ${top} Q${x + width} ${top} ${x + width} ${top + 5} L${x + width} 51Z" fill="#b9a5ff" stroke="#8870d6" stroke-width="1"/>`;
    }).join("");
    let thumbPath = "M18 61 Q8 59 8 51 Q8 46 13 47 L23 52 L27 59Z";
    if (data.thumb === "across" || data.thumb === "under-three" || data.thumb === "under-two" || data.thumb === "between-curled") {
      thumbPath = "M19 58 Q27 52 35 55 L40 60 Q30 65 21 65Z";
    } else if (data.thumb === "curve") {
      thumbPath = "M19 61 Q7 53 13 43 Q17 38 22 43 L29 53 L26 61Z";
    } else if (data.thumb === "touch") {
      thumbPath = "M19 59 Q10 54 14 48 Q18 44 24 48 L31 54 L27 61Z";
    } else if (data.thumb === "between") {
      thumbPath = "M19 57 Q27 52 34 47 Q39 45 40 49 Q40 54 31 60 L24 64Z";
    } else if (data.thumb === "point-side") {
      thumbPath = "M18 61 Q8 57 3 48 Q1 44 5 42 Q9 41 13 47 L25 55 L27 62Z";
    }
    return `<svg viewBox="0 0 74 82" role="img" aria-label="Simplified ${letter} handshape cue"><g stroke-linejoin="round">${fingers}<path d="M17 49 Q18 44 24 45 L58 48 Q63 49 62 56 L59 70 Q58 76 52 77 L28 77 Q21 76 19 70Z" fill="#9e88ee" stroke="#8870d6" stroke-width="1.2"/><path d="${thumbPath}" fill="#b9a5ff" stroke="#8870d6" stroke-width="1.2"/></g><path d="M29 69 Q39 72 51 69" fill="none" stroke="#7560bc" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  }

  function renderAlphabet() {
    const search = $("#letter-search").value.trim().toLowerCase();
    const grid = $("#alphabet-grid");
    const letters = Object.keys(ALPHABET).filter((letter) => {
      const data = ALPHABET[letter];
      const matchesFilter = activeFilter === "all" || (activeFilter === "motion" ? Boolean(data.motion) : !data.motion);
      const searchableText = `${data.cue} ${data.note} ${data.motion ? "motion" : "static"}`.toLowerCase();
      return matchesFilter && (letter.toLowerCase().includes(search) || searchableText.includes(search));
    });
    if (!letters.length) {
      grid.innerHTML = '<div class="no-results">No letters match your search. Try another letter or handshape cue.</div>';
      return;
    }
    grid.innerHTML = letters.map((letter) => {
      const data = ALPHABET[letter];
      return `<button class="letter-card" data-letter="${letter}" aria-label="View ${letter} sign details"><span class="hand-illustration">${illustration(letter)}</span><span class="letter-card-bottom"><strong>${letter}</strong><span class="letter-type${data.motion ? " motion-badge" : ""}">${data.motion ? "MOTION" : "HANDSHAPE"}</span></span></button>`;
    }).join("");
  }

  function openLetter(letter) {
    const data = ALPHABET[letter];
    if (!data) return;
    $("#letter-details").innerHTML = `<p class="eyebrow">ASL FINGERSPELLING GUIDE</p><div class="dialog-content"><span class="hand-illustration">${illustration(letter)}</span><div><h2 class="dialog-letter">${letter}</h2><span class="dialog-subtitle">${data.motion ? "Motion sign · simplified starting pose" : "Static handshape cue"}</span></div></div><p class="dialog-description">${escapeHtml(data.cue)}</p><p class="dialog-note">${escapeHtml(data.note)} ${data.motion ? "The current model cannot recognize the movement component." : "Use the diagram as a simplified visual reminder."}</p>`;
    $("#letter-dialog").showModal();
  }

  function isLetter(value) {
    return typeof value === "string" && /^[A-Z]$/i.test(value);
  }

  function getRecognitionStats() {
    const counts = {};
    let confidenceSum = 0;
    let confidenceCount = 0;
    state.recognitions.forEach((event) => {
      if (isLetter(event.label)) counts[event.label.toUpperCase()] = (counts[event.label.toUpperCase()] || 0) + 1;
      if (typeof event.confidence === "number" && Number.isFinite(event.confidence)) {
        confidenceSum += event.confidence;
        confidenceCount += 1;
      }
    });
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return {
      counts,
      ranked,
      unique: Object.keys(counts).length,
      averageConfidence: confidenceCount ? confidenceSum / confidenceCount : null,
      practiceAccuracy: state.practices.length
        ? state.practices.filter((attempt) => attempt.correct).length / state.practices.length
        : null
    };
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Unknown time";
    return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function recentMarkup(events, emptyMessage) {
    if (!events.length) return `<div class="empty-list">${emptyMessage}</div>`;
    return events.slice(0, 8).map((event) => {
      const label = escapeHtml(event.label);
      const confidence = typeof event.confidence === "number" ? `${(event.confidence * 100).toFixed(0)}% confidence` : "Probability unavailable";
      return `<div class="recent-item"><span class="recent-letter">${label === "Space" ? "␣" : label}</span><span class="recent-meta"><strong>${label === "Space" ? "Space" : `Letter ${label}`}</strong><small>${formatTime(event.at)} · ${confidence}</small></span><span class="recent-trailing">${label === "Space" ? "SPACE" : "CONFIRMED"}</span></div>`;
    }).join("");
  }

  function renderRecognitionHistory() {
    $("#recent-list").innerHTML = recentMarkup(state.recognitions, "Your confirmed predictions will appear here once you start signing.");
  }

  function renderDashboardData() {
    const stats = getRecognitionStats();
    $("#stat-signs").textContent = state.recognitions.length;
    $("#stat-letters").innerHTML = `${stats.unique}<span class="stat-of"> / 26</span>`;
    $("#stat-accuracy").textContent = stats.practiceAccuracy === null ? "—" : `${(stats.practiceAccuracy * 100).toFixed(0)}%`;
    $("#stat-practice-count").textContent = state.practices.length
      ? `${state.practices.length} real ${state.practices.length === 1 ? "attempt" : "attempts"}`
      : "No practice attempts yet";
    $("#stat-top").textContent = stats.ranked.length ? stats.ranked[0][0] : "—";
    $("#stat-top-count").textContent = stats.ranked.length
      ? `${stats.ranked[0][1]} confirmed ${stats.ranked[0][1] === 1 ? "sign" : "signs"}`
      : "Waiting for your first sign";
    $("#analytics-signs").textContent = state.recognitions.length;
    $("#analytics-letters").textContent = `${stats.unique} / 26`;
    $("#analytics-accuracy").textContent = stats.practiceAccuracy === null ? "—" : `${(stats.practiceAccuracy * 100).toFixed(0)}%`;
    $("#analytics-attempts").textContent = state.practices.length
      ? `${state.practices.length} actual practice ${state.practices.length === 1 ? "attempt" : "attempts"}`
      : "No practice attempts yet";
    $("#analytics-confidence").textContent = stats.averageConfidence === null
      ? "—"
      : `${(stats.averageConfidence * 100).toFixed(1)}%`;
    renderAnalytics();
    renderPracticeHistory();
  }

  function renderAnalytics() {
    const stats = getRecognitionStats();
    $("#analytics-history").innerHTML = recentMarkup(state.recognitions, "No confirmed predictions have been recorded yet.");
    const frequency = stats.ranked.slice(0, 6);
    $("#frequency-list").innerHTML = frequency.length
      ? frequency.map(([letter, count]) => `<div class="frequency-row"><span class="frequency-letter">${letter}</span><span class="frequency-track"><i style="width:${Math.max(7, count / frequency[0][1] * 100)}%"></i></span><span class="frequency-count">${count}</span></div>`).join("")
      : '<div class="empty-list">Recognized letters will be ranked here after you practice.</div>';

    const today = new Date();
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      const count = state.recognitions.filter((event) => {
        const eventDate = new Date(event.at);
        return !Number.isNaN(eventDate.getTime())
          && eventDate.getFullYear() === date.getFullYear()
          && eventDate.getMonth() === date.getMonth()
          && eventDate.getDate() === date.getDate();
      }).length;
      days.push({ date, count });
    }
    const max = Math.max(1, ...days.map((day) => day.count));
    $("#recognition-chart").innerHTML = days.some((day) => day.count)
      ? days.map((day) => `<div class="chart-column"><span class="chart-count">${day.count || ""}</span><div class="chart-bar" style="height:${Math.max(day.count ? 8 : 2, day.count / max * 100)}%"></div><span class="chart-label">${day.date.toLocaleDateString([], { weekday: "short" })}</span></div>`).join("")
      : '<div class="chart-empty">Your actual recognition activity will appear here.</div>';
  }

  function evaluatePractice(label, confidence) {
    if (!targetLetter || !isLetter(label)) return;
    const correct = label.toUpperCase() === targetLetter;
    const attempt = {
      target: targetLetter,
      prediction: label.toUpperCase(),
      confidence,
      correct,
      at: new Date().toISOString()
    };
    state.practices.unshift(attempt);
    state.practices = state.practices.slice(0, 200);
    persistState();
    practiceRound += 1;
    $("#practice-feedback").textContent = correct
      ? `Correct! The model recognized ${label.toUpperCase()}. Generate another target when ready.`
      : `Not quite — the model recognized ${label.toUpperCase()}. Adjust your handshape and try again.`;
    $("#practice-feedback").className = `practice-feedback ${correct ? "correct" : "incorrect"}`;
    $("#practice-detected").textContent = label.toUpperCase();
    $("#round-count").textContent = `Attempt ${practiceRound}`;
    $("#practice-helper").textContent = correct
      ? "That target is complete. Generate another letter to continue."
      : "Your target stays active so you can adjust and try again.";
    renderDashboardData();
    renderPracticeHistory();
  }

  function generateTarget() {
    const letters = Object.keys(ALPHABET);
    let next = letters[Math.floor(Math.random() * letters.length)];
    if (letters.length > 1 && next === targetLetter) {
      next = letters[(letters.indexOf(next) + 1 + Math.floor(Math.random() * (letters.length - 1))) % letters.length];
    }
    targetLetter = next;
    $("#target-letter").textContent = next;
    $("#target-caption").textContent = ALPHABET[next].cue;
    $("#practice-feedback").textContent = "Target ready. Hold the handshape steady in front of your camera.";
    $("#practice-feedback").className = "practice-feedback";
    $("#practice-helper").textContent = "Start the camera, then hold your target handshape steady.";
  }

  function renderPracticeHistory() {
    const total = state.practices.length;
    const correct = state.practices.filter((attempt) => attempt.correct).length;
    const accuracy = total ? correct / total : null;
    $("#practice-score").textContent = `${correct} / ${total}`;
    $("#practice-accuracy").textContent = accuracy === null ? "—" : `${(accuracy * 100).toFixed(0)}%`;
    $("#practice-bar").style.width = accuracy === null ? "0%" : `${accuracy * 100}%`;
    if (!total) {
      $("#practice-history").innerHTML = '<div class="empty-list">Your actual target checks will be recorded here.</div>';
      return;
    }
    $("#practice-history").innerHTML = state.practices.slice(0, 8).map((attempt) => {
      const result = attempt.correct ? "Correct" : `Recognized ${escapeHtml(attempt.prediction)}`;
      return `<div class="recent-item"><span class="recent-letter">${escapeHtml(attempt.target)}</span><span class="recent-meta"><strong>Target ${escapeHtml(attempt.target)} · ${result}</strong><small>${formatTime(attempt.at)}</small></span><span class="recent-trailing">${attempt.correct ? "✓ MATCH" : "RETRY"}</span></div>`;
    }).join("");
  }

  navButtons.forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
  $$("[data-go]").forEach((button) => button.addEventListener("click", (event) => {
    if (button instanceof HTMLAnchorElement) event.preventDefault();
    navigate(button.dataset.go);
  }));
  $("#home-start").addEventListener("click", () => {
    navigate("recognition");
    void startCamera();
  });
  $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#start-camera").addEventListener("click", () => void startCamera());
  $("#stop-camera").addEventListener("click", () => void stopCamera());
  $("#append-sign").addEventListener("click", appendCurrentSign);
  $("#add-space").addEventListener("click", addSpace);
  $("#undo-letter").addEventListener("click", undoSentence);
  $("#clear-sentence").addEventListener("click", () => {
    state.sentence = "";
    persistState();
    renderSentence();
  });
  $("#copy-sentence").addEventListener("click", () => void copySentence());
  $("#speak-sentence").addEventListener("click", speakSentence);
  $("#letter-search").addEventListener("input", renderAlphabet);
  $$(".filter-chip").forEach((button) => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    $$(".filter-chip").forEach((chip) => chip.classList.toggle("selected", chip === button));
    renderAlphabet();
  }));
  $("#alphabet-grid").addEventListener("click", (event) => {
    const card = event.target.closest("[data-letter]");
    if (card) openLetter(card.dataset.letter);
  });
  $("#close-letter").addEventListener("click", () => $("#letter-dialog").close());
  $("#letter-dialog").addEventListener("click", (event) => {
    if (event.target === $("#letter-dialog")) $("#letter-dialog").close();
  });
  $("#new-target").addEventListener("click", generateTarget);

  renderSentence();
  renderAlphabet();
  renderDashboardData();
  renderRecognitionHistory();
  void checkApi();
  window.addEventListener("beforeunload", () => {
    if (camera || stream) void stopCamera(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  });
})();
