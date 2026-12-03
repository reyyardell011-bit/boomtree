// Footer Year
document.getElementById("year").textContent = new Date().getFullYear();

// Avatar Fallback Handling
const avatarFrame = document.getElementById("avatar-frame");
const avatarImg = document.getElementById("avatar-img");
if (avatarImg && avatarFrame) {
  avatarImg.addEventListener("error", () => {
    avatarFrame.classList.add("is-fallback");
  });
  if (avatarImg.complete && avatarImg.naturalWidth === 0) {
    avatarFrame.classList.add("is-fallback");
  }
}

// Toast Helper & Copy-to-Clipboard Buttons
const toastEl = document.getElementById("toast");
let toastTimer = null;

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 1900);
}

document.querySelectorAll(".copy-btn").forEach((btn) => {
  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = btn.getAttribute("data-copy");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Link copied to clipboard");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast("Link copied to clipboard");
    }
  });
});

// ============================================================================
// Animated Black-and-White Topographic Contour Canvas (Marching Squares)
// ============================================================================
(() => {
  const canvas = document.getElementById("topo-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const cellSize = 14;
  let cols = 0;
  let rows = 0;
  let field = new Float32Array(0);
  let width = 0;
  let height = 0;
  let dpr = 1;
  let time = 0;
  let pointer = { x: 0.5, y: 0.5, active: false };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cols = Math.ceil(width / cellSize) + 2;
    rows = Math.ceil(height / cellSize) + 2;
    field = new Float32Array(cols * rows);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX / Math.max(width, 1);
    pointer.y = e.clientY / Math.max(height, 1);
    pointer.active = true;
  });

  function sampleElevation(nx, ny, t) {
    const px = pointer.active ? (pointer.x - 0.5) * 0.45 : 0;
    const py = pointer.active ? (pointer.y - 0.5) * 0.45 : 0;

    const x = nx + px;
    const y = ny + py;

    const ridge1 = Math.sin(x * 3.4 + t * 0.42) * Math.cos(y * 3.1 - t * 0.33);
    const ridge2 = Math.sin((x + y) * 2.3 - t * 0.27) * 0.65;
    const peakA = Math.exp(-(((x - 0.28 + Math.sin(t * 0.35) * 0.14) ** 2) + ((y - 0.34 + Math.cos(t * 0.28) * 0.12) ** 2)) * 7.5) * 1.45;
    const peakB = Math.exp(-(((x + 0.32 + Math.cos(t * 0.31) * 0.14) ** 2) + ((y + 0.26 + Math.sin(t * 0.37) * 0.13) ** 2)) * 6.8) * 1.3;
    const basin = -Math.exp(-(((x + 0.06) ** 2) + ((y - 0.08) ** 2)) * 9.0) * 0.85;
    const micro = Math.sin(x * 6.2 - y * 5.4 + t * 0.55) * 0.22;

    return ridge1 + ridge2 + peakA + peakB + basin + micro;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function interpEdge(v1, v2, iso) {
    const denom = v2 - v1;
    if (Math.abs(denom) < 1e-6) return 0.5;
    return Math.max(0, Math.min(1, (iso - v1) / denom));
  }

  function drawContourLevel(iso, strokeStyle, lineWidth) {
    ctx.beginPath();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;

    for (let r = 0; r < rows - 1; r++) {
      const y0 = (r - 1) * cellSize;
      const y1 = y0 + cellSize;

      for (let c = 0; c < cols - 1; c++) {
        const x0 = (c - 1) * cellSize;
        const x1 = x0 + cellSize;

        const tl = field[r * cols + c];
        const tr = field[r * cols + (c + 1)];
        const br = field[(r + 1) * cols + (c + 1)];
        const bl = field[(r + 1) * cols + c];

        let state = 0;
        if (tl >= iso) state |= 8;
        if (tr >= iso) state |= 4;
        if (br >= iso) state |= 2;
        if (bl >= iso) state |= 1;

        if (state === 0 || state === 15) continue;

        const top = [lerp(x0, x1, interpEdge(tl, tr, iso)), y0];
        const right = [x1, lerp(y0, y1, interpEdge(tr, br, iso))];
        const bottom = [lerp(x0, x1, interpEdge(bl, br, iso)), y1];
        const left = [x0, lerp(y0, y1, interpEdge(tl, bl, iso))];

        const addSeg = (p1, p2) => {
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
        };

        switch (state) {
          case 1: addSeg(left, bottom); break;
          case 2: addSeg(bottom, right); break;
          case 3: addSeg(left, right); break;
          case 4: addSeg(top, right); break;
          case 5:
            addSeg(left, top);
            addSeg(bottom, right);
            break;
          case 6: addSeg(top, bottom); break;
          case 7: addSeg(left, top); break;
          case 8: addSeg(left, top); break;
          case 9: addSeg(top, bottom); break;
          case 10:
            addSeg(top, right);
            addSeg(left, bottom);
            break;
          case 11: addSeg(top, right); break;
          case 12: addSeg(left, right); break;
          case 13: addSeg(bottom, right); break;
          case 14: addSeg(left, bottom); break;
        }
      }
    }
    ctx.stroke();
  }

  function render() {
    time += 0.012;
    ctx.clearRect(0, 0, width, height);

    const aspect = width / Math.max(height, 1);
    for (let r = 0; r < rows; r++) {
      const ny = ((r - 1) * cellSize / Math.max(height, 1) - 0.5);
      for (let c = 0; c < cols; c++) {
        const nx = (((c - 1) * cellSize / Math.max(width, 1)) - 0.5) * aspect;
        field[r * cols + c] = sampleElevation(nx, ny, time);
      }
    }

    const levels = [-1.45, -1.15, -0.85, -0.55, -0.25, 0.05, 0.35, 0.65, 0.95, 1.25, 1.55];
    levels.forEach((iso, idx) => {
      const isMajor = idx % 3 === 1;
      const alpha = isMajor ? 0.25 : 0.11;
      const lw = isMajor ? 1.35 : 0.85;
      drawContourLevel(iso, `rgba(255, 255, 255, ${alpha})`, lw);
    });

    requestAnimationFrame(render);
  }

  resize();
  render();
})();

