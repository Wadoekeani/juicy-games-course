// Synthesizer: the low-level Web Audio layer. This game has no audio files; every sound is built live from oscillators and noise.
//
// Two building blocks are enough:
//   · tone  : one oscillator (sine, triangle, square, sawtooth); the pitch can slide from f0 to f1, the volume jumps up and then fades out exponentially
//   · noise : a burst of white noise through a filter; the filter frequency can slide too (whoosh, splat and the crack of a hit are all noise)
//
// All times come from engine.now(), never from AudioContext directly. That way the recording tool can swap the context for
// an OfflineAudioContext and swap now for "the current frame's time", and render the whole track in one pass.

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const MIX = {
  volume: 1.8, // master volume of all sounds (shipped: .62; measured: the tutorial edition has sound effects but no music, so at .62 the whole mix is only -23 LUFS, and the course videos target -16 LUFS, so it's turned up)
  master: 0.9, // the final master volume (shipped: .9)
  compressor: { threshold: -20, knee: 12, ratio: 4, attack: 0.004, release: 0.14 }, // glues the volume together, so quiet sounds get lifted too (shipped: threshold -15; changed to -20 to go with the higher volume)
  lanes: 32, // number of mixing "lanes" (see makeLanes). If more sound nodes play at once than twice the lane count, the recorded track can come out slightly different each time
  limiter: { threshold: -6, knee: 0, ratio: 20, attack: 0.001, release: 0.08 }, // a fast, very hard compressor used as a limiter: a pile of sounds won't distort (shipped: -3; changed to -6 after raising the volume; a 20-second test clip peaked at -1.45 dBTP)
};

// which AudioContext we use and what time it is now. null until useAudio is called: every sound stays silent
export const engine = { context: null, now: null, out: null, noise: null, whoosh: null, custom: false, last: {}, voices: [], lanes: [], nextLane: 1 };

// swap in your own context and clock. Normally called with no arguments: use the page's AudioContext, and time is the context's time
export function useAudio({ context = new AudioContext(), now = () => context.currentTime } = {}) {
  engine.context = context;
  engine.now = now;
  engine.custom = 'startRendering' in context; // an offline context doesn't (and can't) resume
  engine.last = {};
  engine.voices = [];
  const compressor = makeCompressor(MIX.compressor);
  const limiter = makeCompressor(MIX.limiter);
  const master = context.createGain();
  master.gain.value = MIX.master;
  master.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(context.destination);
  engine.out = context.createGain();
  engine.out.gain.value = MIX.volume;
  engine.out.connect(master);
  makeLanes(context, engine.out);
  engine.noise = makeNoiseBuffer(context);
  engine.whoosh = makeWhoosh(context);
}

// Why "lanes": Web Audio adds up sounds connected to the same node, but with 3 or more connected, the order of adding isn't fixed.
// Adding floats in a different order changes the last digit, so the same recording would never produce a bit-identical track twice.
// The fix: each sound takes its own lane in turn, and the lanes are added pairwise all the way down (each node adds at most 2 inputs, and adding two numbers doesn't depend on order).
function makeLanes(context, destination) {
  engine.lanes = [];
  engine.nextLane = 1; // lane 0 is kept for the whoosh
  let sum = null;
  for (let i = 0; i < MIX.lanes; i++) {
    const lane = context.createGain();
    engine.lanes.push(lane);
    if (!sum) {
      sum = lane;
      continue;
    }
    const merged = context.createGain();
    sum.connect(merged);
    lane.connect(merged);
    sum = merged;
  }
  sum.connect(destination);
}

// which lane the next sound uses (round robin, skipping the whoosh lane)
function takeLane() {
  const lane = engine.lanes[engine.nextLane];
  engine.nextLane = (engine.nextLane % (MIX.lanes - 1)) + 1;
  return lane;
}

function makeCompressor(setting) {
  const node = engine.context.createDynamicsCompressor();
  for (const [name, value] of Object.entries(setting)) node[name].value = value;
  return node;
}

// 1.5 seconds of white noise. Uses its own small random generator, not the game's (so turning sound on or off doesn't throw off the game's seed)
function makeNoiseBuffer(context) {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 1.5), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  return buffer;
}

// one note: pitch slides from f0 to f1 over dur seconds. Volume rises to vol within 5 ms, then decays exponentially to almost silent. delay is "start this many seconds later"
export function tone(type, f0, f1, dur, vol, delay = 0) {
  const { context } = engine;
  const at = engine.now() + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain);
  gain.connect(takeLane());
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

// a burst of noise: filter type filter ('lowpass', 'bandpass', 'highpass'), frequency slides from f0 to f1.
// offset is where in the noise to start playing (different each time, so two hits never sound identical)
export function noise(dur, vol, filter, f0, f1, q = 1, delay = 0, offset = 0) {
  const { context } = engine;
  const at = engine.now() + delay;
  const source = context.createBufferSource();
  const biquad = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = engine.noise;
  source.loop = true;
  biquad.type = filter;
  biquad.Q.value = q;
  biquad.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) biquad.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  gain.gain.setValueAtTime(vol, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  source.connect(biquad);
  biquad.connect(gain);
  gain.connect(takeLane());
  source.start(at, offset);
  source.stop(at + dur + 0.03);
}

// whoosh: a noise that plays all the time, volume 0 at first. After that, setWhoosh adjusts the volume and filter frequency every frame
function makeWhoosh(context) {
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = engine.noise;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 300;
  filter.Q.value = 1.4;
  gain.gain.value = 0;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(engine.lanes[0]);
  source.start(0);
  return { filter, gain };
}

// Use setTargetAtTime (time constant 0.05 s: about 63% of the way after 0.05 s, 95% after 0.15 s) instead of setting the value directly: updating every frame won't produce a stair-step "click"
export function setWhoosh(volume, frequency) {
  if (!engine.whoosh) return;
  const at = engine.now();
  engine.out.gain.setValueAtTime(MIX.volume, at); // also set the master volume every frame, so tuning (MIX.volume) is heard right away
  engine.whoosh.gain.gain.setTargetAtTime(volume, at, 0.05);
  engine.whoosh.filter.frequency.setTargetAtTime(frequency, at, 0.05);
}
