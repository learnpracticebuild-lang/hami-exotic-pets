/* ============================================
   主控制 - 翻页/键盘/全屏/家长提示/页面动画
   ============================================ */

const App = {
  current: 1,
  total: 10,
  slides: [],

  init() {
    this.slides = Array.from(document.querySelectorAll('.slide'));
    this.total = this.slides.length;

    document.querySelector('.nav-prev').addEventListener('click', () => this.prev());
    document.querySelector('.nav-next').addEventListener('click', () => this.next());
    document.querySelector('.nav-fullscreen').addEventListener('click', () => this.toggleFullscreen());

    window.addEventListener('keydown', (e) => this.handleKey(e));

    this.injectBackgroundStars();
    this._initialPage = true;
    this.go(1);
    this._initialPage = false;
    this.showHint();
    this.bindPageInteractions();
    this.bindTouchSwipe();
  },

  bindTouchSwipe() {
    const wrap = document.getElementById('slides-wrap');
    let startX = 0, startY = 0, startT = 0;
    wrap.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      startX = t.clientX; startY = t.clientY; startT = Date.now();
    }, { passive: true });
    wrap.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      const dt = Date.now() - startT;
      if (dt > 600) return;                                // 太慢不算滑动
      if (Math.abs(dx) < 60) return;                        // 距离太短不算
      if (Math.abs(dy) > Math.abs(dx)) return;              // 垂直为主则忽略
      if (dx < 0) this.next(); else this.prev();
    }, { passive: true });
  },

  injectBackgroundStars() {
    const stars = ['✨','⭐','💫','🌟','💖','🌸'];
    this.slides.forEach((slide, idx) => {
      const layer = document.createElement('div');
      layer.className = 'bg-stars';
      const count = 8;
      for (let i = 0; i < count; i++) {
        const s = document.createElement('span');
        s.textContent = stars[Math.floor(Math.random() * stars.length)];
        s.style.left = (Math.random() * 100) + '%';
        s.style.top = (Math.random() * 100) + '%';
        s.style.animationDelay = (Math.random() * 3) + 's';
        s.style.animationDuration = (2 + Math.random() * 3) + 's';
        s.style.fontSize = (2 + Math.random() * 3) + 'vmin';
        layer.appendChild(s);
      }
      slide.insertBefore(layer, slide.firstChild);
    });
  },

  go(n) {
    if (n < 1 || n > this.total) return;
    // 翻页音效（首次显示页面1除外）
    if (!this._initialPage && n !== this.current) {
      AudioManager.play('page-turn');
    }
    // 停止上一页的持续特效
    this.stopCelebration();
    const prevIdx = this.current;
    const goingForward = n > prevIdx || prevIdx === 0;
    this.slides.forEach((s, i) => {
      s.classList.remove('active', 'prev-slide');
      // 让上一页朝相反方向滑出
      if (i === prevIdx - 1 && prevIdx !== n) {
        if (goingForward) s.classList.add('prev-slide');
      }
    });
    const slide = this.slides[n - 1];
    // 刚进来时设置反向起始位置（让"返回上页"也滑得自然）
    if (!goingForward) {
      slide.style.transform = 'translateX(-8%) scale(0.97)';
      void slide.offsetWidth;
      slide.style.transform = '';
    }
    slide.classList.add('active');
    this.current = n;
    this.updateIndicator();
    this.resetPageAnimations(slide);
    this.onPageEnter(n);
  },

  onPageEnter(n) {
    // 暂停其他页视频，播放当前页视频
    document.querySelectorAll('video').forEach(v => { v.pause(); v.currentTime = 0; });
    const slide = this.slides[n - 1];
    const vid = slide && slide.querySelector('video');
    if (vid) {
      // 第2页 Garry 视频：尝试带声音播放（autoplay-with-sound 通常被浏览器拦截，
      // 失败时降级到静音并保持可点击重播）
      if (n === 2 && vid.id === 'garry-video') {
        setTimeout(() => {
          vid.muted = false;
          vid.play().catch(() => {
            // 浏览器拦截，降级静音播放，等待用户点击重播
            vid.muted = true;
            vid.play().catch(() => {});
          });
        }, 300);
      } else {
        // 其他页：保持静音循环
        setTimeout(() => vid.play().catch(() => {}), 300);
      }
    }
    // 每页独特入场音效（首次进入除外，避免被自动播放策略 block）
    if (!this._initialPage) {
      setTimeout(() => AudioManager.play(`enter-${n}`), 200);
    }
    // 启动该页 Garry 气泡台词（每页有 Garry 都会跑）
    if (slide) this.startGarryBubbles(slide);
    // Page 9: reset game every time
    if (n === 9) {
      document.querySelectorAll('#page-9 .game-option').forEach(o => {
        o.classList.remove('correct', 'wrong');
      });
    }
    // Page 10: auto-start continuous celebration
    if (n === 10) {
      this.startCelebration();
    }
  },

  next() { if (this.current < this.total) this.go(this.current + 1); },
  prev() { if (this.current > 1) this.go(this.current - 1); },

  updateIndicator() {
    document.querySelector('.page-indicator').textContent = `${this.current} / ${this.total}`;
    document.querySelector('.nav-prev').disabled = this.current === 1;
    document.querySelector('.nav-next').disabled = this.current === this.total;
  },

  handleKey(e) {
    switch (e.key) {
      case 'ArrowRight':
      case ' ':
        e.preventDefault(); this.next(); break;
      case 'ArrowLeft':
        e.preventDefault(); this.prev(); break;
      case 'f': case 'F':
        this.toggleFullscreen(); break;
      case 'p': case 'P':
        this.toggleParentTip(); break;
      case 'r': case 'R':
        this.resetPageAnimations(this.slides[this.current - 1], true); break;
      case 'Home':
        this.go(1); break;
      case 'End':
        this.go(this.total); break;
      default:
        // numbers 1-9, 0 for page 10
        if (/^[1-9]$/.test(e.key)) this.go(parseInt(e.key));
        else if (e.key === '0') this.go(10);
    }
  },

  toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  },

  toggleParentTip() {
    const tip = this.slides[this.current - 1].querySelector('.parent-tip');
    if (tip) tip.classList.toggle('show');
  },

  resetPageAnimations(slide, manualReplay = false) {
    // remove and re-add animation classes so they replay
    slide.querySelectorAll('.animate-pop, .animate-flip, .animate-shake').forEach(el => {
      const cls = Array.from(el.classList).filter(c => c.startsWith('animate-'));
      cls.forEach(c => el.classList.remove(c));
      void el.offsetWidth;
      cls.forEach(c => el.classList.add(c));
    });
    // Hide reveal bubbles when leaving page (so re-enter starts fresh)
    if (!manualReplay) {
      slide.querySelectorAll('.reveal-bubble.show').forEach(b => b.classList.remove('show'));
    }
  },

  showHint() {
    const hint = document.querySelector('.hint-overlay');
    if (!hint) return;
    setTimeout(() => hint.classList.add('fade'), 4500);
    setTimeout(() => hint.remove(), 5500);
  },

  bindPageInteractions() {
    // Page 5: 鬃狮蜥 翻肚皮
    document.querySelectorAll('[data-action="flip-belly"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.querySelector(btn.dataset.target);
        if (target) {
          target.classList.toggle('flipped');
          AudioManager.play('plop');
        }
      });
    });

    // Page 8: 被咬 - 点击照片爆星花 + 显示真相步骤
    document.querySelectorAll('[data-action="bite"]').forEach(el => {
      el.addEventListener('click', () => this.triggerBite(el));
    });
    document.querySelectorAll('[data-action="reveal-truth"]').forEach(btn => {
      btn.addEventListener('click', () => this.revealTruth());
    });

    // Page 9: 游戏选项
    document.querySelectorAll('.game-option').forEach(opt => {
      opt.addEventListener('click', (e) => this.handleGameAnswer(e.currentTarget));
    });

    // Page 10: 结语 - 飘落小蛇
    document.querySelectorAll('[data-action="celebrate"]').forEach(btn => {
      btn.addEventListener('click', () => this.celebrate());
    });

    // 喇叭按钮：重播当前页氛围音效
    document.querySelectorAll('.sound-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const map = {1:'hello', 2:'hiss', 3:'hiss', 4:'mystery', 5:'plop', 6:'chirp', 7:'click-tongue', 8:'laugh', 9:'ding', 10:'fanfare'};
        AudioManager.play(map[this.current] || 'ding');
      });
    });

    // 视频右下角按钮：第2页是"重播"（↻），其他页是"静音切换"（🔇/🔊）
    document.querySelectorAll('.video-toggle').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const v = btn.parentElement.querySelector('video');
        if (!v) return;
        if (v.id === 'garry-video') {
          // 重播：从头开始放，带声音
          v.muted = false;
          v.currentTime = 0;
          v.play().catch(() => {});
        } else {
          // 其他页静音切换
          v.muted = !v.muted;
          btn.textContent = v.muted ? '🔇' : '🔊';
          if (!v.muted) v.play().catch(() => {});
        }
      });
    });

    // 第2页 - 视频卡片整个区域点击都能重播
    const garryCard = document.getElementById('garry-video-card');
    if (garryCard) {
      garryCard.addEventListener('click', (e) => {
        // 不要双触发：toggle 按钮点击时已 stopPropagation
        const v = document.getElementById('garry-video');
        if (!v) return;
        v.muted = false;
        v.currentTime = 0;
        v.play().catch(() => {});
      });
    }

    // Garry 点击互动 - 任意 .garry-mascot 都能点
    document.querySelectorAll('.garry-mascot').forEach(g => {
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        this.garryReact(g);
      });
    });
  },

  // ===== Garry 互动：随机点击反应 + 周期性气泡台词 =====
  _garryReactClasses: ['react-spin', 'react-jump', 'react-wiggle', 'react-peek'],
  _garryReactSounds: ['hiss', 'laugh', 'chirp', 'ding', 'fanfare'],
  _garryBubbleTimer: null,

  garryReact(g) {
    // 清除旧反应类
    this._garryReactClasses.forEach(c => g.classList.remove(c));
    void g.offsetWidth;
    // 随机挑一个反应
    const cls = this._garryReactClasses[Math.floor(Math.random() * this._garryReactClasses.length)];
    g.classList.add(cls);
    // 配音随机
    AudioManager.play(this._garryReactSounds[Math.floor(Math.random() * this._garryReactSounds.length)]);
    // 80% 概率冒一句台词
    if (Math.random() < 0.8) {
      const lines = [
        '嘿嘿~', '看我酷吗', '嘶嘶~', '哈哈哈！', '摸我呀',
        '吓到你啦！', '我超帅！', '哇~', '看这里！', '😎',
        '好玩好玩', '你好呀', '嘻嘻'
      ];
      this._showGarryBubble(g, lines[Math.floor(Math.random() * lines.length)]);
    }
    setTimeout(() => this._garryReactClasses.forEach(c => g.classList.remove(c)), 1000);
  },

  _showGarryBubble(g, text) {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const bubble = document.createElement('div');
    bubble.className = 'garry-bubble';
    bubble.textContent = text;
    // 定位到 Garry 上方 + 偏右一点
    const rect = g.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const left = rect.left - wrapRect.left + rect.width * 0.3;
    const top = rect.top - wrapRect.top - 5;
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    bubble.style.transform = 'translateY(-100%)';
    wrap.appendChild(bubble);
    setTimeout(() => bubble.remove(), 2100);
  },

  // 进入新页时启动该页 Garry 周期性气泡
  startGarryBubbles(slide) {
    if (this._garryBubbleTimer) clearInterval(this._garryBubbleTimer);
    const garrys = slide.querySelectorAll('.garry-mascot');
    if (!garrys.length) return;
    // 每页不同的台词集（更切题）
    const linesByPage = {
      1: ['嗨~', '哈喽！', '嘶嘶~', '是我！'],
      2: ['看我帅不！', '嘿嘿', '我是 Garry', '酷吧？', '😎'],
      3: ['玉米蛇！', '它好乖', '嘶嘶~'],
      4: ['嘶~~ 神秘', '小心哦', '嘿嘿', '别怕'],
      5: ['翻肚啦！', '哈哈哈', '蜥蜴小弟'],
      6: ['软软的~', '小可爱'],
      7: ['蓝舌头！', '哇'],
      8: ['啊哦！', '吓我一跳！', '不怕不怕', '加油！'],
      9: ['猜猜看~', '嘿嘿', '答对啦？'],
      10: ['爱你们！', '谢谢~', '撒花！', '🎉', '哈蜜真棒！'],
    };
    const pageNum = parseInt(slide.id.replace('page-', ''), 10);
    const lines = linesByPage[pageNum] || ['嘿嘿', '嘶嘶'];
    const tick = () => {
      const g = garrys[Math.floor(Math.random() * garrys.length)];
      this._showGarryBubble(g, lines[Math.floor(Math.random() * lines.length)]);
    };
    // 进入 1.5 秒后冒第一个，之后每 4-7 秒冒一个
    setTimeout(tick, 1500);
    this._garryBubbleTimer = setInterval(tick, 4500 + Math.random() * 2500);
  },

  triggerBite(target) {
    const burst = document.createElement('div');
    burst.className = 'bite-burst';
    burst.textContent = '✦ 啊! ✦';
    const rect = target.getBoundingClientRect();
    const wrapRect = document.getElementById('slides-wrap').getBoundingClientRect();
    burst.style.left = (rect.left - wrapRect.left + rect.width / 2 - 60) + 'px';
    burst.style.top = (rect.top - wrapRect.top + rect.height / 2 - 60) + 'px';
    document.getElementById('slides-wrap').appendChild(burst);
    setTimeout(() => burst.remove(), 900);
    AudioManager.play('ouch');
    target.classList.remove('animate-shake');
    void target.offsetWidth;
    target.classList.add('animate-shake');
  },

  revealTruth() {
    const bubbles = document.querySelectorAll('#page-8 .reveal-bubble');
    bubbles.forEach((b, i) => {
      setTimeout(() => {
        b.classList.add('show');
        AudioManager.play(i === bubbles.length - 1 ? 'laugh' : 'ding');
      }, i * 800);
    });
  },

  handleGameAnswer(opt) {
    const correct = opt.dataset.correct === 'true';
    if (correct) {
      opt.classList.add('correct');
      AudioManager.play('ding');
      this.fireworks(opt);
    } else {
      opt.classList.add('wrong');
      AudioManager.play('buzz');
      setTimeout(() => opt.classList.remove('wrong'), 600);
    }
  },

  fireworks(near) {
    const wrap = document.getElementById('slides-wrap');
    const wrapRect = wrap.getBoundingClientRect();
    const rect = near ? near.getBoundingClientRect() : wrapRect;
    const cx = rect.left - wrapRect.left + rect.width / 2;
    const cy = rect.top - wrapRect.top + rect.height / 2;
    const emojis = ['🎉', '✨', '🎊', '⭐', '🌟'];
    for (let i = 0; i < 18; i++) {
      const e = document.createElement('div');
      e.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      e.style.cssText = `position:absolute;left:${cx}px;top:${cy}px;font-size:${4 + Math.random()*3}vmin;pointer-events:none;z-index:30;transition:all 1.2s ease-out`;
      wrap.appendChild(e);
      requestAnimationFrame(() => {
        const angle = (i / 18) * Math.PI * 2;
        const dist = 25 + Math.random() * 15;
        e.style.transform = `translate(${Math.cos(angle) * dist}vmin, ${Math.sin(angle) * dist}vmin) rotate(${Math.random()*720}deg)`;
        e.style.opacity = '0';
      });
      setTimeout(() => e.remove(), 1300);
    }
  },

  // ===== 持续撒花 - 多层炫彩特效 =====
  _celebTimer: null,
  _confettiTimer: null,
  _bubbleTimer: null,
  _sparkleTimer: null,
  _soundTimer: null,

  startCelebration() {
    if (this._celebTimer) return;
    AudioManager.play('fanfare');
    AudioManager.play('applause');

    // 初始大爆炸 - 中心扩散
    this._bigBurst();
    // 飘落 emoji 雨（密集但留呼吸）
    this._spawnBatch(50, true);
    this._celebTimer = setInterval(() => this._spawnBatch(15, false), 320);
    // 两侧射出 confetti 礼炮
    this._confettiTimer = setInterval(() => this._cannon(), 1500);
    setTimeout(() => this._cannon(), 100);
    // 弹出鼓励文字气泡
    const cheers = ['爱大家 💗', '谢谢！', '我爱你们 ❤️', '今天好开心', '一起玩呀～', '✨ 谢谢 ✨', '哈蜜爱大家', '好棒！', '太酷啦！', '🎉 撒花 🎉', '蛇蛇也爱你们'];
    this._bubbleTimer = setInterval(() => {
      this._popText(cheers[Math.floor(Math.random() * cheers.length)]);
    }, 700);
    // 闪烁星花（持续）
    this._sparkleTimer = setInterval(() => this._sparkle(), 300);
    // 持续掌声
    this._soundTimer = setInterval(() => {
      if (Math.random() < 0.5) AudioManager.play('applause');
      else AudioManager.play('ding');
    }, 1800);
  },

  stopCelebration() {
    [this._celebTimer, this._confettiTimer, this._bubbleTimer, this._sparkleTimer, this._soundTimer].forEach(t => t && clearInterval(t));
    this._celebTimer = this._confettiTimer = this._bubbleTimer = this._sparkleTimer = this._soundTimer = null;
    document.querySelectorAll('.falling-snake, .confetti-piece, .pop-text, .center-burst, .sparkle-piece').forEach(el => el.remove());
  },

  // 今天讲到的动物 + Garry 头像（用于撒花）
  _animalPhotos: [
    'photos/IMG_0673.jpg',  // 玉米蛇
    'photos/IMG_0712.jpg',  // 加州王蛇
    'photos/IMG_0698.jpg',  // 鬃狮蜥
    'photos/IMG_0719.jpg',  // 守宫
    'photos/IMG_0683.jpg',  // 蓝舌石龙子
    'images/garry.png',     // Garry 本尊
  ],

  _spawnBatch(count, big = false) {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const emojis = ['🐍','🦎','🐉','✨','🌟','🎉','🎊','💖','💗','💛','💙','🌸','🌺','🌼','🌻','💫','⭐','🎈','🌈','🦋','🍭','🍬','🎀','🎁','❤️'];
    for (let i = 0; i < count; i++) {
      const useAnimal = Math.random() < 0.30;  // 30% 是真实动物照片
      const s = document.createElement('div');
      s.className = 'falling-snake';
      if (useAnimal) {
        s.classList.add('falling-animal');
        const img = document.createElement('img');
        img.src = this._animalPhotos[Math.floor(Math.random() * this._animalPhotos.length)];
        img.alt = '';
        s.appendChild(img);
        const sz = (big ? 8 : 6) + Math.random() * 4;
        s.style.width = sz + 'vmin';
        s.style.height = sz + 'vmin';
      } else {
        s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        const sizeBase = big ? 5 : 3;
        s.style.fontSize = (sizeBase + Math.random() * 6) + 'vmin';
      }
      s.style.left = Math.random() * 100 + '%';
      s.style.animationDelay = (Math.random() * 0.5) + 's';
      const duration = 2.5 + Math.random() * 3;
      s.style.animationDuration = duration + 's';
      s.style.setProperty('--spin', (Math.random() * 1440 - 720) + 'deg');
      wrap.appendChild(s);
      setTimeout(() => s.remove(), (parseFloat(s.style.animationDelay) + duration + 0.3) * 1000);
    }
  },

  _bigBurst() {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const emojis = ['🎉','🎊','✨','🌟','💖','💫'];
    const center = document.createElement('div');
    center.className = 'center-burst';
    center.textContent = '🎉';
    center.style.cssText = 'position:absolute;left:50%;top:50%;font-size:30vmin;transform:translate(-50%,-50%) scale(0);z-index:25;pointer-events:none;animation:big-burst 1.4s ease-out forwards';
    wrap.appendChild(center);
    setTimeout(() => center.remove(), 1500);

    // 周围射出 50 个 emoji 向四周
    for (let i = 0; i < 50; i++) {
      const e = document.createElement('div');
      e.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      e.style.cssText = `position:absolute;left:50%;top:50%;font-size:${4 + Math.random() * 5}vmin;z-index:24;pointer-events:none;transform:translate(-50%,-50%);transition:all 1.5s cubic-bezier(.2,.8,.4,1)`;
      wrap.appendChild(e);
      requestAnimationFrame(() => {
        const angle = Math.random() * Math.PI * 2;
        const dist = 30 + Math.random() * 25;
        e.style.transform = `translate(calc(-50% + ${Math.cos(angle) * dist}vmin), calc(-50% + ${Math.sin(angle) * dist}vmin)) rotate(${Math.random() * 720}deg)`;
        e.style.opacity = '0';
      });
      setTimeout(() => e.remove(), 1700);
    }
  },

  _cannon() {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const emojis = ['🎊','🎉','✨','💖','🌸','⭐','💫','🎈'];
    const colors = ['#FF6B9D','#FFD93D','#4ECDC4','#FF8C42','#95E1D3','#FF5E5B'];
    [['left','-2%','15%'],['right','102%','15%'],['left','-2%','85%'],['right','102%','85%']].forEach(([side, x, y]) => {
      for (let i = 0; i < 18; i++) {
        const c = document.createElement('div');
        c.className = 'confetti-piece';
        const useEmoji = Math.random() < 0.5;
        if (useEmoji) {
          c.textContent = emojis[Math.floor(Math.random() * emojis.length)];
          c.style.fontSize = (2.5 + Math.random() * 3) + 'vmin';
        } else {
          c.style.background = colors[Math.floor(Math.random() * colors.length)];
          c.style.width = (1 + Math.random() * 1.5) + 'vmin';
          c.style.height = (0.4 + Math.random() * 0.6) + 'vmin';
          c.style.borderRadius = '0.2vmin';
        }
        c.style.cssText += `position:absolute;left:${x};top:${y};z-index:22;pointer-events:none;transform:translate(0,0);transition:transform 1.4s cubic-bezier(.15,.7,.4,1), opacity 1.4s ease-out`;
        wrap.appendChild(c);
        const dx = (side === 'left' ? 1 : -1) * (40 + Math.random() * 40);
        const dy = -30 + Math.random() * 60;
        const rot = Math.random() * 1440 - 720;
        requestAnimationFrame(() => {
          c.style.transform = `translate(${dx}vmin, ${dy}vmin) rotate(${rot}deg)`;
          c.style.opacity = '0';
        });
        setTimeout(() => c.remove(), 1500);
      }
    });
  },

  _popText(text) {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'pop-text';
    el.textContent = text;
    const left = 10 + Math.random() * 80;
    const top = 15 + Math.random() * 50;
    const colors = ['#FF6B9D', '#FFD93D', '#FF8C42', '#4ECDC4', '#FF5E5B'];
    el.style.cssText = `position:absolute;left:${left}%;top:${top}%;font-family:var(--font-display);font-size:${6 + Math.random() * 4}vmin;color:${colors[Math.floor(Math.random() * colors.length)]};text-shadow:3px 3px 0 white,4px 4px 0 rgba(0,0,0,0.3);z-index:23;pointer-events:none;animation:pop-text 1.4s cubic-bezier(.34,1.56,.64,1) forwards;font-weight:bold`;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  },

  _sparkle() {
    const wrap = document.getElementById('slides-wrap');
    if (!wrap) return;
    const stars = ['✨','⭐','💫','🌟','★'];
    for (let i = 0; i < 4; i++) {
      const s = document.createElement('div');
      s.className = 'sparkle-piece';
      s.textContent = stars[Math.floor(Math.random() * stars.length)];
      s.style.cssText = `position:absolute;left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${2 + Math.random() * 4}vmin;z-index:21;pointer-events:none;animation:sparkle-flash 0.8s ease-out forwards`;
      wrap.appendChild(s);
      setTimeout(() => s.remove(), 900);
    }
  },

  // 手动按钮 - 触发额外大爆炸
  celebrate() {
    this._bigBurst();
    this._cannon();
    this._spawnBatch(40, true);
    AudioManager.play('fanfare');
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
window.App = App;