// ============================================================================
// Multi-Track Web Audio Synthesizer BGM Engine
// ============================================================================
(() => {
  const TRACKS = [
    {
      title: "Love Me Not",
      meta: "Dark Alt-Pop • 118 BPM",
      bpm: 118,
      mode: "lovemenot"
    },
    {
      title: "Neon Drift",
      meta: "Drift Phonk • 132 BPM",
      bpm: 132,
      mode: "phonk"
    },
    {
      title: "Cyber Rush",
      meta: "Outrun Synthwave • 128 BPM",
      bpm: 128,
      mode: "synthwave"
    },
    {
      title: "Midnight Velocity",
      meta: "Liquid DnB • 170 BPM",
      bpm: 170,
      mode: "dnb"
    }
  ];

  let currentTrackIndex = 0;
  let isPlaying = false;
  let isMuted = false;
  let volume = 0.55;

  let audioCtx = null;
  let masterGain = null;
  let stepTimer = null;
  let stepCount = 0;

  const overlay = document.getElementById("enter-overlay");
  const playBtn = document.getElementById("play-toggle-btn");
  const prevBtn = document.getElementById("prev-track-btn");
  const nextBtn = document.getElementById("next-track-btn");
  const muteBtn = document.getElementById("mute-btn");
  const volSlider = document.getElementById("volume-slider");
  const volLabel = document.getElementById("volume-label");
  const trackTitleEl = document.getElementById("track-title");
  const trackArtistEl = document.getElementById("track-artist");
  const statusEl = document.getElementById("bgm-status");
  const eqBadge = document.getElementById("eq-badge");
  const iconPlay = document.getElementById("icon-play");
  const iconPause = document.getElementById("icon-pause");
  const iconVolOn = document.getElementById("icon-vol-on");
  const iconVolOff = document.getElementById("icon-vol-off");
  const trackPills = Array.from(document.querySelectorAll(".track-pill"));

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = isMuted ? 0 : volume;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function syncMasterGain() {
    if (!masterGain || !audioCtx) return;
    const target = isMuted ? 0 : volume;
    masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.03);
  }

  function playTone(freq, duration, type = "sine", gainPeak = 0.14, delay = 0, filterCutoff = 2200) {
    if (!audioCtx || !masterGain || freq <= 0) return;
    const now = audioCtx.currentTime + delay;

    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const env = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterCutoff, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.04, duration));

    osc.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playKick(pitchStart = 135, gainPeak = 0.28, decay = 0.18) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(pitchStart, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + decay * 0.85);

    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + decay + 0.02);
  }

  function playSnare(gainPeak = 0.09, decay = 0.11) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const bufferSize = Math.max(1, Math.floor(audioCtx.sampleRate * decay));
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1650, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    noise.start(now);
    noise.stop(now + decay + 0.02);
  }

  function playHat(gainPeak = 0.045, decay = 0.045, highpassFreq = 7200) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const bufferSize = Math.max(1, Math.floor(audioCtx.sampleRate * decay));
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(highpassFreq, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(masterGain);

    src.start(now);
    src.stop(now + decay + 0.02);
  }

  function triggerStep(track, step, stepDur) {
    const s16 = step % 16;

    if (track.mode === "lovemenot") {
      // Moody minor alt-pop hook + warm synth pluck + soft groove
      const chords = [
        [57, 60, 64, 67], // Am7
        [53, 57, 60, 64], // Fmaj7
        [55, 59, 62, 67], // G6
        [52, 55, 59, 64]  // Em7
      ];
      const bar = Math.floor((step % 64) / 16);
      const chord = chords[bar];

      if (s16 === 0) {
        chord.forEach((m) => playTone(midiToFreq(m), stepDur * 14, "triangle", 0.055, 0, 1400));
        playTone(midiToFreq(chord[0] - 12), stepDur * 12, "sine", 0.16, 0, 420);
      }

      const leadPattern = [69, 0, 72, 71, 69, 0, 67, 64, 65, 0, 67, 69, 67, 64, 0, 0];
      const leadNote = leadPattern[s16];
      if (leadNote > 0) {
        playTone(midiToFreq(leadNote), stepDur * 1.4, "sine", 0.09, 0, 2600);
      }

      if (s16 === 0 || s16 === 6 || s16 === 10) playKick(118, 0.22, 0.16);
      if (s16 === 4 || s16 === 12) playSnare(0.06, 0.09);
      if (s16 % 2 === 0) playHat(0.03, 0.04, 6800);

    } else if (track.mode === "phonk") {
      // Driving drift phonk: heavy sub, metallic cowbell pattern, crisp hats
      const cowbellNotes = [73, 0, 76, 0, 73, 78, 76, 0, 73, 0, 76, 79, 78, 0, 76, 73];
      const bassNotes = [37, 37, 0, 37, 37, 0, 40, 37, 36, 36, 0, 36, 39, 0, 36, 34];

      if (bassNotes[s16] > 0) {
        playTone(midiToFreq(bassNotes[s16]), stepDur * 1.6, "sawtooth", 0.17, 0, 320);
        playKick(145, 0.26, 0.17);
      }

      if (cowbellNotes[s16] > 0) {
        const f = midiToFreq(cowbellNotes[s16]);
        playTone(f, stepDur * 0.9, "square", 0.065, 0, 3400);
        playTone(f * 1.48, stepDur * 0.8, "triangle", 0.05, 0, 3400);
      }

      if (s16 === 4 || s16 === 12) playSnare(0.11, 0.12);
      playHat(s16 % 2 === 0 ? 0.05 : 0.03, 0.035, 7600);

    } else if (track.mode === "synthwave") {
      // Energetic outrun arp + octave bass + punchy backbeat
      const arpSeq = [45, 52, 57, 60, 64, 60, 57, 52, 41, 48, 53, 57, 60, 57, 53, 48];
      const bassRoot = s16 < 8 ? 33 : 29;

      playTone(midiToFreq(bassRoot), stepDur * 0.85, "sawtooth", 0.13, 0, 650);
      playTone(midiToFreq(arpSeq[s16]), stepDur * 0.8, "sawtooth", 0.075, 0, 2800);

      if (s16 % 4 === 0) playKick(132, 0.25, 0.15);
      if (s16 === 4 || s16 === 12) playSnare(0.1, 0.13);
      if (s16 % 2 === 1) playHat(0.045, 0.04, 7000);

    } else if (track.mode === "dnb") {
      // Upbeat liquid/atmospheric DnB breakbeat + lush pad
      const padChord = s16 < 8 ? [57, 60, 64, 67] : [60, 64, 67, 71];
      if (s16 === 0) {
        padChord.forEach((m) => playTone(midiToFreq(m), stepDur * 7.5, "triangle", 0.05, 0, 1900));
      }

      const subNotes = [45, 0, 0, 45, 0, 0, 48, 0, 43, 0, 0, 43, 0, 47, 48, 0];
      if (subNotes[s16] > 0) {
        playTone(midiToFreq(subNotes[s16]), stepDur * 1.4, "sine", 0.18, 0, 260);
      }

      if (s16 === 0 || s16 === 10) playKick(128, 0.23, 0.12);
      if (s16 === 4 || s16 === 12) playSnare(0.095, 0.1);
      playHat(0.04, 0.032, 8000);
    }
  }

  function startScheduler() {
    stopScheduler();
    const track = TRACKS[currentTrackIndex];
    const sixteenthSec = 60 / track.bpm / 4;

    stepTimer = setInterval(() => {
      if (!isPlaying) return;
      ensureAudioContext();
      triggerStep(track, stepCount, sixteenthSec);
      stepCount++;
    }, sixteenthSec * 1000);
  }

  function stopScheduler() {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
  }

  function updateUI() {
    const track = TRACKS[currentTrackIndex];
    trackTitleEl.textContent = track.title;
    trackArtistEl.textContent = track.meta;

    trackPills.forEach((pill, idx) => {
      pill.classList.toggle("active", idx === currentTrackIndex);
    });

    iconPlay.classList.toggle("hidden", isPlaying);
    iconPause.classList.toggle("hidden", !isPlaying);
    eqBadge.classList.toggle("playing", isPlaying && !isMuted);
    statusEl.textContent = isPlaying ? (isMuted ? "MUTED" : "PLAYING") : "PAUSED";

    const mutedNow = isMuted || Number(volSlider.value) === 0;
    iconVolOn.classList.toggle("hidden", mutedNow);
    iconVolOff.classList.toggle("hidden", !mutedNow);
    volLabel.textContent = `${isMuted ? 0 : Number(volSlider.value)}%`;
  }

  function setPlaying(nextState) {
    isPlaying = nextState;
    if (isPlaying) {
      ensureAudioContext();
      syncMasterGain();
      startScheduler();
    } else {
      stopScheduler();
    }
    updateUI();
  }

  function selectTrack(index, autoPlay = true) {
    currentTrackIndex = (index + TRACKS.length) % TRACKS.length;
    stepCount = 0;
    if (autoPlay) {
      setPlaying(true);
    } else {
      updateUI();
    }
  }

  function dismissOverlayAndStart() {
    if (overlay && !overlay.classList.contains("hidden-overlay")) {
      overlay.classList.add("hidden-overlay");
    }
    setPlaying(true);
  }

  if (overlay) {
    overlay.addEventListener("click", dismissOverlayAndStart);
    overlay.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dismissOverlayAndStart();
      }
    });
  }

  playBtn?.addEventListener("click", () => {
    setPlaying(!isPlaying);
  });

  prevBtn?.addEventListener("click", () => {
    selectTrack(currentTrackIndex - 1, true);
  });

  nextBtn?.addEventListener("click", () => {
    selectTrack(currentTrackIndex + 1, true);
  });

  trackPills.forEach((pill, idx) => {
    pill.addEventListener("click", () => {
      selectTrack(idx, true);
    });
  });

  muteBtn?.addEventListener("click", () => {
    if (isMuted) {
      isMuted = false;
      if (Number(volSlider.value) === 0) {
        volSlider.value = "55";
        volume = 0.55;
      }
    } else {
      isMuted = true;
    }
    syncMasterGain();
    updateUI();
  });

  volSlider?.addEventListener("input", () => {
    const val = Number(volSlider.value);
    volume = val / 100;
    isMuted = val === 0;
    syncMasterGain();
    updateUI();
  });

  updateUI();
})();
