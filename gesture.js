/* gesture.js — webcam + Google Teachable Machine model = the game controller.
   Classification runs in its own self-scheduling async loop, so the render loop never waits for it. */
'use strict';
(() => {
  const { CFG, Store } = INV;
  // Indexed by sensitivity 1..5: smoothing weight of the newest frame / frames needed to accept a change.
  const ALPHA = [0, .38, .48, .6, .72, .88], FRAMES = [0, 4, 3, 2, 2, 1];
  const INTERVAL = 45;            // target ms between classifications
  const REJUMP_GAP = 180;         // SCISSORS must be gone this long before it can jump again

  const loadScript = src => new Promise((ok, fail) => {
    const s = document.createElement('script');
    const kill = setTimeout(() => { s.remove(); fail(new Error('timeout')); }, 30000);
    s.src = src;
    s.onload = () => { clearTimeout(kill); ok(); };
    s.onerror = () => { clearTimeout(kill); s.remove(); fail(new Error('script')); };
    document.head.appendChild(s);
  });
  const withTimeout = (p, ms) => {
    let id;
    return Promise.race([p, new Promise((_, no) => { id = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(id));
  };

  class GestureController {
    constructor() {
      this.model = null; this.modelPromise = null; this.stream = null; this.session = 0;
      this.status = 'off';         // off | loading | camera | ready | error
      this.message = ''; this.errorMessage = '';
      this.onStatus = null; this.onLost = null;
      this.views = [];             // preview canvases
      this.video = document.createElement('video');
      this.video.playsInline = true; this.video.muted = true;
      this.frame = document.createElement('canvas');       // exactly what the model sees
      this.frame.width = this.frame.height = 224;
      this.fctx = this.frame.getContext('2d', { willReadFrequently: false });
      this.classes = [{ label: 'Rock', g: 'rock' }, { label: 'Paper', g: 'paper' }, { label: 'Scissors', g: 'scissors' }, { label: 'Normal', g: 'none' }];
      this.reset();
    }
    reset() {
      this.ema = this.classes.map(() => 0);
      this.current = 'none'; this.raw = 'none'; this.confidence = 0;
      this.pending = null; this.pendingN = 0; this.lastAt = -1e9; this.interval = 60;
      this.scissorsSeen = -1e9; this.jumpSeq = 0; this.changedAt = 0; this.fails = 0;
    }
    set(status, message) { this.status = status; this.message = message || ''; if (this.onStatus) this.onStatus(); }

    /* ---- model ---- */
    loadModel() {
      if (!this.modelPromise) {
        this.modelPromise = this._load().catch(e => { this.modelPromise = null; throw e; });   // allow retry
      }
      return this.modelPromise;
    }
    async _load() {
      try {
        if (!window.tf) await loadScript(CFG.TF_URL);
        if (!window.tmImage) await loadScript(CFG.TM_URL);
      } catch (e) {
        throw new Error('Could not download TensorFlow.js or the Teachable Machine library. Check your internet connection and retry.');
      }
      let model;
      try {
        model = await withTimeout(window.tmImage.load(CFG.MODEL_URL + 'model.json', CFG.MODEL_URL + 'metadata.json'), 45000);
      } catch (e) {
        throw new Error('Your Teachable Machine model could not be loaded. Check your connection and that the model is still published at ' + CFG.MODEL_URL);
      }
      const classes = model.getClassLabels().map(label => ({
        label, g: /rock/i.test(label) ? 'rock' : /scissor/i.test(label) ? 'scissors' : /paper/i.test(label) ? 'paper' : 'none'
      }));
      for (const g of ['rock', 'paper', 'scissors'])
        if (!classes.some(c => c.g === g)) throw new Error(`The model has no class named "${g}". Found: ${classes.map(c => c.label).join(', ')}.`);
      this.classes = classes; this.ema = classes.map(() => 0);
      this.fctx.fillRect(0, 0, 224, 224);
      await model.predict(this.frame);       // compile shaders now, not during play
      this.model = model;
      return model;
    }

    /* ---- webcam ---- */
    async start() {
      if (this.status === 'ready' && this.stream) return true;
      this.stop();
      const id = ++this.session;
      try {
        this.set('loading', 'Loading your Teachable Machine model…');
        await this.loadModel();
        if (id !== this.session) return false;
        this.set('camera', 'Waiting for webcam permission…');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          const e = new Error(); e.name = 'Unsupported'; throw e;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user', frameRate: { ideal: 30 } }
        });
        if (id !== this.session) { stream.getTracks().forEach(t => t.stop()); return false; }
        this.stream = stream;
        stream.getVideoTracks()[0].onended = () => { if (id === this.session) this.fail('The webcam was disconnected or taken by another app.', true); };
        this.video.srcObject = stream;
        await this.video.play();
        if (id !== this.session) return false;
        this.reset();
        this.set('ready', 'Camera and model ready');
        this.loop(id);
        return true;
      } catch (e) {
        if (id !== this.session) return false;
        this.fail(this.explain(e), false);
        return false;
      }
    }
    explain(e) {
      switch (e && e.name) {
        case 'NotAllowedError': case 'SecurityError':
          return 'Webcam permission was denied. Click the camera icon in the address bar, allow access, then press RETRY.';
        case 'NotFoundError': case 'OverconstrainedError':
          return 'No webcam was found. Connect a camera and press RETRY.';
        case 'NotReadableError': case 'AbortError':
          return 'The webcam is busy. Close other apps using it (Zoom, Teams, Photo Booth…) and press RETRY.';
        case 'Unsupported':
          return 'Webcam access needs a secure page. Open the game with Live Server (http://localhost or http://127.0.0.1) or over https.';
        default: return (e && e.message) || 'The camera could not be started.';
      }
    }
    fail(msg, lost) {
      this.stop(); this.errorMessage = msg; this.set('error', msg);
      if (lost && this.onLost) this.onLost(msg);
    }
    /** Stops the loop and releases the webcam. The model stays cached for a fast restart. */
    stop() {
      this.session++;
      if (this.stream) this.stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
      this.stream = null;
      this.video.pause(); this.video.srcObject = null;
      this.reset();
      for (const v of this.views) v.getContext('2d').clearRect(0, 0, v.width, v.height);
      if (this.status !== 'off') this.set('off');
    }

    /* ---- async classification loop ---- */
    async loop(id) {
      while (id === this.session) {
        const t0 = performance.now();
        try {
          if (this.video.readyState >= 2 && !document.hidden) {
            this.grab();
            const preds = await this.model.predict(this.frame);
            if (id !== this.session) return;
            this.ingest(preds.map(p => p.probability), performance.now());
            this.fails = 0;
          }
        } catch (e) {
          if (id !== this.session) return;
          if (++this.fails > 20) { this.fail('Gesture recognition stopped working: ' + (e.message || e), true); return; }
        }
        await new Promise(r => setTimeout(r, Math.max(6, INTERVAL - (performance.now() - t0))));
      }
    }
    /** Centre-cropped, mirrored square: the same framing Teachable Machine trains with. */
    grab() {
      const v = this.video, s = Math.min(v.videoWidth, v.videoHeight), f = this.fctx;
      if (!s) return;
      f.save(); f.translate(224, 0); f.scale(-1, 1);
      f.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 224, 224);
      f.restore();
      for (const c of this.views) if (c.offsetParent) c.getContext('2d').drawImage(this.frame, 0, 0, c.width, c.height);
    }

    /** Smoothing, threshold with hysteresis, and frame confirmation. `now` in ms. */
    ingest(probs, now) {
      const sens = Store.data.sensitivity, thr = Store.data.confidence, a = ALPHA[sens];
      const gap = now - this.lastAt; this.lastAt = now;
      if (gap > 0 && gap < 1000) this.interval += (gap - this.interval) * .1;
      let best = 0;
      for (let i = 0; i < this.ema.length; i++) {
        this.ema[i] += ((probs[i] || 0) - this.ema[i]) * a;
        if (this.ema[i] > this.ema[best]) best = i;
      }
      const g = this.classes[best].g;
      this.raw = g; this.confidence = this.ema[best];
      const need = g === this.current ? thr - .15 : thr;           // hysteresis keeps a held gesture stable
      const cand = this.ema[best] >= need ? g : 'none';
      if (cand === this.current) { this.pending = null; this.pendingN = 0; }
      else {
        if (cand === this.pending) this.pendingN++; else { this.pending = cand; this.pendingN = 1; }
        let frames = this.interval > 110 ? 1 : FRAMES[sens];       // slow computers confirm faster
        if (cand === 'none') frames += 1;                          // ride out single uncertain frames
        if (this.pendingN >= frames) {
          if (cand === 'scissors' && now - this.scissorsSeen > REJUMP_GAP) this.jumpSeq++;
          this.current = cand; this.changedAt = now; this.pending = null; this.pendingN = 0;
        }
      }
      if (this.current === 'scissors') this.scissorsSeen = now;
    }
    /** Confirmed gesture, or 'none' when the recogniser has gone quiet. */
    get(now = performance.now()) { return now - this.lastAt > 800 ? 'none' : this.current; }
    fps() { return Math.round(1000 / Math.max(1, this.interval)); }
  }
  INV.GestureController = GestureController;
})();
