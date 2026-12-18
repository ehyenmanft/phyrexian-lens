/**
 * Phyrexian Metallic Phoneme Audio Synthesizer (Web Audio Engine)
 * Generates eerie, mechanical Phyrexian sounds matching WotC's phonological design:
 * - Sliced consonants (blade-on-sharpener metallic hiss)
 * - Clanked plosives (sharp metallic transient)
 * - Deep resonant formant vowels
 */

class PhyrexianAudioSynth {
  constructor() {
    this.ctx = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playMetallicClick(time, freq = 1400, dur = 0.045) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.28, time + dur);
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + dur);
  }

  playSlicedHiss(time, dur = 0.09) {
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.Q.setValueAtTime(4.5, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(time);
  }

  playVowel(time, ch, dur = 0.14) {
    const freqMap = {
      'i': 260, 'y': 240, 'e': 210, 'ø': 195,
      'ə': 170, 'a': 155, 'ɒ': 140, 'o': 130, 'u': 120, 'ẅ': 115
    };
    const base = freqMap[ch] || 160;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, time);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(base * 0.5, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(base * 4.5, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.12, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur);
    sub.stop(time + dur);
  }

  speak(phyrexianText) {
    if (!phyrexianText) return;
    this.ensureContext();
    const clean = phyrexianText.replace(/[\^.,!?]/g, '').trim();
    let t = this.ctx.currentTime + 0.03;

    for (const ch of clean) {
      if (ch === ' ') {
        t += 0.14;
      } else if ("aeiouyøəɒẅ".includes(ch)) {
        this.playVowel(t, ch, 0.13);
        t += 0.11;
      } else if ("φθðšžčǆsxfχʁɣɬɮ".includes(ch)) {
        this.playSlicedHiss(t, 0.085);
        t += 0.08;
      } else if ("'πķţťǩǧǥptkbdgqɢ".includes(ch)) {
        this.playMetallicClick(t, ch === "'" ? 620 : 1550, 0.045);
        t += 0.065;
      } else {
        this.playVowel(t, 'ə', 0.07);
        t += 0.065;
      }
    }
  }
}

window.PhyrexianAudioSynth = PhyrexianAudioSynth;
