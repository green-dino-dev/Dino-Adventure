// 音频系统：全部音效与背景音乐均由 Web Audio API 实时合成，不依赖任何外部音频文件。
// - 首次用户交互后才创建 AudioContext（符合浏览器自动播放策略）
// - sfx / music 两条独立音量总线，支持静音

const MELODY = [
  // 32 步循环，每步约 0.27s，C 大调五声音阶，轻柔的森林小调
  523.25, null, 659.25, null, 783.99, null, 659.25, null,
  587.33, null, 698.46, null, 880.0, null, 698.46, null,
  523.25, null, 659.25, 783.99, 880.0, null, 783.99, 659.25,
  587.33, null, 659.25, 587.33, 523.25, null, null, null,
];

const BASS = [
  130.81, null, null, null, 130.81, null, null, null,
  98.0, null, null, null, 110.0, null, null, null,
  130.81, null, null, null, 174.61, null, null, null,
  146.83, null, null, null, 130.81, null, null, null,
];

// 冰雪洞穴：更清冷、空灵的小调循环（仍为程序化合成）
const ICE_MELODY = [
  659.25, null, 783.99, null, 880.0, 987.77, null, 880.0,
  783.99, null, 659.25, null, 587.33, 659.25, null, null,
  659.25, null, 783.99, 987.77, 1046.5, null, 987.77, 880.0,
  783.99, null, 880.0, 783.99, 659.25, null, null, null,
];

const ICE_BASS = [
  110.0, null, null, null, 110.0, null, null, null,
  87.31, null, null, null, 98.0, null, null, null,
  110.0, null, null, null, 130.81, null, null, null,
  98.0, null, null, null, 110.0, null, null, null,
];

// 远古火山：低沉炽热的紧张循环（D 小调，带半音压迫感）
const VOLCANO_MELODY = [
  440.0, null, 523.25, null, 587.33, null, 523.25, 466.16,
  440.0, null, 392.0, null, 440.0, 466.16, null, null,
  523.25, null, 587.33, null, 698.46, null, 587.33, 523.25,
  466.16, null, 523.25, 466.16, 440.0, null, 415.3, null,
];

const VOLCANO_BASS = [
  73.42, null, null, 73.42, null, null, null, null,
  58.27, null, null, 58.27, null, null, null, null,
  73.42, null, null, 73.42, null, null, null, null,
  65.41, null, null, 65.41, 73.42, null, null, null,
];

// 苍穹之境：清亮空灵的大调五声音阶，带一点飞翔的轻盈与辽阔
const SKY_MELODY = [
  659.25, null, 783.99, 880.0, null, 987.77, null, 880.0,
  783.99, null, 659.25, null, 587.33, 659.25, null, 783.99,
  880.0, null, 987.77, null, 1174.66, null, 987.77, 880.0,
  783.99, null, 880.0, 783.99, 659.25, null, null, null,
];

const SKY_BASS = [
  164.81, null, null, null, 164.81, null, null, null,
  130.81, null, null, null, 146.83, null, null, null,
  196.0, null, null, null, 164.81, null, null, null,
  146.83, null, null, null, 164.81, null, null, null,
];

// 生命源境：庄重而温柔的回归主题（A 小调起，结尾回到主音 A 并带一点升华）
const GENESIS_MELODY = [
  440.0, null, 523.25, 587.33, 659.25, null, 783.99, 659.25,
  587.33, null, 523.25, null, 493.88, 523.25, 587.33, null,
  659.25, null, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25,
  587.33, 659.25, 523.25, 440.0, null, 440.0, null, null,
];

