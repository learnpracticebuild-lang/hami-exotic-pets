/* ============================================
   音效合成 - 用 Web Audio API 现场生成，不依赖 mp3 文件
   保证离线/弱网都能响。每个效果都可以重复点击播放。
   ============================================ */

const AudioManager = (() => {
  let ctx = null;
  function ensureCtx() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // 简单音色：单振荡器 + ADSR 包络
  function tone({freq=440, type='sine', dur=0.3, vol=0.3, freqEnd=null, delay=0}) {
    const c = ensureCtx();
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // 噪声生成器（嘶嘶声/掌声）
  function noise({dur=0.4, vol=0.2, hp=200, lp=8000, delay=0}) {
    const c = ensureCtx();
    const t0 = c.currentTime + delay;
    const buffer = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const hpf = c.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = hp;
    const lpf = c.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = lp;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(hpf).connect(lpf).connect(gain).connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.1);
  }

  // 多音叠加 helper
  function chord(freqs, dur=0.3, vol=0.18, type='triangle', delay=0) {
    freqs.forEach(f => tone({freq:f, dur, vol, type, delay}));
  }
  function arp(freqs, step=0.08, dur=0.15, vol=0.22, type='triangle') {
    freqs.forEach((f, i) => tone({freq:f, dur, vol, type, delay: i*step}));
  }

  // ===== 各种音效 =====
  const Effects = {
    'hello': () => {     // 打招呼上扬叮咚
      tone({freq: 660, freqEnd: 990, dur: 0.18, vol: 0.25, type: 'triangle'});
      tone({freq: 990, dur: 0.25, vol: 0.2, type: 'triangle', delay: 0.18});
    },
    'hiss': () => {       // 嘶嘶（蛇）
      noise({dur: 0.7, vol: 0.18, hp: 4000, lp: 12000});
    },
    'mystery': () => {    // 神秘下行（4页加州王蛇）
      tone({freq: 440, freqEnd: 110, dur: 0.6, vol: 0.22, type: 'sawtooth'});
    },
    'plop': () => {       // 翻肚皮"扑通"
      tone({freq: 200, freqEnd: 60, dur: 0.25, vol: 0.4, type: 'sine'});
      noise({dur: 0.15, vol: 0.15, hp: 100, lp: 1500, delay: 0.05});
    },
    'chirp': () => {      // 啾啾（守宫）
      tone({freq: 1800, freqEnd: 2400, dur: 0.06, vol: 0.18, type: 'sine'});
      tone({freq: 2400, freqEnd: 1800, dur: 0.06, vol: 0.18, type: 'sine', delay: 0.07});
    },
    'click-tongue': () => {  // 嗒嗒（蓝舌）
      tone({freq: 1200, dur: 0.04, vol: 0.3, type: 'square'});
      tone({freq: 1500, dur: 0.04, vol: 0.3, type: 'square', delay: 0.10});
    },
    'ouch': () => {       // 啊! 被咬
      tone({freq: 800, freqEnd: 400, dur: 0.35, vol: 0.32, type: 'sawtooth'});
    },
    'laugh': () => {      // 笑声（4 个跳跃音）
      [0, 0.10, 0.21, 0.30].forEach((d, i) => {
        tone({freq: 700 + i * 60, dur: 0.10, vol: 0.22, type: 'triangle', delay: d});
      });
    },
    'ding': () => {       // 答对叮
      tone({freq: 1320, dur: 0.4, vol: 0.28, type: 'triangle'});
      tone({freq: 1980, dur: 0.4, vol: 0.18, type: 'sine', delay: 0.02});
    },
    'buzz': () => {       // 答错嗡
      tone({freq: 200, dur: 0.3, vol: 0.3, type: 'sawtooth'});
    },
    'applause': () => {   // 掌声（密集噪声）
      noise({dur: 1.6, vol: 0.25, hp: 1500, lp: 8000});
      // 几声"哇"叠加
      for (let i = 0; i < 3; i++) {
        tone({freq: 520 + Math.random() * 200, dur: 0.4, vol: 0.12, type: 'triangle', delay: i * 0.3});
      }
    },
    'page-turn': () => {  // 翻页声（短促风声）
      noise({dur: 0.25, vol: 0.18, hp: 800, lp: 4000});
    },
    'fanfare': () => {    // 庆祝号角
      [523, 659, 784, 1047].forEach((f, i) => {
        tone({freq: f, dur: 0.18, vol: 0.22, type: 'square', delay: i * 0.08});
      });
    },
    // ===== 每页独特入场音效 =====
    'enter-1': () => {  // 开场叮咚 + 双音上扬
      arp([523, 659, 784, 1047], 0.08, 0.18, 0.22, 'triangle');
      noise({dur: 0.4, vol: 0.08, hp: 3000, lp: 8000, delay: 0.4});
    },
    'enter-2': () => {  // Garry 出场号角
      arp([392, 523, 659, 784], 0.10, 0.25, 0.25, 'square');
      tone({freq: 1047, dur: 0.5, vol: 0.2, type: 'triangle', delay: 0.4});
    },
    'enter-3': () => {  // 玉米蛇蛇行进场（嘶嘶 + 滑音）
      noise({dur: 1.0, vol: 0.16, hp: 4000, lp: 11000});
      tone({freq: 800, freqEnd: 400, dur: 0.5, vol: 0.15, type: 'sine', delay: 0.2});
    },
    'enter-4': () => {  // 加州王蛇神秘登场
      tone({freq: 220, freqEnd: 110, dur: 0.7, vol: 0.22, type: 'sawtooth'});
      tone({freq: 330, dur: 0.4, vol: 0.15, type: 'triangle', delay: 0.5});
      noise({dur: 0.3, vol: 0.10, hp: 200, lp: 800, delay: 0.7});
    },
    'enter-5': () => {  // 鬃狮蜥跳进来
      tone({freq: 200, freqEnd: 600, dur: 0.18, vol: 0.30, type: 'square'});
      tone({freq: 600, freqEnd: 1200, dur: 0.18, vol: 0.20, type: 'triangle', delay: 0.18});
      noise({dur: 0.15, vol: 0.18, hp: 500, lp: 2500, delay: 0.36});
    },
    'enter-6': () => {  // 守宫爬进来（连续小啾啾）
      [1800, 2200, 1900, 2400].forEach((f, i) => {
        tone({freq: f, dur: 0.06, vol: 0.18, type: 'sine', delay: i * 0.10});
      });
    },
    'enter-7': () => {  // 蓝舌从天而降
      tone({freq: 1200, freqEnd: 200, dur: 0.5, vol: 0.25, type: 'sine'});
      tone({freq: 800, dur: 0.15, vol: 0.30, type: 'square', delay: 0.5});
      noise({dur: 0.2, vol: 0.15, hp: 100, lp: 500, delay: 0.50});
    },
    'enter-8': () => {  // 被咬 - 紧张铺垫
      tone({freq: 800, freqEnd: 200, dur: 0.4, vol: 0.32, type: 'sawtooth'});
      [400, 350, 300, 250].forEach((f, i) => {
        tone({freq: f, dur: 0.15, vol: 0.22, type: 'square', delay: 0.4 + i * 0.10});
      });
    },
    'enter-9': () => {  // 游戏开场 ding-dong-ding
      arp([784, 1047, 659, 1319], 0.12, 0.2, 0.25, 'triangle');
    },
    'enter-10': () => { // 结语号角 + 一团掌声
      arp([523, 659, 784, 1047, 1319], 0.10, 0.25, 0.28, 'square');
      noise({dur: 1.5, vol: 0.20, hp: 1500, lp: 8000, delay: 0.4});
    },
  };

  return {
    play(name) {
      try {
        const fn = Effects[name];
        if (fn) fn();
      } catch (e) {
        console.warn('audio play failed:', e.message);
      }
    },
    enable() { ensureCtx(); },
  };
})();

window.AudioManager = AudioManager;

// 第一次任意点击/按键时启用 AudioContext（浏览器自动播放策略）
['click', 'keydown', 'touchstart'].forEach(ev =>
  window.addEventListener(ev, () => AudioManager.enable(), { once: true })
);