const GENESIS_BASS = [
  110.0, null, null, null, 110.0, null, null, null,
  87.31, null, null, null, 98.0, null, null, null,
  130.81, null, null, null, 98.0, null, null, null,
  110.0, null, null, null, 110.0, null, 164.81, null,
];

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.settings = { sfx: 0.7, music: 0.35, muted: false };
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this.musicMode = 'game';
    this._unlocked = false;
  }

  applySettings(settings, immediate = false) {
    this.settings = {
      sfx: Number.isFinite(settings?.sfx) ? Math.min(Math.max(settings.sfx, 0), 1) : 0.7,
      music: Number.isFinite(settings?.music) ? Math.min(Math.max(settings.music, 0), 1) : 0.35,
      muted: Boolean(settings?.muted),
    };
    this._applyGains(immediate);
  }

  _applyGains(immediate = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sfx = this.settings.muted ? 0 : this.settings.sfx;
    const music = this.settings.muted ? 0 : this.settings.music * 0.55;
    if (immediate) {
      this.sfxGain.gain.value = sfx;
      this.musicGain.gain.value = music;
    } else {
      this.sfxGain.gain.setTargetAtTime(sfx, now, 0.03);
      this.musicGain.gain.setTargetAtTime(music, now, 0.05);
    }
  }

  /** 必须在用户手势（点击/按键）后调用。 */
  unlock() {
    if (!this._unlocked) {
      this._unlocked = true;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.musicGain = this.ctx.createGain();
        this.musicGain.connect(this.master);

        // 预生成一段白噪声，用于打击、冲刺、火焰等音效
        const length = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const channel = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) channel[i] = Math.random() * 2 - 1;

        this._applyGains(true);
      } catch {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return Boolean(this.ctx);
  }

  // ------------------------------------------------------------------ 基础合成

  _tone({ freq = 440, to = null, type = 'square', dur = 0.12, vol = 0.15, delay = 0, attack = 0.006, bus = 'sfx' }) {
    if (!this.ctx) return;
    const destination = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!destination) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to && Number.isFinite(to)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.max(0.002, attack));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise({ dur = 0.15, vol = 0.15, delay = 0, filterType = 'bandpass', freq = 1200, to = null, q = 0.8 }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (to && Number.isFinite(to)) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t0, Math.random() * 0.2);
    src.stop(t0 + dur + 0.03);
  }

  // ------------------------------------------------------------------ 界面与角色音效

  click() {
    this._tone({ freq: 620, to: 880, type: 'square', dur: 0.07, vol: 0.07 });
  }

  /** 5.0 对话框：按说话者类型给一声音色柔和的提示音（伙伴清亮、守护者低沉、旁白空灵）。 */
  dialogBlip(kind = 'dino', boss = false) {
    if (kind === 'companion') this._tone({ freq: 720, to: 940, type: 'triangle', dur: 0.09, vol: 0.06 });
    else if (kind === 'boss') this._tone({ freq: 150, to: 108, type: 'sawtooth', dur: 0.16, vol: 0.06 });
    else if (kind === 'narrator') this._tone({ freq: 520, to: 660, type: 'sine', dur: 0.12, vol: 0.045 });
    else this._tone({ freq: 560, to: 700, type: 'square', dur: 0.07, vol: 0.05 });
  }

  jump() {
    this._tone({ freq: 310, to: 620, type: 'square', dur: 0.15, vol: 0.11 });
    this._tone({ freq: 620, to: 930, type: 'triangle', dur: 0.11, vol: 0.05, delay: 0.03 });
  }

  doubleJump() {
    this._tone({ freq: 460, to: 860, type: 'square', dur: 0.12, vol: 0.1 });
    this._tone({ freq: 740, to: 1240, type: 'triangle', dur: 0.14, vol: 0.07, delay: 0.05 });
  }

  land() {
    this._noise({ dur: 0.09, vol: 0.12, filterType: 'lowpass', freq: 380, to: 120 });
    this._tone({ freq: 130, to: 70, type: 'sine', dur: 0.09, vol: 0.12 });
  }

  dash() {
    this._noise({ dur: 0.2, vol: 0.16, filterType: 'bandpass', freq: 2200, to: 500, q: 1.2 });
    this._tone({ freq: 240, to: 560, type: 'sawtooth', dur: 0.12, vol: 0.05 });
  }

  attack() {
    this._noise({ dur: 0.15, vol: 0.16, filterType: 'bandpass', freq: 1100, to: 320, q: 1.1 });
    this._tone({ freq: 190, to: 95, type: 'square', dur: 0.1, vol: 0.07 });
  }

  fire() {
    this._noise({ dur: 0.28, vol: 0.16, filterType: 'lowpass', freq: 1900, to: 320, q: 2 });
    this._tone({ freq: 170, to: 68, type: 'sawtooth', dur: 0.22, vol: 0.07 });
  }

  hit() {
    this._tone({ freq: 250, to: 90, type: 'square', dur: 0.1, vol: 0.14 });
    this._noise({ dur: 0.08, vol: 0.12, filterType: 'highpass', freq: 1400 });
  }

  enemyDie() {
    this._tone({ freq: 430, to: 85, type: 'square', dur: 0.22, vol: 0.11 });
    this._noise({ dur: 0.2, vol: 0.13, filterType: 'bandpass', freq: 1400, to: 320, q: 0.8 });
  }

  hurt() {
    this._tone({ freq: 230, to: 72, type: 'sawtooth', dur: 0.28, vol: 0.15 });
    this._noise({ dur: 0.12, vol: 0.1, filterType: 'lowpass', freq: 900, to: 300 });
  }

  coin() {
    this._tone({ freq: 988, type: 'square', dur: 0.06, vol: 0.065 });
    this._tone({ freq: 1319, type: 'square', dur: 0.13, vol: 0.07, delay: 0.055 });
  }

  fruit() {
    [659.25, 783.99, 987.77, 1318.51].forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.2, vol: 0.11, delay: i * 0.07 });
      this._tone({ freq: freq / 2, type: 'square', dur: 0.1, vol: 0.035, delay: i * 0.07 });
    });
  }

  chest() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this._tone({ freq, type: 'square', dur: 0.16, vol: 0.075, delay: i * 0.08 });
    });
    this._noise({ dur: 0.35, vol: 0.06, filterType: 'highpass', freq: 4000 });
  }

  checkpoint() {
    [392, 523.25, 659.25].forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.4, vol: 0.1, delay: i * 0.11 });
    });
  }

  bossWake() {
    this._tone({ freq: 82, to: 46, type: 'sawtooth', dur: 0.7, vol: 0.15 });
    this._tone({ freq: 118, to: 62, type: 'square', dur: 0.55, vol: 0.06, delay: 0.08 });
    this._noise({ dur: 0.6, vol: 0.12, filterType: 'lowpass', freq: 420, to: 160 });
  }

  bossJump() {
    this._tone({ freq: 130, to: 70, type: 'square', dur: 0.16, vol: 0.08 });
    this._noise({ dur: 0.16, vol: 0.08, filterType: 'lowpass', freq: 500, to: 200 });
  }

  bossSlam() {
    this._tone({ freq: 95, to: 38, type: 'sine', dur: 0.38, vol: 0.24 });
    this._noise({ dur: 0.34, vol: 0.2, filterType: 'lowpass', freq: 520, to: 90 });
  }

  bossHit() {
    this._tone({ freq: 150, to: 62, type: 'square', dur: 0.12, vol: 0.14 });
    this._noise({ dur: 0.1, vol: 0.12, filterType: 'bandpass', freq: 720, to: 240 });
  }

  /** 冰霜哨兵蓄力/发射冰晶弹 */
  iceShard() {
    this._tone({ freq: 1240, to: 620, type: 'triangle', dur: 0.16, vol: 0.11 });
    this._tone({ freq: 1860, to: 930, type: 'sine', dur: 0.12, vol: 0.05, delay: 0.01 });
  }

  /** 冰块被吐息融化 */
  iceMelt() {
    this._tone({ freq: 520, to: 260, type: 'sine', dur: 0.22, vol: 0.12 });
    this._noise({ dur: 0.26, vol: 0.08, filterType: 'highpass', freq: 2600, to: 900 });
  }

  /** 熔岩巨龙苏醒 / 地脉喷发前的低吼 */
  dragonRoar() {
    this._tone({ freq: 96, to: 44, type: 'sawtooth', dur: 0.85, vol: 0.17, attack: 0.04 });
    this._tone({ freq: 142, to: 58, type: 'square', dur: 0.7, vol: 0.07, delay: 0.06 });
    this._noise({ dur: 0.8, vol: 0.14, filterType: 'lowpass', freq: 520, to: 150 });
  }

  /** 余烬火灵 / 熔岩弹幕的熔岩弹 */
  lavaShot() {
    this._tone({ freq: 300, to: 110, type: 'sawtooth', dur: 0.18, vol: 0.09 });
    this._noise({ dur: 0.2, vol: 0.1, filterType: 'lowpass', freq: 1100, to: 300, q: 1.4 });
  }

  /** 地脉喷口 / 熔岩喷发 */
  lavaErupt() {
    this._tone({ freq: 74, to: 34, type: 'sine', dur: 0.5, vol: 0.2 });
    this._noise({ dur: 0.55, vol: 0.16, filterType: 'lowpass', freq: 900, to: 180 });
    this._noise({ dur: 0.22, vol: 0.08, filterType: 'highpass', freq: 2400, to: 4200, delay: 0.04 });
  }

  /** 冲刺撞击 / 甩尾重击命中的厚重冲击 */
  crash() {
    this._tone({ freq: 180, to: 52, type: 'square', dur: 0.16, vol: 0.15 });
    this._noise({ dur: 0.16, vol: 0.15, filterType: 'lowpass', freq: 1400, to: 220 });
  }

  // ------------------------------------------------------------------ 苍穹之境音效

  /** 风灵 / 苍穹巨鹏：风刃破空 */
  windShot() {
    this._tone({ freq: 880, to: 1470, type: 'sine', dur: 0.14, vol: 0.08 });
    this._noise({ dur: 0.2, vol: 0.1, filterType: 'bandpass', freq: 2400, to: 900, q: 1.6 });
  }

  /** 雷云 / 巨鹏蓄力落雷 */
  thunder() {
    this._noise({ dur: 0.42, vol: 0.2, filterType: 'highpass', freq: 1800, to: 600, q: 0.7 });
    this._tone({ freq: 120, to: 42, type: 'sawtooth', dur: 0.36, vol: 0.13, delay: 0.02 });
    this._tone({ freq: 1900, to: 300, type: 'square', dur: 0.08, vol: 0.06 });
  }

  /** 雷云 / 风灵蓄力时的细微电流声 */
  staticCharge() {
    this._tone({ freq: 1500, to: 2200, type: 'sine', dur: 0.16, vol: 0.035 });
    this._noise({ dur: 0.16, vol: 0.035, filterType: 'highpass', freq: 3600 });
  }

  /** 旋风生成 / 飓风冲锋 */
  whirlwind() {
    this._noise({ dur: 0.6, vol: 0.13, filterType: 'bandpass', freq: 420, to: 1600, q: 2.2 });
    this._tone({ freq: 220, to: 440, type: 'triangle', dur: 0.4, vol: 0.06 });
  }

  /** 苍穹巨鹏苏醒的尖啸 */
  windRoar() {
    this._tone({ freq: 520, to: 240, type: 'sawtooth', dur: 0.7, vol: 0.11, attack: 0.04 });
    this._tone({ freq: 780, to: 360, type: 'triangle', dur: 0.6, vol: 0.07, delay: 0.05 });
    this._noise({ dur: 0.7, vol: 0.12, filterType: 'bandpass', freq: 1800, to: 600, q: 1.2 });
  }

  barrierBreak() {
    [392, 493.88, 587.33, 783.99, 987.77].forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.45, vol: 0.1, delay: i * 0.08 });
    });
    this._noise({ dur: 0.6, vol: 0.1, filterType: 'highpass', freq: 2400, to: 5200 });
  }

  // ------------------------------------------------------------------ 生命源境（终章）音效

  /** 残响之灵蓄力 / 发射残响弹：轻而空的回响 */
  echoShot() {
    this._tone({ freq: 880, to: 520, type: 'sine', dur: 0.2, vol: 0.07 });
    this._tone({ freq: 1320, to: 780, type: 'triangle', dur: 0.16, vol: 0.035, delay: 0.05 });
    this._noise({ dur: 0.22, vol: 0.04, filterType: 'bandpass', freq: 1800, to: 3200, q: 2 });
  }

  /** 枯寂苏醒：从深处传来的低沉长鸣 */
  eonWake() {
    this._tone({ freq: 110, to: 46, type: 'sawtooth', dur: 0.9, vol: 0.13, attack: 0.06 });
    this._tone({ freq: 164.81, to: 82.41, type: 'triangle', dur: 0.8, vol: 0.08, delay: 0.08 });
    this._noise({ dur: 0.9, vol: 0.1, filterType: 'lowpass', freq: 900, to: 200, q: 1.2 });
    this._tone({ freq: 1318.51, to: 987.77, type: 'sine', dur: 0.5, vol: 0.03, delay: 0.12 });
  }

  /** 归寂回响：归寂弹离弦 */
  eonBurst() {
    this._tone({ freq: 420, to: 150, type: 'sawtooth', dur: 0.16, vol: 0.07 });
    this._noise({ dur: 0.18, vol: 0.06, filterType: 'bandpass', freq: 1400, to: 600, q: 1.4 });
  }

  /** 侵蚀领域：地面隆隆声与上升的侵蚀气流 */
  eonField() {
    this._tone({ freq: 82, to: 44, type: 'sine', dur: 0.5, vol: 0.14 });
    this._noise({ dur: 0.55, vol: 0.1, filterType: 'bandpass', freq: 300, to: 900, q: 1.8 });
  }

  /** 归寂坠击落地：厚重的低频冲击 + 余响 */
  eonSlam() {
    this._tone({ freq: 96, to: 30, type: 'sine', dur: 0.42, vol: 0.22 });
    this._tone({ freq: 180, to: 44, type: 'square', dur: 0.18, vol: 0.09 });
    this._noise({ dur: 0.4, vol: 0.15, filterType: 'lowpass', freq: 700, to: 140 });
    this._tone({ freq: 392, to: 196, type: 'triangle', dur: 0.5, vol: 0.04, delay: 0.06 });
  }

  /** 归寂横扫：贴地破空的呼啸 */
  eonStrike() {
    this._noise({ dur: 0.36, vol: 0.13, filterType: 'bandpass', freq: 240, to: 1300, q: 1.8 });
    this._tone({ freq: 196, to: 98, type: 'sawtooth', dur: 0.3, vol: 0.07 });
  }

  /** 苔苔的治疗：温柔上扬的三音 */
  companionHeal() {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.32, vol: 0.075, delay: i * 0.07, attack: 0.02 });
    });
    this._tone({ freq: 1046.5, type: 'sine', dur: 0.4, vol: 0.03, delay: 0.2 });
  }

  /** 霜霜的庇护：冰晶轻鸣 */
  companionShield() {
    this._tone({ freq: 1174.66, to: 1567.98, type: 'sine', dur: 0.22, vol: 0.055 });
    this._tone({ freq: 1760, type: 'triangle', dur: 0.26, vol: 0.035, delay: 0.05 });
    this._noise({ dur: 0.24, vol: 0.045, filterType: 'highpass', freq: 3200, to: 5200 });
  }

  /** 焰焰的余烬援护：小火球出膛 */
  companionBolt() {
    this._tone({ freq: 560, to: 240, type: 'square', dur: 0.12, vol: 0.07 });
    this._noise({ dur: 0.14, vol: 0.07, filterType: 'bandpass', freq: 1800, to: 900, q: 1.3 });
  }

  /** 终章结局：温暖的六音升华（在结局画面出现时播放） */
  ending() {
    const notes = [440, 523.25, 659.25, 783.99, 880, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.9, vol: 0.07, delay: i * 0.16, attack: 0.03 });
      this._tone({ freq: freq / 2, type: 'sine', dur: 1.0, vol: 0.05, delay: i * 0.16, attack: 0.04 });
    });
    [659.25, 783.99, 987.77, 1318.51].forEach((freq) => {
      this._tone({ freq, type: 'sine', dur: 1.8, vol: 0.045, delay: 1.3, attack: 0.08 });
    });
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    const times = [0, 0.13, 0.26, 0.39, 0.58, 0.71, 0.9];
    notes.forEach((freq, i) => {
      this._tone({ freq, type: 'square', dur: 0.27, vol: 0.09, delay: times[i] });
      this._tone({ freq: freq / 2, type: 'triangle', dur: 0.3, vol: 0.1, delay: times[i] });
    });
    this._tone({ freq: 523.25, type: 'triangle', dur: 0.9, vol: 0.07, delay: 1.12 });
    this._tone({ freq: 659.25, type: 'triangle', dur: 0.9, vol: 0.06, delay: 1.12 });
    this._tone({ freq: 783.99, type: 'triangle', dur: 0.9, vol: 0.06, delay: 1.12 });
  }

  gameover() {
    [392, 329.63, 261.63, 196].forEach((freq, i) => {
      this._tone({ freq, type: 'triangle', dur: 0.42, vol: 0.12, delay: i * 0.22 });
      this._tone({ freq: freq / 2, type: 'square', dur: 0.3, vol: 0.035, delay: i * 0.22 });
    });
  }

  // ------------------------------------------------------------------ 背景音乐（程序化循环）

  startMusic(mode = 'game') {
    if (!this.ctx) return;
    this.musicMode = mode;
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicTimer = window.setInterval(() => this._musicTick(), 270);
    this._musicTick();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  pauseMusic() {
    this.stopMusic();
  }

  resumeMusic() {
    if (!this.musicPlaying) this.startMusic(this.musicMode);
  }

  _musicTick() {
    if (!this.ctx || !this.musicPlaying) return;
    if (this.ctx.state === 'suspended') return;
    const step = this.musicStep % MELODY.length;
    const mode = this.musicMode;
    const melody = mode === 'ice' ? ICE_MELODY[step] : mode === 'volcano' ? VOLCANO_MELODY[step] : mode === 'sky' ? SKY_MELODY[step] : mode === 'genesis' ? GENESIS_MELODY[step] : MELODY[step];
    const bass = mode === 'ice' ? ICE_BASS[step] : mode === 'volcano' ? VOLCANO_BASS[step] : mode === 'sky' ? SKY_BASS[step] : mode === 'genesis' ? GENESIS_BASS[step] : BASS[step];
    if (melody) {
      this._tone({ freq: melody, type: 'triangle', dur: 0.36, vol: 0.075, bus: 'music', attack: 0.02 });
      this._tone({ freq: melody * 2, type: 'sine', dur: 0.18, vol: 0.018, bus: 'music', delay: 0.02 });
    }
    if (bass) {
      this._tone({ freq: bass, type: 'triangle', dur: 0.7, vol: 0.085, bus: 'music', attack: 0.04 });
    }
    if (step % 8 === 4) {
      this._tone({ freq: 2093, type: 'sine', dur: 0.1, vol: 0.012, bus: 'music' });
    }
    this.musicStep = (this.musicStep + 1) % MELODY.length;
  }
}
