/* ══════════════════════════════════════════════════════════════════
   몰컴 헌터 — 게임 본체
   시간, 점수, 난이도, 대사(1번과 2번)는 settings.js에 있어요.

    3. 학생의 머릿속     언제 딴짓하고, 언제 눈치채고, 걸리면 뭐라고 하는지
    4. 모니터 화면 그림  파이썬, 게임 다섯 가지, 동영상
    5. 만화풍 3D 도구    도형 빚기, 색칠하기, 테두리
    6. 학생 열두 명      생김새, 표정, 몸짓
    7. 정보실            벽, 창문, 책상, 게시판, 햇빛
    8. 저장과 소리
    9. 무대 차리기
   10. 화면 글자와 말풍선
   11. 선생님(나)        움직이기, 둘러보기
   12. 게임 진행         적발, 점수, 시간, 카메라
   13. 키보드 · 마우스 · 터치
   ══════════════════════════════════════════════════════════════════ */
'use strict';

function startMolcomHunter() {
  /* ── 자주 쓰는 도구 ── */
  const $ = id => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[(Math.random() * list.length) | 0];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ══════════════════════════════════════════════════════════════════
   3. 학생의 머릿속 — 언제 딴짓하고, 언제 눈치채고, 걸리면 뭐라고 하는지
      성격: honest 모범생 / gamer 게임 / youtuber 유튜브 / blamer 남탓 / snitch 고발
   ══════════════════════════════════════════════════════════════════ */
  class Brain {
    constructor(x, z, world) {
      this.x = x;
      this.z = z;
      this.w = world;
      this.alertness = 1;
      this.slack = 1;
      this.reset();
    }

    reset() {
      const r = Math.random(),
        h = CFG.honestChance;
      this.role = r < h ? 'honest' : r < h + 0.28 ? 'gamer' : r < h + 0.48 ? 'youtuber' : r < h + 0.64 ? 'blamer' : 'snitch';
      this.activity = this.role === 'youtuber' ? 'youtube' : 'game';
      this.gameType = (Math.random() * 5) | 0;
      this.seed = (Math.random() * 100) | 0;
      this.tendency = rand(0.25, 0.85); // 딴짓 성향
      this.state = 'study'; // study | game | caught
      this.stateTimer = rand(1, 6);
      this.pose = 'study';
      this.playing = false;
      this.t = 0;
      this.lastGameEnd = -10;
      this.alertTimer = -1;
      this.checkTimer = 0;
      this.peekTimer = rand(3, 7);
      this.peekLeft = 0;
      this.flash = 0;
      this.revealTimer = 0;
      this.revealGuilty = false;
      this.wrongTimer = 0;
      this.bubble = null;
      this.jolt = 0;
      this.pointAt = null;
    }

    say(text, color, dur) {
      this.bubble = { text, color, left: dur, age: 0 };
    }

    restPose() {
      if (this.state === 'caught') return;
      this.pose = this.state === 'game' ? (this.activity === 'youtube' ? 'youtube' : 'game') : 'study';
    }

    setState(s, dur) {
      if (this.state === 'game' && s !== 'game') this.lastGameEnd = this.t;
      this.state = s;
      this.stateTimer = dur;
      this.restPose();
    }

    setPlaying(on) {
      this.playing = on;
      if (!on && this.state === 'game') this.setState('study', 999);
    }

    // 지금 잡으면 "적발"인가? (화면을 막 바꾼 직후 0.5초도 잡을 수 있어요)
    isCatchable() {
      if (this.state === 'caught') return false;
      return this.state === 'game' || this.t - this.lastGameEnd < 0.5 || (this.revealTimer > 0 && this.revealGuilty);
    }

    canBeTargeted() {
      return this.state !== 'caught' && this.wrongTimer <= 0;
    }

    nearestOther(onlyGuilty) {
      let best = null,
        bestD = 1e9;
      for (const o of this.w.students) {
        if (o === this || o.state === 'caught' || (onlyGuilty && !o.isCatchable())) continue;
        const d = (o.x - this.x) ** 2 + (o.z - this.z) ** 2;
        if (d < bestD) {
          best = o;
          bestD = d;
        }
      }
      return best;
    }

    // E 기술이나 친구의 고발로 딴짓이 들통남
    reveal(dur) {
      if (this.state === 'game' || this.alertTimer > 0) {
        this.revealTimer = dur;
        this.revealGuilty = true;
        this.jolt = 1;
        this.say(LINES.gasp, '#ffc933', 1);
      }
    }

    onCaught() {
      const was = this.activity;
      this.state = 'caught';
      this.stateTimer = 5;
      this.lastGameEnd = this.t;
      this.alertTimer = -1;
      this.revealTimer = 0;
      this.revealGuilty = false;
      this.jolt = 1;
      const settle = () =>
        this.w.after(2.2, () => {
          if (this.state === 'caught') this.pose = 'caught';
        });
      if (this.role === 'snitch') {
        // 자폭하면서 친구도 고발
        this.pose = 'snitch';
        const friend = this.nearestOther(true);
        this.pointAt = friend;
        if (friend) {
          this.say(LINES.snitch, '#ff8a4c', 2.5);
          friend.reveal(4);
          this.w.play('snitch');
          this.w.toast('자폭 고발! 빨갛게 빛나는 친구도 잡으세요', '#ff994d');
        } else this.say(LINES.snitchAlone, '#ff8a4c', 2.5);
        settle();
      } else if (this.role === 'blamer') {
        // 걸려도 남탓
        this.pose = 'blame';
        this.pointAt = this.nearestOther(false);
        const line = pick(LINES.blamed);
        this.say(line, '#ff8a4c', 2.5);
        this.w.play('blame');
        this.w.toast('남탓 학생 적발: "' + line + '"', '#ffb366');
        settle();
      } else {
        this.pose = 'caught';
        this.say(pick(was === 'youtube' ? LINES.caughtTube : LINES.caughtGame), '#ff6650', 2.2);
      }
    }

    onWrong() {
      this.wrongTimer = 2.5;
      this.jolt = 0.6;
      this.pose = 'wrong';
      this.w.after(2, () => {
        if (this.pose === 'wrong') this.restPose();
      });
      this.say(pick(LINES.wrong), '#5fb4ff', 2);
    }

    beAccused() {
      this.jolt = 0.5;
      this.say(LINES.accused, '#a9a6ff', 1.6);
    }

    // 선생님을 눈치챈 순간: 얼른 화면을 바꾸거나, 남탓을 시작한다
    onNoticed() {
      this.flash = 0.15;
      this.setState('study', rand(3, 6));
      if (this.role === 'blamer' && Math.random() < 0.8) {
        this.pose = 'blame';
        const victim = this.nearestOther(false);
        this.pointAt = victim;
        this.say(LINES.accuse, '#ff994d', 2.2);
        this.w.toast('남탓 학생: "' + LINES.accuse + '" 진짜인지 확인하세요', '#ffb366');
        if (victim) victim.beAccused();
        this.w.play('blame');
        this.w.after(2.3, () => {
          if (this.state === 'study') this.restPose();
        });
      }
    }

    think(dt) {
      if (!this.playing) return;
      this.stateTimer -= dt;
      if (this.wrongTimer > 0) this.wrongTimer -= dt;
      const T = this.w.teacher,
        dx = T.x - this.x,
        dz = T.z - this.z;
      const d = Math.hypot(dx, dz);
      const facing = d < 0.001 ? 0 : -dz / d; // 1이면 선생님이 정면, -1이면 등 뒤

      if (this.state === 'caught') {
        if (this.stateTimer <= 0) this.setState('study', rand(6, 10));
        return;
      }

      if (this.state === 'game') {
        if (this.peekLeft > 0) this.peekLeft -= dt;
        else {
          this.peekTimer -= dt;
          if (this.peekTimer <= 0) {
            this.peekLeft = 0.8;
            this.peekTimer = rand(2.5, 6);
          }
        }
        this.checkTimer -= dt;
        if (this.alertTimer < 0 && this.checkTimer <= 0) {
          this.checkTimer = 0.2;
          let p = 0;
          if (facing > 0.25 && d < 8)
            p = 0.45; // 앞쪽에서 다가옴
          else if (this.peekLeft > 0 && d < 5)
            p = 0.6; // 힐끔 돌아보는 중
          else if (T.speed > 3.5 && d < 5.5)
            p = 0.35; // 뛰는 발소리
          else if (d < 2.4) p = 0.12; // 바로 뒤의 인기척
          p = Math.min(0.95, p * (1.3 - this.tendency * 0.6) * this.alertness);
          if (p > 0 && Math.random() < p) this.alertTimer = rand(0.2, 0.6) / Math.max(0.2, this.alertness);
        }
        if (this.alertTimer > 0) {
          this.alertTimer -= dt;
          if (this.alertTimer <= 0) {
            this.alertTimer = -1;
            this.onNoticed();
            return;
          }
        }
        if (this.stateTimer <= 0) this.setState('study', (rand(2.5, 8) * (1.4 - this.tendency)) / Math.max(0.1, this.slack));
      } else if (this.stateTimer <= 0) {
        if (this.role === 'honest') this.stateTimer = rand(3, 8);
        else if (d < 3 && Math.random() < 0.7)
          this.stateTimer = rand(1, 2.5); // 선생님이 가까우면 참는다
        else {
          if (this.role === 'blamer' || this.role === 'snitch') this.activity = Math.random() < 0.5 ? 'youtube' : 'game';
          this.setState('game', rand(2, 5) * (0.5 + this.tendency));
        }
      }
    }

    tick(dt) {
      this.t += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.jolt > 0) this.jolt = Math.max(0, this.jolt - dt * 2.6);
      if (this.revealTimer > 0) {
        this.revealTimer -= dt;
        if (this.revealTimer <= 0) this.revealGuilty = false;
      }
      if (this.bubble) {
        this.bubble.age += dt;
        this.bubble.left -= dt;
        if (this.bubble.left <= 0) this.bubble = null;
      }
    }
  }

  /* ══════════════════════════════════════════════════════════════════
   4. 모니터 화면 그림 (가로 320 × 세로 200 기준)
   ══════════════════════════════════════════════════════════════════ */
  const FONT = "'Jua','Malgun Gothic','Apple SD Gothic Neo',sans-serif";
  const MONO = "Consolas,'D2Coding','Courier New','Malgun Gothic',monospace";

  const CODES = [
    [
      '# 구구단 2단',
      'for i in range(1, 10):',
      '    print(2, "x", i, "=", 2*i)',
      '',
      '# 별 찍기',
      'for i in range(1, 6):',
      '    print("*" * i)',
    ],
    ['count = 0', 'while count < 5:', '    print("안녕!", count)', '    count += 1', '', 'print("반복 끝!")'],
    ['total = 0', 'for n in range(1, 101):', '    total += n', '', 'print("합계:", total)', '# 정답은 5050'],
    [
      'while True:',
      '    ans = input("계속? ")',
      '    if ans == "n":',
      '        break',
      '    print("한 번 더!")',
      '',
      'print("종료")',
    ],
    [
      'names = ["민수", "지우"]',
      'for name in names:',
      '    print(name, "출석!")',
      '',
      'for i in range(3):',
      '    print(3 - i)',
      'print("발사!")',
    ],
  ];
  const TOKENS = /(#.*$)|("[^"]*")|\b(for|while|in|if|break|True|and|or|not|else)\b|\b(print|range|input)\b|(\b\d+\b)/g;

  function drawCode(g, t, seed) {
    const code = CODES[Math.abs(seed | 0) % CODES.length];
    g.fillStyle = '#0c1226';
    g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#18203c';
    g.fillRect(0, 0, 320, 20);
    g.fillRect(0, 20, 26, 180);
    g.fillStyle = '#2b3866';
    g.fillRect(6, 4, 104, 16);
    g.font = '11px ' + MONO;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#b9c8f2';
    g.fillText('반복문.py', 14, 12);
    g.fillStyle = '#4cd08a';
    g.beginPath();
    g.moveTo(298, 5);
    g.lineTo(308, 10.5);
    g.lineTo(298, 16);
    g.fill();
    // 한 글자씩 타자 치는 모습
    const total = code.join('').length,
      period = total / 7 + 6;
    let left = Math.min(total, Math.floor((((t + seed * 3.7) % period) + 5) * 7));
    g.font = '14px ' + MONO;
    const cw = g.measureText('0').width;
    let cx = 34,
      cy = 34;
    for (let i = 0; i < code.length; i++) {
      const y = 34 + i * 20;
      g.fillStyle = '#4a588a';
      g.textAlign = 'right';
      g.fillText(i + 1, 20, y);
      g.textAlign = 'left';
      const line = code[i].slice(0, Math.max(0, left));
      if (left > 0 || i === 0) {
        cx = 34 + g.measureText(line).width;
        cy = y;
      }
      left -= code[i].length;
      let x = 34,
        last = 0,
        m;
      const put = (s, c) => {
        if (!s) return;
        g.fillStyle = c;
        g.fillText(s, x, y);
        x += g.measureText(s).width;
      };
      TOKENS.lastIndex = 0;
      while ((m = TOKENS.exec(line))) {
        put(line.slice(last, m.index), '#e3eaff');
        put(m[0], m[1] ? '#7d8bb8' : m[2] ? '#99f299' : m[3] ? '#ff9ad0' : m[4] ? '#8cd0ff' : '#ffc777');
        last = m.index + m[0].length;
      }
      put(line.slice(last), '#e3eaff');
    }
    if (t % 1 < 0.55) {
      g.fillStyle = '#ffffff';
      g.fillRect(cx + 1, cy - 8, cw * 0.25, 16);
    }
  }

  /* 도트 그림 */
  const DOTS = {
    chick: {
      p: { Y: '#ffd93b', K: '#2a2030', O: '#ff8a2b', W: '#fff' },
      d: [
        '...YYYY...',
        '..YYYYYY..',
        '..YKYYKY..',
        '..YYOOYY..',
        '.YYYYYYYY.',
        'YYYYYYYYYY',
        '.YYWWWWYY.',
        '..YYYYYY..',
        '...O..O...',
        '..OO.OO...',
      ],
    },
    slime: {
      p: { G: '#ff5c8a', W: '#fff', K: '#3a1030' },
      d: ['...GGGG...', '.GGGGGGGG.', '.GWKGGWKG.', 'GGGGGGGGGG', 'GGGKKKKGGG', 'GGGGGGGGGG'],
    },
    ship: {
      p: { W: '#eaf6ff', C: '#4de8ff', B: '#1766c9', O: '#ff9d2e' },
      d: ['....W....', '...CWC...', '...CCC...', '..CCCCC..', 'W.CCBCC.W', 'WCCCCCCCW', 'WC.CCC.CW', '....O....'],
    },
    alien: {
      p: { M: '#7dff5c', K: '#14240e' },
      d: ['M.......M', '.M.....M.', '.MMMMMMM.', 'MMKMMMKMM', 'MMMMMMMMM', 'M.MMMMM.M', 'M.M...M.M', '...M.M...'],
    },
    ufo: {
      p: { P: '#ff6ad5', W: '#ffe6fb', K: '#3b0b34' },
      d: ['...WWW...', '..WWWWW..', '.PPPPPPP.', 'PPKPKPKPP', '.PPPPPPP.', '..P...P..'],
    },
  };
  function dots(g, name, x, y, s, flip) {
    const a = DOTS[name];
    for (let r = 0; r < a.d.length; r++)
      for (let c = 0; c < a.d[r].length; c++) {
        const col = a.p[a.d[r][c]];
        if (col) {
          g.fillStyle = col;
          g.fillRect(Math.round(x + (flip ? a.d[r].length - 1 - c : c) * s), Math.round(y + r * s), s + 0.4, s + 0.4);
        }
      }
  }
  function hudText(g, s, x, y, size, color, align) {
    g.font = size + 'px ' + FONT;
    g.textAlign = align || 'left';
    g.textBaseline = 'middle';
    g.lineWidth = size / 5;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(20,16,40,.85)';
    g.strokeText(s, x, y);
    g.fillStyle = color;
    g.fillText(s, x, y);
  }
  const bar = (g, x, y, w, h, k, c) => {
    g.fillStyle = 'rgba(20,16,40,.7)';
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = c;
    g.fillRect(x, y, w * k, h);
  };

  const GAMES = [
    // 점프 게임
    (g, t) => {
      g.fillStyle = '#58a9ff';
      g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        const x = 340 - ((t * 14 + i * 95) % 400);
        g.fillRect(x, 26 + (i % 2) * 22, 44, 12);
        g.fillRect(x + 9, 18 + (i % 2) * 22, 24, 10);
      }
      g.fillStyle = '#49c46a';
      for (let i = 0; i < 5; i++) {
        const x = 330 - ((t * 32 + i * 86) % 430);
        g.beginPath();
        g.moveTo(x - 46, 160);
        g.lineTo(x, 96 + (i % 2) * 16);
        g.lineTo(x + 46, 160);
        g.fill();
      }
      g.fillStyle = '#b8743c';
      g.fillRect(0, 160, 320, 40);
      g.fillStyle = '#4fd65c';
      g.fillRect(0, 154, 320, 10);
      g.fillStyle = '#95592a';
      for (let i = 0; i < 12; i++) g.fillRect(330 - ((t * 80 + i * 30) % 360), 172 + (i % 3) * 8, 12, 4);
      for (let i = 0; i < 3; i++) {
        const x = 330 - ((t * 80 + i * 118) % 360),
          w = 10 * Math.abs(Math.cos(t * 6 + i));
        g.fillStyle = '#ffe14a';
        g.fillRect(x - w / 2, 92, w + 2, 14);
      }
      for (let i = 0; i < 2; i++)
        dots(g, 'slime', 340 - ((t * 96 + i * 190) % 380), 133 - Math.abs(Math.sin(t * 7 + i)) * 4, 3.6);
      dots(g, 'chick', 66, 114 - Math.abs(Math.sin(t * 4.2)) * 52, 4.2);
      hudText(g, '점수 ' + ((Math.floor(t * 37) % 9000) + 1000), 10, 16, 18, '#fff');
      hudText(g, '♥♥♥', 312, 16, 18, '#ff4f6d', 'right');
    },
    // 자동차 경주
    (g, t) => {
      g.fillStyle = '#7fd0ff';
      g.fillRect(0, 0, 320, 76);
      g.fillStyle = '#ffd98a';
      g.fillRect(0, 60, 320, 16);
      const sway = Math.sin(t * 0.9) * 46;
      for (let y = 76; y < 200; y += 4) {
        const k = (y - 72) / 128,
          z = 1 / k,
          w = 14 + 150 * k,
          cx = 160 + sway * (1 - k) * (1 - k);
        const on = Math.floor(z * 5 + t * 9) % 2 === 0;
        g.fillStyle = on ? '#36b84a' : '#2fa142';
        g.fillRect(0, y, 320, 4);
        g.fillStyle = on ? '#ff4b4b' : '#ffffff';
        g.fillRect(cx - w - 6 * k - 2, y, (w + 6 * k + 2) * 2, 4);
        g.fillStyle = on ? '#5a5d6b' : '#626575';
        g.fillRect(cx - w, y, w * 2, 4);
        if (on) {
          g.fillStyle = '#ffffff';
          g.fillRect(cx - 3 * k, y, 6 * k, 4);
        }
      }
      const car = (x, y, s, c) => {
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(x - 19 * s, y + 9 * s, 38 * s, 5 * s);
        g.fillStyle = '#20202c';
        g.fillRect(x - 18 * s, y + 3 * s, 8 * s, 10 * s);
        g.fillRect(x + 10 * s, y + 3 * s, 8 * s, 10 * s);
        g.fillStyle = c;
        g.fillRect(x - 18 * s, y - 6 * s, 36 * s, 14 * s);
        g.fillRect(x - 12 * s, y - 15 * s, 24 * s, 10 * s);
        g.fillStyle = '#bfeaff';
        g.fillRect(x - 9 * s, y - 13 * s, 18 * s, 7 * s);
        g.fillStyle = '#ffe14a';
        g.fillRect(x - 16 * s, y - 3 * s, 6 * s, 4 * s);
        g.fillRect(x + 10 * s, y - 3 * s, 6 * s, 4 * s);
      };
      for (let i = 0; i < 2; i++) {
        const k = ((t * 0.32 + i * 0.5) % 1) ** 2;
        car(160 + sway * (1 - k) * (1 - k) + (i ? 62 : -66) * k, 80 + 122 * k, 0.12 + 1.5 * k, i ? '#3d7bff' : '#ffb41f');
      }
      car(160 + Math.sin(t * 1.9) * 34, 168, 1.7, '#ff2d3d');
      hudText(g, 182 + Math.round(Math.sin(t * 2) * 21) + ' km/h', 310, 184, 20, '#fff', 'right');
      hudText(g, '2위', 12, 20, 24, '#ffe14a');
    },
    // 우주선 게임
    (g, t) => {
      g.fillStyle = '#1b0b45';
      g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#3a1580';
      g.beginPath();
      g.arc(252, 60, 40, 0, 7);
      g.fill();
      g.fillStyle = '#5524a8';
      g.beginPath();
      g.arc(243, 52, 28, 0, 7);
      g.fill();
      for (let i = 0; i < 34; i++) {
        g.fillStyle = i % 3 ? '#8f7bff' : '#fff';
        g.fillRect((i * 97) % 320, (i * 53 + t * (30 + (i % 4) * 26)) % 200, 2, 2 + (i % 3));
      }
      const sx = 146 + Math.sin(t * 1.7) * 104;
      for (let i = 0; i < 5; i++) {
        const ph = (t * 1.5 + i / 5) % 1;
        g.fillStyle = '#fff36b';
        g.fillRect(146 + Math.sin((t - ph / 1.5) * 1.7) * 104 + 12, 150 - ph * 150, 4, 13);
      }
      for (let i = 0; i < 4; i++) {
        const ex = 22 + i * 74 + Math.sin(t * 1.3 + i) * 18,
          ey = 26 + Math.sin(t * 2 + i * 2) * 8;
        dots(g, i % 2 ? 'ufo' : 'alien', ex, ey, 4);
      }
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#ff5a4d';
        g.beginPath();
        g.arc(40 + i * 110 + Math.sin(t + i) * 26, (t * 78 + i * 70) % 210, 4.5, 0, 7);
        g.fill();
      }
      if (Math.sin(t * 4) > 0.4) {
        const r = 10 + Math.sin(t * 30) * 4,
          x = 22 + (Math.floor(t * 0.7) % 4) * 74 + 18;
        g.fillStyle = '#ff9d2e';
        g.beginPath();
        g.arc(x, 42, r + 6, 0, 7);
        g.fill();
        g.fillStyle = '#fff36b';
        g.beginPath();
        g.arc(x, 42, r, 0, 7);
        g.fill();
      }
      dots(g, 'ship', sx, 154, 3.8);
      hudText(g, '3단계 보스', 10, 14, 16, '#ff9ad0');
      bar(g, 210, 9, 98, 9, 0.35 + 0.3 * Math.abs(Math.sin(t * 0.4)), '#ff4b4b');
    },
    // 블록 쌓기
    (g, t) => {
      g.fillStyle = '#ff77ad';
      g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#ff8fbd';
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.arc(((i * 61 + t * 9) % 360) - 20, (i * 47) % 200, 15, 0, 7);
        g.fill();
      }
      const C = ['#ff4b4b', '#ffb41f', '#ffe14a', '#4fd65c', '#3dc6ff', '#7d6bff'],
        x0 = 96,
        s = 16;
      g.fillStyle = '#2a1746';
      g.fillRect(x0 - 5, 8, s * 8 + 10, 188);
      const cell = (x, y, c) => {
        g.fillStyle = c;
        g.fillRect(x0 + x * s, 12 + y * s, s - 1, s - 1);
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.fillRect(x0 + x * s, 12 + y * s, s - 1, 3);
      };
      for (let y = 7; y < 11; y++)
        for (let x = 0; x < 8; x++)
          if ((x * 7 + y * 5) % 9 && !(y === 7 && x > 4) && !(y < 10 && x === 3)) cell(x, y, C[(x * 3 + y * 5 + (x >> 1)) % 6]);
      const n = Math.floor(t / 2.2),
        k = (t % 2.2) / 2.2,
        S = [
          [
            [0, 0],
            [1, 0],
            [2, 0],
            [1, 1],
          ],
          [
            [0, 0],
            [0, 1],
            [0, 2],
            [0, 3],
          ],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [2, 1],
          ],
          [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ],
        ][n % 4];
      const px = n % 4 === 1 ? 3 : [1, 3, 5, 4][n % 4],
        py = Math.floor(k * (n % 4 === 1 ? 7.9 : 5.9));
      for (const [a, b] of S) cell(px + a, py + b, C[n % 6]);
      if (k > 0.94) {
        g.fillStyle = '#ffffff';
        g.fillRect(x0, 12 + 10 * s, s * 8, s);
      }
      hudText(g, '다음', 262, 30, 17, '#fff', 'center');
      g.fillStyle = '#2a1746';
      g.fillRect(238, 44, 48, 40);
      g.fillStyle = C[(n + 1) % 6];
      g.fillRect(246, 58, 32, 13);
      hudText(g, (n % 9) + 2 + '콤보', 48, 100 + Math.sin(t * 8) * 3, 25, '#ffe14a', 'center');
      hudText(g, '최고!', 262, 130, 22, '#fff', 'center');
    },
    // 격투 게임
    (g, t) => {
      g.fillStyle = '#ff9340';
      g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#ffb65c';
      g.beginPath();
      g.arc(160, 118, 72, 0, 7);
      g.fill();
      g.fillStyle = '#c2501e';
      for (let i = 0; i < 5; i++) {
        g.fillRect(i * 76 - 14, 74, 12, 80);
        g.fillRect(i * 76 - 30, 66, 44, 10);
      }
      g.fillStyle = '#7a3a1d';
      g.fillRect(0, 154, 320, 46);
      g.fillStyle = '#93491f';
      g.fillRect(0, 154, 320, 7);
      const man = (x, dir, c, c2, a, up) => {
        g.lineCap = 'round';
        g.strokeStyle = c;
        g.lineWidth = 11;
        const y = 150 - up;
        g.beginPath();
        g.moveTo(x, y - 34);
        g.lineTo(x - 9 * dir, y);
        g.stroke();
        g.beginPath();
        g.moveTo(x, y - 34);
        if (a > 0.3) g.lineTo(x + 40 * dir * a, y - 44 * a);
        else g.lineTo(x + 11 * dir, y);
        g.stroke();
        g.strokeStyle = c2;
        g.lineWidth = 17;
        g.beginPath();
        g.moveTo(x, y - 38);
        g.lineTo(x - 2 * dir, y - 62);
        g.stroke();
        g.strokeStyle = '#ffd2a8';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(x, y - 62);
        g.lineTo(x + (16 + 14 * Math.max(0, -a)) * dir, y - 54);
        g.stroke();
        g.fillStyle = '#ffd2a8';
        g.beginPath();
        g.arc(x, y - 80, 13, 0, 7);
        g.fill();
        g.fillStyle = c;
        g.fillRect(x - 14, y - 90, 28, 7);
      };
      const a = Math.sin(t * 5),
        b = Math.sin(t * 5 + 2.4);
      man(118 + a * 10, 1, '#2d5bff', '#dfe8ff', a, Math.max(0, Math.sin(t * 2.5)) * 14);
      man(204 - b * 10, -1, '#e3262e', '#ffe1c9', b, 0);
      if (a > 0.72) {
        g.fillStyle = '#fff';
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const r = i % 2 ? 9 : 26,
            q = (i * Math.PI) / 8 + t * 3;
          g.lineTo(170 + Math.cos(q) * r, 100 + Math.sin(q) * r);
        }
        g.fill();
        hudText(g, '퍽!', 170, 62, 27, '#ffe14a', 'center');
      }
      bar(g, 12, 12, 126, 12, 0.62 + 0.2 * Math.sin(t * 0.3), '#ffe14a');
      const w = 126 * (0.25 + 0.4 * Math.abs(Math.sin(t * 0.3)));
      bar(g, 182, 12, 126, 12, 1, '#5a1b1b');
      g.fillStyle = '#ffe14a';
      g.fillRect(308 - w, 12, w, 12);
      hudText(g, String(99 - (Math.floor(t * 2) % 90)), 160, 20, 24, '#fff', 'center');
    },
  ];

  // 동영상 사이트
  function drawTube(g, t, seed) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#ff1f2d';
    g.beginPath();
    g.moveTo(14, 5);
    g.arcTo(34, 5, 34, 21, 5);
    g.arcTo(34, 21, 8, 21, 5);
    g.arcTo(8, 21, 8, 5, 5);
    g.arcTo(8, 5, 34, 5, 5);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(17, 8.5);
    g.lineTo(26, 13);
    g.lineTo(17, 17.5);
    g.fill();
    g.font = '14px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#222';
    g.fillText('몰튜브', 40, 14);
    g.fillStyle = '#ececf1';
    g.fillRect(110, 6, 120, 15);
    // 춤추는 고양이 영상
    const s = t + seed,
      hue = Math.floor(s * 0.8) % 5,
      bg = ['#6a4cff', '#ff5d8f', '#12b5a5', '#7a4fd0', '#2f80ff'][hue];
    g.save();
    g.beginPath();
    g.rect(8, 27, 212, 122);
    g.clip();
    g.fillStyle = bg;
    g.fillRect(8, 27, 212, 122);
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + s * 0.6;
      g.beginPath();
      g.moveTo(114, 100);
      g.arc(114, 100, 170, a, a + 0.39);
      g.fill();
    }
    const hop = Math.abs(Math.sin(s * 5)) * 12,
      tilt = Math.sin(s * 5) * 0.16;
    g.translate(114, 112 - hop);
    g.rotate(tilt);
    g.fillStyle = '#ffb45c';
    g.beginPath();
    g.ellipse(0, 26, 25, 26, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(-33, -8);
    g.lineTo(-29, -48);
    g.lineTo(-7, -31);
    g.lineTo(7, -31);
    g.lineTo(29, -48);
    g.lineTo(33, -8);
    g.fill();
    g.beginPath();
    g.ellipse(0, -10, 35, 27, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff3e0';
    g.beginPath();
    g.ellipse(0, -1, 15, 11, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#3a2418';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    for (const k of [-1, 1]) {
      g.beginPath();
      g.arc(17 * k, -12, 6, Math.PI, 0);
      g.stroke();
      g.beginPath();
      g.moveTo(26 * k, 12 + hop);
      g.lineTo(44 * k, -4 - hop);
      g.stroke();
    }
    g.fillStyle = '#ff6f7d';
    g.beginPath();
    g.ellipse(0, 4, 5, 3.5 + hop * 0.35, 0, 0, 7);
    g.fill();
    g.restore();
    hudText(g, '♪', 40 + Math.sin(s * 3) * 7, 62, 26, '#fff', 'center');
    hudText(g, '♬', 188 - Math.sin(s * 3) * 7, 74, 26, '#fff', 'center');
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(8, 144, 212, 5);
    g.fillStyle = '#ff1f2d';
    const f = (s * 0.05) % 1;
    g.fillRect(8, 144, 212 * f, 5);
    g.beginPath();
    g.arc(8 + 212 * f, 146.5, 4.5, 0, 7);
    g.fill();
    g.font = '13px ' + FONT;
    g.textAlign = 'left';
    g.fillStyle = '#222';
    g.fillText('고양이 댄스 10시간 반복', 8, 161);
    g.font = '10px ' + FONT;
    g.fillStyle = '#777';
    g.fillText('조회수 987만회', 8, 177);
    g.fillStyle = '#ff1f2d';
    g.fillRect(170, 168, 50, 19);
    g.fillStyle = '#fff';
    g.font = '12px ' + FONT;
    g.textAlign = 'center';
    g.fillText('구독', 195, 178);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#3dc6ff', '#ffd23b', '#8ee06a', '#ff9ad0'][i];
      g.fillRect(230, 27 + i * 43, 44, 34);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.arc(252, 44 + i * 43, 7, 0, 7);
      g.fill();
      g.fillStyle = '#c9c9d2';
      g.fillRect(279, 30 + i * 43, 34, 6);
      g.fillRect(279, 41 + i * 43, 25, 6);
    }
  }

  // 걸렸을 때
  function drawBusted(g, t) {
    const on = Math.sin(t * 14) > 0;
    g.fillStyle = on ? '#ff2a22' : '#5c0b10';
    g.fillRect(0, 0, 320, 200);
    g.save();
    g.translate(160, 102);
    g.rotate(-0.09);
    g.strokeStyle = g.fillStyle = on ? '#ffffff' : '#ff8a80';
    g.lineWidth = 9;
    g.strokeRect(-104, -54, 208, 108);
    g.font = '92px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('적발', 0, 6);
    g.restore();
  }

  // kind: 'code' | 'game' | 'tube' | 'busted' | 'flash'
  function paintScreen(g, kind, t, seed, gameType) {
    if (kind === 'flash') {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 320, 200);
    } else if (kind === 'busted') drawBusted(g, t);
    else if (kind === 'tube') drawTube(g, t, seed);
    else if (kind === 'game') GAMES[gameType](g, t + seed);
    else drawCode(g, t, seed);
  }

  /* ══════════════════════════════════════════════════════════════════
   5. 만화풍 3D 도구 — 도형을 빚어 붙이고(Mold) 만화처럼 칠한다(셰이더)
      좌표: x 오른쪽(창가는 -7), y 위, z 뒤쪽(칠판은 -6.5) · 단위는 미터
   ══════════════════════════════════════════════════════════════════ */
  const { Vector3, Quaternion, Matrix4, Euler } = THREE;
  const PI = Math.PI;
  const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
  const colorMemo = {};
  const rgb = c => colorMemo[c] || (colorMemo[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const blend = (a, b, t) => {
    const p = rgb(a),
      q = rgb(b);
    return [0, 1, 2].map(i => mix(p[i], q[i], t));
  };
  const shapeMemo = {};
  const memo = (key, make) => shapeMemo[key] || (shapeMemo[key] = make());

  // 모서리가 둥근 상자
  const rbox = (w, h, d, r = 0.02) =>
    memo('b' + [w, h, d, r], () => {
      const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3),
        P = g.attributes.position,
        N = g.attributes.normal,
        H = [w / 2, h / 2, d / 2];
      r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
      for (let i = 0; i < P.count; i++) {
        const q = [P.getX(i), P.getY(i), P.getZ(i)].map((v, k) => Math.sign(v) * (Math.abs(v) > 0.5 ? H[k] : H[k] - r));
        const c = q.map((v, k) => clamp(v, r - H[k], H[k] - r));
        const n = V3(q[0] - c[0], q[1] - c[1], q[2] - c[2]).normalize();
        P.setXYZ(i, c[0] + n.x * r, c[1] + n.y * r, c[2] + n.z * r);
        N.setXYZ(i, n.x, n.y, n.z);
      }
      return g;
    });
  const ball = (seg = 16) => memo('s' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
  // 돌림판으로 빚은 모양: [반지름, 높이] 점들을 아래에서 위로
  const lathe = (pts, seg = 18, from = 0, len = PI * 2) =>
    memo(
      'l' + [pts.join('/'), seg, from, len],
      () =>
        new THREE.LatheGeometry(
          pts.map(p => new THREE.Vector2(p[0], p[1])),
          seg,
          from,
          len,
        ),
    );
  const cyl = (r1, r2, h, seg = 14, b = 0.008) =>
    lathe(
      [
        [0.0001, -h / 2],
        [Math.max(r1 - b, 0.0002), -h / 2],
        [r1, -h / 2 + b],
        [r2, h / 2 - b],
        [Math.max(r2 - b, 0.0002), h / 2],
        [0.0001, h / 2],
      ],
      seg,
    );
  const ringGeo = (R, r, seg = 24, s2 = 8) =>
    lathe(
      Array.from({ length: s2 + 1 }, (_, i) => [R - r * Math.cos((i / s2) * 2 * PI + PI), -r * Math.sin((i / s2) * 2 * PI + PI)]),
      seg,
    );

  // 굵기가 변하는 관(팔, 다리, 묶은 머리)
  function tube(pts, radii, seg = 10, steps = 10) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))),
      F = curve.computeFrenetFrames(steps);
    const rings = [],
      rad = t => {
        const x = t * (radii.length - 1),
          i = Math.min(radii.length - 2, x | 0);
        return mix(radii[i], radii[i + 1], x - i);
      };
    const cap = end =>
      [0, 1, 2].map(k => {
        const a = ((k / 3) * PI) / 2,
          i = end ? steps : 0,
          r = rad(end ? 1 : 0),
          s = end ? 1 : -1;
        return {
          c: curve.getPoint(end ? 1 : 0).addScaledVector(F.tangents[i], s * r * Math.cos(a)),
          r: r * Math.sin(a),
          nt: s * Math.cos(a),
          nr: Math.sin(a),
          i,
        };
      });
    rings.push(...cap(false));
    for (let i = 0; i <= steps; i++) rings.push({ c: curve.getPoint(i / steps), r: rad(i / steps), nt: 0, nr: 1, i });
    rings.push(...cap(true).reverse());
    const pos = [],
      nor = [],
      idx = [];
    rings.forEach((R, j) => {
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * 2 * PI,
          d = V3().addScaledVector(F.normals[R.i], Math.cos(a)).addScaledVector(F.binormals[R.i], Math.sin(a));
        const p = R.c.clone().addScaledVector(d, R.r),
          n = d.multiplyScalar(R.nr).addScaledVector(F.tangents[R.i], R.nt).normalize();
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        if (j) {
          const a0 = (j - 1) * seg + k,
            b0 = (j - 1) * seg + ((k + 1) % seg);
          idx.push(a0, b0, a0 + seg, b0, b0 + seg, a0 + seg);
        }
      }
    });
    return rawGeo(pos, nor, idx);
  }
  function rawGeo(pos, nor, idx, uv) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    if (nor) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    else g.computeVertexNormals();
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    return g;
  }

  /* 여러 도형을 색칠해 한 덩어리로 모으는 틀 */
  class Mold {
    constructor(skinned) {
      this.pos = [];
      this.nor = [];
      this.tint = [];
      this.uv = [];
      this.skin = [];
      this.idx = [];
      this.skinned = !!skinned;
      this.frame = new Matrix4();
      this.seat = 0;
      this.bone = 0;
      this.line = 1;
    }
    // color: '#rrggbb' 또는 (위치, 방향) => 색 / o: turn 회전, size 크기, line 테두리 굵기, bone, uv
    add(geo, color, at, o = {}) {
      const m = new Matrix4()
        .compose(
          V3(...(at || [0, 0, 0])),
          new Quaternion().setFromEuler(new Euler(...(o.turn || [0, 0, 0]))),
          V3(...(o.size || [1, 1, 1])),
        )
        .premultiply(this.frame);
      const nm = new THREE.Matrix3().getNormalMatrix(m),
        P = geo.attributes.position,
        N = geo.attributes.normal,
        T = o.keepUv && geo.attributes.uv;
      const base = this.pos.length / 3,
        v = V3(),
        n = V3(),
        line = Math.round((o.line === undefined ? this.line : o.line) * 255);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        n.fromBufferAttribute(N, i);
        let c = typeof color === 'function' ? color(v, n) : color;
        if (typeof c === 'string') c = rgb(c);
        this.tint.push(c[0], c[1], c[2], line);
        if (this.skinned) {
          const b = o.bone ? o.bone(v) : [this.bone, this.bone, 0];
          this.skin.push(this.seat, b[0], b[1], Math.round(b[2] * 255));
        }
        const uv = o.uv ? o.uv(v, n) : T ? [T.getX(i), T.getY(i)] : [-9, -9];
        this.uv.push(uv[0], uv[1]);
        v.applyMatrix4(m);
        n.applyMatrix3(nm).normalize();
        this.pos.push(v.x, v.y, v.z);
        this.nor.push(n.x * 127, n.y * 127, n.z * 127, 0);
      }
      const I = geo.index.array,
        flip = m.determinant() < 0;
      for (let i = 0; i < I.length; i += 3)
        this.idx.push(base + I[i], base + I[i + (flip ? 2 : 1)], base + I[i + (flip ? 1 : 2)]);
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry(),
        A = THREE.BufferAttribute;
      g.setAttribute('position', new A(new Float32Array(this.pos), 3));
      g.setAttribute('normal', new A(new Int8Array(this.nor), 4, true));
      g.setAttribute('tint', new A(new Uint8Array(this.tint), 4, true));
      g.setAttribute('uv', new A(new Float32Array(this.uv), 2));
      if (this.skinned) g.setAttribute('skin', new A(new Uint8Array(this.skin), 4, false));
      g.setIndex(new A(new Uint32Array(this.idx), 1));
      return g;
    }
  }

  /* ── 빛과 색칠 ── */
  const BONES = 10,
    SKIN_W = BONES * 3 + 2,
    SEATS = 12; // 학생 한 명 = 뼈 10개 + 상태 2칸
  const boneData = new Float32Array(SKIN_W * SEATS * 4);
  const boneTex = new THREE.DataTexture(boneData, SKIN_W, SEATS, THREE.RGBAFormat, THREE.FloatType);
  boneTex.needsUpdate = true;
  const U = {
    uSun: { value: V3(-0.82, 0.42, -0.34).normalize() }, // 창밖 햇빛
    uKey: { value: V3(-0.42, 0.85, 0.16).normalize() }, // 교실 조명
    uBones: { value: boneTex },
    uShadowM: { value: new Matrix4() },
    uTime: { value: 0 },
    uThick: { value: 1 },
  };
  const VERT = `
attribute vec4 tint;
uniform float uThick;
varying vec3 vC, vN, vW; varying vec2 vUv; varying vec4 vA, vB;
#ifdef SKIN
attribute vec4 skin;
uniform highp sampler2D uBones;
mat4 boneAt(float b, int y){ int x = int(b + .5) * 3; return transpose(mat4(texelFetch(uBones, ivec2(x, y), 0), texelFetch(uBones, ivec2(x + 1, y), 0), texelFetch(uBones, ivec2(x + 2, y), 0), vec4(0., 0., 0., 1.))); }
#endif
void main(){
  vC = tint.rgb; vUv = uv; vA = vec4(0.); vB = vec4(0.);
  #ifdef SKIN
    int seat = int(skin.x + .5);
    float k = skin.w / 255.;
    mat4 m = boneAt(skin.y, seat);
    if (k > 0.) m = m * (1. - k) + boneAt(skin.z, seat) * k;
    vA = texelFetch(uBones, ivec2(${BONES * 3}, seat), 0);
    vB = texelFetch(uBones, ivec2(${BONES * 3 + 1}, seat), 0);
  #else
    mat4 m = modelMatrix;
  #endif
  vec4 w = m * vec4(position, 1.);
  vN = normalize(mat3(m) * normal);
  #ifdef INK
    float d = max(.3, -(viewMatrix * w).z);
    w.xyz += vN * tint.a * uThick * (.0036 + .0036 * max(vA.x, vA.y)) * pow(d, .62);
  #endif
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #ifdef XRAY   // 50cm 넘게 가려진 부분만 비쳐 보이게
    vec4 near = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(cameraPosition - w.xyz) * .5, 1.);
    gl_Position.z = near.z / near.w * gl_Position.w;
  #endif
  #if defined(XRAY) || defined(HALO)
    if (vA.x < .02) gl_Position = vec4(2., 2., 2., 1.);
  #endif
}`;
  const FRAG = `
precision highp sampler2DShadow;
uniform vec3 uSun, uKey;
uniform sampler2D uMap, uAo;
uniform sampler2DShadow uShadow;
uniform mat4 uShadowM;
varying vec3 vC, vN, vW; varying vec2 vUv; varying vec4 vA, vB;
void main(){
  vec3 c = vC;
  #ifdef INK
    c = mix(c * vec3(.22, .19, .27), vec3(1., .16, .1), clamp(vA.x * 1.5, 0., 1.));
    c = mix(c, vec3(1., .84, .3), vA.y);
    gl_FragColor = vec4(c, 1.); return;
  #endif
  #ifdef XRAY
    float stripe = .5 + .5 * sin((vW.y + vW.x) * 90.);
    gl_FragColor = vec4(1., .15 + .12 * stripe, .1, vA.x * (.34 + .16 * stripe)); return;
  #endif
  #ifdef SKIN
    // 얼굴·옷 무늬 덧칠 (uv.x = 칸 번호 * 10 + 위치, 칸 0은 표정)
    float cell = floor((vUv.x + 5.) / 10.);
    vec2 q = vec2(vUv.x - cell * 10., vUv.y);
    cell = cell < .5 ? floor(vA.z + .5) : cell + 15.;
    vec2 at = clamp(q, .004, .996);
    vec4 t = texture2D(uMap, vec2((mod(cell, 6.) + at.x) / 6., 1. - (floor(cell / 6.) + 1. - at.y) / 5.));
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) c = c * (1. - t.a) + t.rgb;
  #endif
  #ifdef MAP
    vec4 t = texture2D(uMap, vUv);
    #ifdef CUT
      if (t.a < .5) discard;
      c *= t.rgb / t.a;
    #else
      c *= t.rgb;
    #endif
  #endif
  c *= c;
  vec3 n = normalize(vN);
  vec3 l = mix(vec3(.72, .665, .64), vec3(.79, .825, .90), n.y * .5 + .5);
  l += vec3(.40, .385, .34) * smoothstep(-.03, .07, dot(n, uKey));
  #ifndef NOSUN
    vec3 s = (uShadowM * vec4(vW + n * .035, 1.)).xyz; s.z -= .0012;
    float r = .00055, sun = texture(uShadow, s) * .36 + (texture(uShadow, s + vec3(r, r, 0.)) + texture(uShadow, s + vec3(-r, r, 0.)) + texture(uShadow, s + vec3(r, -r, 0.)) + texture(uShadow, s + vec3(-r, -r, 0.))) * .16;
    l += vec3(.86, .66, .34) * sun * smoothstep(0., .10, dot(n, uSun));
  #endif
  #ifdef AO
    l *= texture2D(uAo, vec2(vW.x / 14. + .5, .5 - vW.z / 13.)).r;
  #endif
  c *= l;
  #ifdef SKIN
    vec3 v = normalize(cameraPosition - vW);
    c += vB.rgb * (.55 * max(0., -n.z) + .10) * smoothstep(1.9, .9, vW.y);      // 모니터 불빛
    float rim = pow(1. - max(0., dot(n, v)), 3.);
    c += vec3(.30, .34, .42) * rim * .5;
    c = mix(c, vec3(1., .05, .03), vA.x * (.42 + .4 * rim));                   // 들통났을 때 빨갛게
  #endif
  gl_FragColor = vec4(sqrt(min(c, 1.)), 1.);
}`;
  // o: skin 학생용, map 그림, cut 투명한 곳 오려내기, ao 바닥 그늘, ink 테두리, xray 벽 너머, shadow 그림자
  function toon(o = {}) {
    const defines = {},
      uniforms = Object.assign(
        { uMap: { value: o.map || null }, uAo: { value: o.ao || null }, uShadow: { value: o.shadow || null } },
        U,
      );
    if (o.skin) defines.SKIN = 1;
    else if (o.map) defines.MAP = 1;
    if (o.cut) defines.CUT = 1;
    if (o.ao) defines.AO = 1;
    if (o.ink) defines.INK = 1;
    if (o.xray) defines.XRAY = 1;
    if (!o.shadow) defines.NOSUN = 1;
    const m = new THREE.ShaderMaterial({
      defines,
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: o.ink ? THREE.BackSide : o.side || THREE.FrontSide,
    });
    if (o.xray) Object.assign(m, { transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth });
    return m;
  }
  // 빛 계산 없이 그대로 보이는 것(전등, 하늘, 빛줄기). add: 더하기 합성
  function flat(o = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: o.map || null }, uFade: { value: 1 } },
      defines: o.map ? { MAP: 1 } : {},
      vertexShader:
        'attribute vec4 tint; varying vec4 vC; varying vec2 vUv; void main(){ vC = tint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'uniform sampler2D uMap; uniform float uFade; varying vec4 vC; varying vec2 vUv; void main(){ vec4 c = vC;\n#ifdef MAP\nc.rgb *= texture2D(uMap, vUv).rgb;\n#endif\nc.a *= uFade; gl_FragColor = c; }',
      side: THREE.DoubleSide,
      transparent: !!o.add,
      depthWrite: !o.add,
      blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
  }
  function canvasTex(w, h, draw, o = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    if (draw) draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = o.aniso || 4;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (o.premul) t.premultiplyAlpha = true;
    return t;
  }
  function mesh(geo, mat, scene, order = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  }

  /* ══════════════════════════════════════════════════════════════════
   6. 학생 열두 명 — 생김새, 표정, 몸짓
   ══════════════════════════════════════════════════════════════════ */
  const FACE = { focus: 0, grin: 1, laugh: 2, shock: 3, cry: 4, angry: 5, sly: 6, blink: 7 };
  const SKINS = ['#fbd3ae', '#f3bd93', '#ffe0c4'];
  // 자리 순서: 칠판 쪽 왼쪽부터. hair 머리 모양, hc 머리색, wear 윗옷, c 옷 색, c2 무늬 색, low 아래옷 색
  const LOOKS = [
    { hair: 'short', hc: '#3a2722', wear: 'blazer', c: '#33457f', low: '#59607a', skin: 0, glasses: '#2a2d3a' },
    { hair: 'pony', hc: '#5a3420', wear: 'blazer', c: '#33457f', low: '#7b3b52', skin: 2, girl: 1, bow: '#ff5d7a' },
    { hair: 'spiky', hc: '#2f2b3f', wear: 'gym', c: '#2f6fd0', c2: '#ffffff', low: '#2f6fd0', skin: 1 },
    { hair: 'bob', hc: '#3a2320', wear: 'cardigan', c: '#e3c9a0', low: '#4c5a86', skin: 0, girl: 1, bow: '#ffcc40' },
    { hair: 'long', hc: '#40303f', wear: 'cardigan', c: '#8fa6c9', low: '#7b3b52', skin: 2, girl: 1 },
    { hair: 'crew', hc: '#3a2c2c', wear: 'hoodie', c: '#f2a93b', c2: '#ffffff', low: '#4b5570', skin: 1, back: 9 },
    { hair: 'twin', hc: '#6b3d24', wear: 'gym', c: '#e0506b', c2: '#ffffff', low: '#e0506b', skin: 0, girl: 1, bow: '#5fd0c5' },
    { hair: 'bowl', hc: '#402a21', wear: 'blazer', c: '#33457f', low: '#59607a', skin: 2 },
    { hair: 'headset', hc: '#372a35', wear: 'hoodie', c: '#4a4d63', c2: '#ff4b4b', low: '#39405a', skin: 0, back: 11 },
    { hair: 'bun', hc: '#4d2d1e', wear: 'hoodie', c: '#b79be8', c2: '#ffffff', low: '#4c5a86', skin: 2, girl: 1, back: 12 },
    { hair: 'curly', hc: '#3d251b', wear: 'vest', c: '#b5473f', low: '#59607a', skin: 1 },
    { hair: 'hood', hc: '#2c2029', wear: 'hoodie', c: '#4fbf9f', c2: '#ffffff', low: '#4b5570', skin: 0, back: 9 },
  ];
  const SEAT_X = [-4.5, -1.5, 1.5, 4.5],
    SEAT_Z = [-2.2, 0.4, 3];
  const B = { chair: 0, torso: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, tail: 7, finger: 8, tail2: 9 };
  const HIP = 0.5,
    NECK = 0.385,
    ARM = 0.185,
    FORE = 0.205,
    SHOULDER = [0.132, 0.302];
  const HEAD = [0.174, 0.168, 0.164],
    HEAD_Y = 0.185;

  /* ── 표정 그림 (한 칸 320×320, 가운데가 원점) ── */
  function drawFace(g, kind, girl) {
    g.translate(0, -6);
    g.scale(1.15, 1.15);
    const ink = '#35201c',
      line = (w, pts, c = ink) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(pts[0], pts[1]);
        if (pts.length === 6) g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
        else for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
        g.stroke();
      };
    const oval = (x, y, rx, ry, c, rot = 0) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, rx, ry, rot, 0, 7);
      g.fill();
    };
    const mouth = (w, h, y, teeth) => {
      g.fillStyle = '#8e2430';
      g.beginPath();
      g.moveTo(-w, y);
      g.quadraticCurveTo(0, y - 6, w, y);
      g.quadraticCurveTo(w * 0.9, y + h, 0, y + h);
      g.quadraticCurveTo(-w * 0.9, y + h, -w, y);
      g.fill();
      g.save();
      g.clip();
      oval(0, y + h * 1.02, w * 0.62, h * 0.42, '#ff8d92');
      if (teeth) {
        g.fillStyle = '#fff';
        g.fillRect(-w, y - 8, w * 2, 8 + h * 0.24);
      }
      g.restore();
      line(5, [-w, y, 0, y - 6, w, y]);
    };
    const K = FACE,
      X = 62,
      Y = 14,
      C = 'rgba(255,112,98,.38)';
    oval(-94, 58, 22, 13, C);
    oval(94, 58, 22, 13, C);
    for (const s of [-1, 1]) {
      const x = s * X;
      if (kind === K.laugh) line(8.5, [x - 22, Y + 9, x, Y - 26, x + 22, Y + 9]);
      else if (kind === K.blink) line(7.5, [x - 21, Y + 4, x, Y + 17, x + 21, Y + 4]);
      else if (kind === K.cry) {
        line(8.5, [x - 22, Y - 4, x, Y + 20, x + 22, Y - 4]);
        g.fillStyle = 'rgba(120,205,255,.95)';
        g.beginPath();
        g.moveTo(x - 13, Y + 12);
        g.quadraticCurveTo(x - 24, Y + 66, x + s * 6 - 14, Y + 104);
        g.lineTo(x + s * 6 + 14, Y + 104);
        g.quadraticCurveTo(x + 24, Y + 66, x + 13, Y + 12);
        g.fill();
        line(4, [x - 3, Y + 28, x + s * 4 - 4, Y + 92], 'rgba(255,255,255,.9)');
      } else if (kind === K.shock) {
        oval(x, Y - 2, 32, 35, ink);
        oval(x, Y - 2, 27, 30, '#fff');
        oval(x, Y - 2, 8, 9, ink);
      } else {
        const sq = kind === K.sly ? 0.66 : 1;
        oval(x, Y, 20, 28 * sq, '#2a1817');
        oval(x, Y + 11 * sq, 13, 13 * sq, '#8a5533');
        oval(x - 6, Y - 11 * sq, 7.5, 8.5 * sq, '#fff');
        oval(x + 7, Y + 10 * sq, 3.6, 4, '#fff');
        if (kind === K.angry) {
          g.fillStyle = ink;
          g.save();
          g.globalCompositeOperation = 'destination-out';
          g.beginPath();
          g.moveTo(x - 30, Y - 40);
          g.lineTo(x + 30, Y - 40);
          g.lineTo(x + 30, Y - 17 - s * 9);
          g.lineTo(x - 30, Y - 17 + s * 9);
          g.fill();
          g.restore();
          line(7, [x - 24, Y - 17 + s * 8, x + 24, Y - 17 - s * 8]);
        } else line(girl ? 8 : 6, [x - 21, Y - 15 * sq, x, Y - 37 * sq, x + 21, Y - 15 * sq]);
        if (kind === K.sly) line(7, [x - 23, Y - 14, x + 23, Y - 14]);
        if (kind === K.grin) {
          oval(x - 7, Y - 11, 9.5, 10.5, '#fff');
        }
      }
      if (girl && kind !== K.shock) {
        line(5.5, [x + s * 18, Y - 14, x + s * 31, Y - 23]);
        line(4.5, [x + s * 21, Y - 6, x + s * 33, Y - 9]);
      }
      const lift = kind === K.shock ? 24 : kind === K.angry ? -12 : kind === K.grin || kind === K.laugh ? 7 : 0,
        tilt = kind === K.angry ? 14 : kind === K.cry ? -12 : kind === K.sly ? -4 : -2;
      line(girl ? 6 : 9, [x - s * 21, Y - 44 - lift + tilt, x, Y - 51 - lift, x + s * 22, Y - 44 - lift - tilt * 0.4], '#4b3028');
    }
    if (kind === K.focus) line(6, [-13, 82, 0, 86, 13, 82]);
    else if (kind === K.blink) line(6, [-12, 82, 0, 88, 12, 82]);
    else if (kind === K.grin) mouth(36, 40, 72, 1);
    else if (kind === K.laugh) mouth(33, 44, 70, 0);
    else if (kind === K.shock) {
      oval(0, 94, 19, 25, ink);
      oval(0, 97, 14, 19, '#8e2430');
      oval(0, 107, 9, 8, '#ff8d92');
    } else if (kind === K.cry) {
      g.fillStyle = '#8e2430';
      g.beginPath();
      g.moveTo(-34, 104);
      g.quadraticCurveTo(-26, 72, 0, 76);
      g.quadraticCurveTo(26, 72, 34, 104);
      g.quadraticCurveTo(17, 94, 0, 103);
      g.quadraticCurveTo(-17, 94, -34, 104);
      g.fill();
      line(6, [-34, 104, -28, 80, 0, 76, 28, 80, 34, 104]);
    } else if (kind === K.angry) {
      g.fillStyle = '#8e2430';
      g.beginPath();
      g.moveTo(-22, 70);
      g.lineTo(22, 70);
      g.lineTo(34, 108);
      g.lineTo(-34, 108);
      g.closePath();
      g.fill();
      line(6, [-22, 70, 22, 70, 34, 108, -34, 108, -22, 70]);
      g.fillStyle = '#fff';
      g.fillRect(-21, 73, 42, 9);
      line(7, [96, -62, 108, -50, 122, -58], '#ff3b30');
      line(7, [100, -86, 110, -74, 124, -80], '#ff3b30');
    } else if (kind === K.sly) line(6.5, [-20, 80, 4, 96, 26, 74]);
    if (kind === K.sly || kind === K.shock) {
      g.fillStyle = 'rgba(120,205,255,.95)';
      g.beginPath();
      g.moveTo(-118, -46);
      g.quadraticCurveTo(-134, -14, -118, -8);
      g.quadraticCurveTo(-102, -14, -118, -46);
      g.fill();
    }
  }

  /* ── 옷 무늬 (한 칸 = 폭 34cm × 높이 42cm, 색은 옷 색 위에 겹쳐짐) ── */
  const CLOTH = {
    tie(g, c) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(108, 0);
      g.lineTo(212, 0);
      g.lineTo(160, 165);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(146, 44);
      g.lineTo(174, 44);
      g.lineTo(168, 66);
      g.lineTo(178, 138);
      g.lineTo(160, 158);
      g.lineTo(142, 138);
      g.lineTo(152, 66);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 6;
      for (const y of [84, 110, 136]) {
        g.beginPath();
        g.moveTo(149, y + 9);
        g.lineTo(173, y - 8);
        g.stroke();
      }
    },
    vneck(g, c, w) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(104, -6);
      g.lineTo(160, 170);
      g.lineTo(216, -6);
      g.stroke();
    },
    tag(g, x, y) {
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 48, 17);
      g.fillStyle = '#2a3560';
      g.font = '13px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('비트부', x + 24, y + 9);
    },
    text(g, s, y, size, c) {
      g.font = size + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = c;
      g.fillText(s, 160, y);
    },
    seam(g, c, pts, w = 4) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.stroke();
    },
  };
  const DARK = 'rgba(10,14,40,.38)',
    LIGHT = 'rgba(255,255,255,.85)';
  const CLOTHES = [
    /* 1 마이 앞 */ g => {
      CLOTH.tie(g, '#c0394b');
      g.fillStyle = 'rgba(255,255,255,.10)';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(160 + s * 54, -4);
        g.lineTo(160 + s * 92, 40);
        g.lineTo(160 + s * 66, 66);
        g.lineTo(160 + s * 78, 78);
        g.lineTo(160, 176);
        g.fill();
      }
      CLOTH.vneck(g, DARK, 5);
      CLOTH.seam(g, DARK, [160, 172, 160, 320]);
      for (const y of [198, 244]) {
        g.fillStyle = '#ffd166';
        g.beginPath();
        g.arc(148, y, 8, 0, 7);
        g.fill();
      }
      CLOTH.tag(g, 212, 106);
      CLOTH.seam(g, DARK, [62, 226, 118, 226]);
      CLOTH.seam(g, DARK, [202, 226, 258, 226]);
    },
    /* 2 마이 뒤 */ g => {
      CLOTH.seam(g, DARK, [160, 24, 160, 320]);
      CLOTH.seam(g, DARK, [98, 30, 88, 160, 104, 320], 3);
      CLOTH.seam(g, DARK, [222, 30, 232, 160, 216, 320], 3);
      g.fillStyle = 'rgba(255,255,255,.14)';
      g.beginPath();
      g.ellipse(160, 14, 58, 24, 0, 0, 7);
      g.fill();
    },
    /* 3 가디건 앞 */ g => {
      CLOTH.tie(g, '#3a5ba8');
      CLOTH.vneck(g, 'rgba(255,255,255,.55)', 13);
      CLOTH.vneck(g, DARK, 3);
      CLOTH.seam(g, DARK, [160, 172, 160, 320]);
      for (const y of [192, 226, 260, 294]) {
        g.fillStyle = '#6b4a2a';
        g.beginPath();
        g.arc(160, y, 7, 0, 7);
        g.fill();
      }
      g.strokeStyle = DARK;
      g.lineWidth = 4;
      g.strokeRect(56, 214, 60, 52);
      g.strokeRect(204, 214, 60, 52);
      CLOTH.tag(g, 214, 112);
    },
    /* 4 가디건 뒤 */ g => {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(160, 4, 60, 24, 0, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(10,14,40,.13)';
      g.lineWidth = 4;
      for (let x = 20; x < 320; x += 20) {
        g.beginPath();
        g.moveTo(x, 34);
        g.lineTo(x, 268);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(0, 280, 320, 12);
    },
    /* 5 체육복 앞 */ g => {
      CLOTH.seam(g, LIGHT, [160, 0, 160, 320], 8);
      CLOTH.seam(g, DARK, [160, 0, 160, 320], 3);
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.fillRect(0, 112, 320, 16);
      g.fillRect(0, 134, 320, 6);
      CLOTH.tag(g, 212, 84);
    },
    /* 6 체육복 뒤 */ g => {
      CLOTH.text(g, '비트중', 92, 60, '#ffffff');
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.fillRect(0, 134, 320, 14);
      g.fillRect(0, 154, 320, 6);
    },
    /* 7 후드 앞 */ g => {
      CLOTH.seam(g, LIGHT, [136, 10, 130, 96], 7);
      CLOTH.seam(g, LIGHT, [184, 10, 190, 88], 7);
      CLOTH.seam(g, DARK, [92, 296, 110, 214, 210, 214, 228, 296]);
      CLOTH.text(g, 'BIT', 150, 50, LIGHT);
    },
    /* 8 조끼 앞 */ g => {
      CLOTH.tie(g, '#2f4a8c');
      CLOTH.vneck(g, 'rgba(255,255,255,.8)', 11);
      g.fillStyle = 'rgba(255,255,255,.22)';
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 6; c++) {
          const x = 40 + c * 48,
            y = 190 + r * 36;
          g.beginPath();
          g.moveTo(x, y - 17);
          g.lineTo(x + 20, y);
          g.lineTo(x, y + 17);
          g.lineTo(x - 20, y);
          g.fill();
        }
      CLOTH.tag(g, 212, 112);
    },
    /* 9 후드 뒤: 하트 */ g => {
      g.fillStyle = LIGHT;
      ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((r, y) =>
        [...r].forEach((k, x) => k === '#' && g.fillRect(109 + x * 15, 58 + y * 15, 14, 14)),
      );
    },
    /* 10 조끼 뒤 */ g => {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(160, 2, 62, 28, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)';
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 6; c++) {
          const x = 40 + c * 48,
            y = 72 + r * 36;
          g.beginPath();
          g.moveTo(x, y - 17);
          g.lineTo(x + 20, y);
          g.lineTo(x, y + 17);
          g.lineTo(x - 20, y);
          g.fill();
        }
    },
    /* 11 후드 뒤: 404 */ g => {
      CLOTH.text(g, '404', 100, 88, '#ff5a4d');
      CLOTH.text(g, '숙제 없음', 160, 32, LIGHT);
    },
    /* 12 후드 뒤: 별 */ g => {
      g.fillStyle = LIGHT;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 23 : 52,
          a = (i * PI) / 5 - PI / 2;
        g.lineTo(160 + Math.cos(a) * r, 104 + Math.sin(a) * r);
      }
      g.fill();
    },
    /* 13 체크 치마 */ g => {
      for (let i = 0; i < 9; i++) {
        g.fillStyle = 'rgba(255,255,255,.22)';
        g.fillRect(i * 38, 0, 7, 320);
        g.fillRect(0, i * 38, 320, 7);
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.fillRect(i * 38 + 14, 0, 11, 320);
        g.fillRect(0, i * 38 + 14, 320, 11);
      }
    },
  ];
  const WEAR = { blazer: [1, 2], cardigan: [3, 4], gym: [5, 6], hoodie: [7, 9], vest: [8, 10] };
  function peopleAtlas() {
    return canvasTex(
      1920,
      1600,
      g => {
        for (let i = 0; i < 16; i++) {
          g.save();
          g.beginPath();
          g.rect((i % 6) * 320, ((i / 6) | 0) * 320, 320, 320);
          g.clip();
          g.translate((i % 6) * 320 + 160, ((i / 6) | 0) * 320 + 160);
          drawFace(g, i % 8, i > 7);
          g.restore();
        }
        CLOTHES.forEach((f, k) => {
          const i = 16 + k;
          g.save();
          g.translate((i % 6) * 320, ((i / 6) | 0) * 320);
          g.beginPath();
          g.rect(2, 2, 316, 316);
          g.clip();
          f(g);
          g.restore();
        });
      },
      { premul: true },
    );
  }

  /* ── 머리카락: 정수리에서 내려오는 덮개 ──
   edge: 앞·앞옆·옆·뒤옆·뒤에서 머리카락이 끝나는 각도, drop: 그 아래로 늘어지는 길이 */
  function hairShell(o) {
    const C = 54,
      R = 15,
      KEY = [0, 38, 78, 118, 180],
      pos = [],
      idx = [],
      n = o.n || 13,
      r = 0.172;
    const curve = (a, d) => {
      if (!a) return 0;
      let i = 0;
      while (i < 3 && d > KEY[i + 1]) i++;
      return mix(a[i], a[i + 1], smooth((d - KEY[i]) / (KEY[i + 1] - KEY[i])));
    };
    for (let i = 0; i < C; i++) {
      const f = (i / C) * 2 * PI,
        d = (Math.abs(f > PI ? f - 2 * PI : f) * 180) / PI,
        saw = Math.abs((((f / (2 * PI)) * n + (o.shift || 0)) % 1) * 2 - 1);
      const e = ((curve(o.edge, d) - (o.zig || 0) * saw) * PI) / 180,
        drop = Math.max(0, curve(o.drop, d) - (o.zigDrop || 0) * saw),
        total = e * r + drop,
        th = o.thick || 0.09;
      for (let j = 0; j <= R + 1; j++) {
        const s = (Math.min(j, R) / R) * total,
          a = Math.min(s / r, e),
          below = Math.max(0, s - e * r),
          k = below / (drop || 1);
        const puff =
          1 +
          th * (0.6 + 0.5 * Math.min(1, a / 1.2)) +
          (o.wave || 0.012) * (0.5 - saw) * Math.min(1, a) -
          (j > R ? th * 0.95 : 0);
        const out = (o.flare || 0) * k * k,
          sn = Math.sin(a);
        pos.push(
          (sn * HEAD[0] * puff + out) * Math.sin(f),
          Math.cos(a) * HEAD[1] * puff - below + (j > R ? 0.006 : 0),
          -(sn * HEAD[2] * puff + out) * Math.cos(f),
        );
        if (j) {
          const p = i * (R + 2) + j - 1,
            q = ((i + 1) % C) * (R + 2) + j - 1;
          idx.push(p, q, p + 1, q, q + 1, p + 1);
        }
      }
    }
    return rawGeo(pos, null, idx);
  }
  const HAIR = {
    short: { edge: [70, 78, 92, 112, 122], zig: 13, n: 13 },
    spiky: { edge: [64, 72, 88, 108, 118], zig: 15, n: 15, wave: 0.03 },
    crew: { edge: [52, 59, 97, 103, 114], thick: 0.035, n: 9, wave: 0.004 },
    bowl: { edge: [84, 88, 99, 106, 110], zig: 4, n: 22, thick: 0.14, wave: 0.02 },
    curly: { edge: [62, 70, 90, 112, 120], zig: 6, n: 11, thick: 0.1 },
    headset: { edge: [74, 80, 92, 112, 122], zig: 16, n: 11, shift: 0.3 },
    bob: {
      edge: [73, 80, 95, 95, 95],
      drop: [0, 0.03, 0.085, 0.075, 0.07],
      zig: 7,
      n: 15,
      zigDrop: 0.012,
      thick: 0.13,
      flare: -0.012,
    },
    long: {
      edge: [72, 82, 95, 95, 95],
      drop: [0, 0.05, 0.13, 0.26, 0.29],
      zig: 8,
      n: 15,
      zigDrop: 0.03,
      thick: 0.12,
      flare: 0.02,
    },
    pony: { edge: [71, 82, 92, 104, 108], zig: 10, n: 11, thick: 0.08 },
    twin: { edge: [71, 80, 93, 106, 110], zig: 9, n: 13, thick: 0.08, shift: 0.5 },
    bun: { edge: [68, 78, 92, 104, 108], zig: 6, n: 13, thick: 0.08 },
    hood: { edge: [74, 60, 50, 50, 50], zig: 12, n: 15, thick: 0.05 },
  };

  function buildStudent(m, seat, look) {
    m.seat = seat;
    const skin = SKINS[look.skin],
      hc = look.hc,
      c = look.c,
      girl = look.girl,
      top = blend(hc, '#ffffff', 0.17),
      darkC = blend(c, '#1a1430', 0.22);
    const hair = v => {
      const a = Math.atan2(Math.hypot(v.x, v.z), v.y),
        z = 0.05 * Math.abs((((Math.atan2(v.x, v.z) / PI) * 9) % 1) * 2 - 1);
      return a > 0.6 - z && a < 0.8 + z ? top : hc;
    }; // 윤기 띠
    /* 의자 */
    m.bone = B.chair;
    const teal = '#2f9aa3',
      grey = '#5b6070';
    m.add(rbox(0.44, 0.065, 0.42, 0.03), teal, [0, 0.452, 0.005]);
    m.add(rbox(0.37, 0.16, 0.045, 0.02), teal, [0, 0.655, 0.226], { turn: [0.1, 0, 0] });
    m.add(
      tube(
        [
          [0, 0.43, 0.12],
          [0, 0.45, 0.235],
          [0, 0.64, 0.256],
        ],
        [0.018, 0.018],
        6,
        6,
      ),
      grey,
    );
    m.add(cyl(0.026, 0.022, 0.3, 10), grey, [0, 0.28, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4;
      m.add(rbox(0.045, 0.03, 0.24, 0.012), grey, [Math.sin(a) * 0.12, 0.085, Math.cos(a) * 0.12], { turn: [0.1, a, 0] });
      m.add(ball(8), '#2c2f3a', [Math.sin(a) * 0.235, 0.032, Math.cos(a) * 0.235], { size: [0.028, 0.032, 0.028] });
    }
    /* 다리 */
    const low = look.low,
      skirt = girl && look.wear !== 'gym' && look.wear !== 'hoodie';
    m.add(ball(16), low, [0, 0.535, 0.0], { size: [0.148, 0.075, 0.125] });
    if (skirt) {
      const plaid = v => [130.5 + v.x * 2.2, 0.5 + v.z * 2.2];
      for (const s of [-1, 1])
        m.add(
          tube(
            [
              [s * 0.066, 0.548, 0.03],
              [s * 0.082, 0.552, -0.16],
              [s * 0.094, 0.538, -0.335],
            ],
            [0.084, 0.088, 0.092],
            14,
            6,
          ),
          low,
          null,
          { uv: plaid },
        );
      m.add(rbox(0.2, 0.125, 0.38, 0.05), low, [0, 0.545, -0.15], { uv: plaid, line: 0 });
    }
    for (const s of [-1, 1]) {
      m.add(
        tube(
          [
            [s * 0.072, 0.54, -0.02],
            [s * 0.085, 0.543, -0.2],
            [s * 0.088, 0.535, -0.36],
          ],
          skirt ? [0.055, 0.05] : [0.072, 0.066, 0.058],
          12,
          6,
        ),
        skirt ? skin : low,
      );
      m.add(
        tube(
          [
            [s * 0.088, 0.535, -0.365],
            [s * 0.09, 0.32, -0.372],
            [s * 0.09, 0.09, -0.355],
          ],
          skirt ? [0.047, 0.044, 0.036] : [0.057, 0.052, 0.048],
          12,
          6,
        ),
        skirt ? skin : low,
      );
      if (skirt)
        m.add(
          tube(
            [
              [s * 0.0895, 0.27, -0.372],
              [s * 0.09, 0.18, -0.366],
              [s * 0.09, 0.08, -0.355],
            ],
            [0.049, 0.045, 0.042],
            12,
            4,
          ),
          '#ffffff',
          null,
          { line: 0.8 },
        );
      m.add(rbox(0.088, 0.068, 0.185, 0.03), girl ? '#ffffff' : '#e9edf5', [s * 0.09, 0.045, -0.4]);
      m.add(rbox(0.094, 0.022, 0.195, 0.01), girl ? '#ff8fa8' : '#3d6fd6', [s * 0.09, 0.013, -0.4], { line: 0.5 });
    }
    /* 몸통 */
    m.bone = B.torso;
    const prof = [
        [0.0001, -0.04],
        [0.09, -0.04],
        [0.137, -0.025],
        [0.15, 0.02],
        [0.148, 0.09],
        [0.14, 0.17],
        [0.134, 0.245],
        [0.119, 0.302],
        [0.088, 0.348],
        [0.055, 0.372],
        [0.04, 0.382],
      ],
      cell = WEAR[look.wear];
    const wide = { size: [1, 1, 0.78] };
    m.add(lathe(prof, 14, PI / 2, PI), c, null, { ...wide, uv: v => [cell[0] * 10 + 0.5 - v.x / 0.34, (v.y + 0.03) / 0.42] });
    m.add(lathe(prof, 14, -PI / 2, PI), c, null, {
      ...wide,
      uv: v => [(look.back || cell[1]) * 10 + 0.5 + v.x / 0.34, (v.y + 0.03) / 0.42],
    });
    m.add(cyl(0.046, 0.044, 0.09, 14), skin, [0, 0.395, 0]);
    if (look.wear === 'hoodie') {
      if (look.hair !== 'hood')
        m.add(ringGeo(0.082, 0.04, 22, 9), darkC, [0, 0.352, 0.038], { turn: [-0.42, 0, 0], size: [1, 0.95, 1.02] });
    } else if (look.wear === 'gym')
      m.add(
        lathe(
          [
            [0.062, -0.028],
            [0.07, -0.02],
            [0.066, 0.03],
            [0.058, 0.036],
            [0.054, 0.02],
            [0.052, -0.02],
          ],
          18,
        ),
        c,
        [0, 0.378, 0.004],
      );
    else
      m.add(
        lathe(
          [
            [0.066, -0.022],
            [0.072, -0.012],
            [0.06, 0.022],
            [0.052, 0.022],
            [0.05, -0.01],
          ],
          18,
        ),
        '#ffffff',
        [0, 0.38, 0],
        { turn: [-0.1, 0, 0] },
      );
    if (look.wear !== 'blazer')
      m.add(
        lathe(
          [
            [0.1, -0.052],
            [0.146, -0.044],
            [0.153, -0.018],
            [0.148, 0.004],
            [0.13, 0.006],
          ],
          26,
        ),
        darkC,
        null,
        wide,
      );
    /* 팔: 위팔 뼈 기준, 팔꿈치에서 부드럽게 꺾임 */
    const vest = look.wear === 'vest',
      stripe = look.wear === 'gym';
    for (const [s, up, fore] of [
      [-1, B.armL, B.foreL],
      [1, B.armR, B.foreR],
    ]) {
      const bend = v => [up, fore, smooth((-ARM + 0.05 - v.y) / 0.1)],
        sleeve = vest ? '#ffffff' : c;
      m.add(
        tube(
          [
            [0, 0.012, 0],
            [0, -0.09, 0],
            [0, -0.2, 0],
            [0, -0.335, 0],
          ],
          [0.056, 0.053, 0.047, 0.043],
          14,
          14,
        ),
        v => (stripe && Math.abs(Math.atan2(v.z, v.x * s)) < 0.42 ? look.c2 : sleeve),
        null,
        { bone: bend },
      );
      m.bone = fore;
      m.add(cyl(0.046, 0.044, 0.026, 14), look.wear === 'blazer' || vest ? '#ffffff' : darkC, [0, -0.338, 0], { line: 0.8 });
      m.add(ball(14), skin, [0, -0.384, 0], { size: [0.036, 0.042, 0.043] });
      m.add(ball(8), skin, [-s * 0.026, -0.376, -0.024], { size: [0.015, 0.027, 0.015], turn: [0.5, 0, 0], line: 0.7 });
      m.bone = up;
    }
    m.bone = B.finger;
    m.add(
      tube(
        [
          [0, 0, 0],
          [0, -0.062, 0],
        ],
        [0.0135, 0.012],
        8,
        3,
      ),
      skin,
      [0, -0.015, -0.012],
      { line: 0.8 },
    );
    /* 머리 */
    m.bone = B.head;
    const H = [0, HEAD_Y, 0];
    const chin = memo('head', () => {
      const g = new THREE.SphereGeometry(1, 30, 22),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i),
          k = y < 0 ? 1 - 0.13 * y * y : 1;
        P.setXYZ(i, P.getX(i) * k * HEAD[0], y * HEAD[1], P.getZ(i) * k * HEAD[2]);
      }
      return g;
    });
    m.add(chin, skin, H, { uv: v => [0.5 - v.x / 0.31, v.z > 0.01 ? -5 : 0.5 + (v.y + 0.012) / 0.31] });
    if (look.hair !== 'hood')
      for (const s of [-1, 1]) m.add(ball(10), skin, [s * 0.172, HEAD_Y - 0.018, 0.008], { size: [0.024, 0.036, 0.026] });
    const st = HAIR[look.hair];
    m.add(hairShell(st), hair, H);
    const tuft = (pts, r, col = hc) => m.add(tube(pts, r, 7, 6), col, H, { line: 0.9 });
    if (look.hair === 'short')
      tuft(
        [
          [0, 0.17, 0.01],
          [0.012, 0.215, -0.01],
          [0.045, 0.228, -0.03],
        ],
        [0.014, 0.01, 0.002],
      );
    if (look.hair === 'bob' || look.hair === 'long') {
      m.add(rbox(0.05, 0.018, 0.02, 0.008), look.bow || '#ff7d95', [0.135, HEAD_Y + 0.085, -0.125], { turn: [0.3, -0.85, -0.5] });
    }
    if (look.hair === 'spiky')
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          q = 0.18 + i * 0.068,
          x = Math.sin(q) * Math.sin(a),
          y = Math.cos(q),
          z = Math.sin(q) * Math.cos(a);
        tuft(
          [
            [x * 0.15, y * 0.15, z * 0.145],
            [x * 0.2, y * 0.202, z * 0.195 + 0.008],
            [x * 0.225, y * 0.245 + 0.008, z * 0.225 + 0.03],
          ],
          [0.05, 0.03, 0.002],
        );
      }
    if (look.hair === 'curly')
      for (let i = 0; i < 44; i++) {
        const q = Math.acos(1 - ((i + 0.5) / 44) * 1.32),
          a = i * 2.39996,
          z = Math.sin(q) * Math.cos(a);
        if (q > 1.12 && z < -0.25) continue;
        const k = 0.045 + ((i * 7) % 5) * 0.004;
        m.add(ball(9), i % 3 ? hc : top, [Math.sin(q) * Math.sin(a) * 0.18, HEAD_Y + Math.cos(q) * 0.176, z * 0.172], {
          size: [k, k, k],
          line: 0.9,
        });
      }
    if (look.hair === 'bun') {
      m.add(ball(16), hair, [0, HEAD_Y + 0.205, 0.035], { size: [0.075, 0.066, 0.072] });
      m.add(ringGeo(0.045, 0.014, 16, 6), '#ffd166', [0, HEAD_Y + 0.158, 0.03], { turn: [0.15, 0, 0] });
    }
    const tie = (x, y, z, bow) => {
      for (const s of [-1, 1]) m.add(ball(9), bow, [x + s * 0.028, y, z], { size: [0.03, 0.02, 0.014], turn: [0, 0, s * 0.5] });
      m.add(ball(8), bow, [x, y, z], { size: [0.014, 0.014, 0.014] });
    };
    if (look.hair === 'pony') {
      tie(0, HEAD_Y + 0.092, 0.178, look.bow);
      m.bone = B.tail;
      m.add(
        tube(
          [
            [0, 0, 0],
            [0, 0.018, 0.055],
            [0, -0.075, 0.105],
            [0.006, -0.2, 0.085],
            [0, -0.275, 0.1],
          ],
          [0.026, 0.055, 0.062, 0.045, 0.004],
          12,
          14,
        ),
        v => (v.y > -0.075 && v.y < -0.035 ? top : hc),
      );
      m.bone = B.head;
    }
    if (look.hair === 'twin')
      for (const [s, bone] of [
        [-1, B.tail],
        [1, B.tail2],
      ]) {
        m.bone = B.head;
        tie(s * 0.165, HEAD_Y + 0.055, 0.07, look.bow);
        m.bone = bone;
        m.add(
          tube(
            [
              [0, 0, 0],
              [s * 0.05, 0.004, 0.012],
              [s * 0.078, -0.09, 0.016],
              [s * 0.06, -0.2, 0.008],
              [s * 0.072, -0.255, 0.012],
            ],
            [0.022, 0.046, 0.05, 0.036, 0.004],
            12,
            14,
          ),
          v => (v.y > -0.085 && v.y < -0.045 ? top : hc),
        );
        m.bone = B.head;
      }
    if (look.hair === 'headset') {
      const arc = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8 - 0.5) * PI * 1.02;
        return [Math.sin(a) * 0.2, Math.cos(a) * 0.204 - 0.004, 0.004];
      });
      m.add(tube(arc, [0.013, 0.013], 8, 20), '#24262f', H);
      for (const s of [-1, 1]) {
        m.add(cyl(0.056, 0.052, 0.044, 18, 0.014), '#24262f', [s * 0.2, HEAD_Y - 0.012, 0.004], { turn: [0, 0, (-s * PI) / 2] });
        m.add(cyl(0.034, 0.03, 0.014, 16, 0.005), '#ff4b4b', [s * 0.225, HEAD_Y - 0.012, 0.004], {
          turn: [0, 0, (-s * PI) / 2],
          line: 0.4,
        });
      }
      m.add(
        tube(
          [
            [-0.205, -0.04, -0.02],
            [-0.185, -0.095, -0.1],
            [-0.1, -0.105, -0.165],
          ],
          [0.007, 0.007],
          6,
          8,
        ),
        '#24262f',
        H,
        { line: 0.6 },
      );
      m.add(ball(8), '#ff4b4b', [-0.095, HEAD_Y - 0.105, -0.168], { size: [0.016, 0.013, 0.013] });
    }
    if (look.hair === 'hood') {
      // 곰돌이 후드를 뒤집어쓴 학생
      m.add(hairShell({ edge: [52, 64, 98, 122, 134], thick: 0.22, n: 1, wave: 0 }), c, [0, HEAD_Y, 0.012]);
      m.add(ringGeo(0.092, 0.036, 22, 9), darkC, [0, -0.005, 0.02], { turn: [0.16, 0, 0], size: [1.05, 0.8, 0.95] });
      for (const s of [-1, 1]) {
        m.add(ball(14), c, [s * 0.135, HEAD_Y + 0.165, 0.02], { size: [0.056, 0.056, 0.032], turn: [0, 0, -s * 0.5] });
        m.add(ball(12), '#ffe3b8', [s * 0.137, HEAD_Y + 0.167, 0.001], {
          size: [0.034, 0.034, 0.026],
          turn: [0, 0, -s * 0.5],
          line: 0,
        });
      }
    }
    if (look.glasses) {
      for (const s of [-1, 1])
        m.add(ringGeo(0.04, 0.0052, 22, 6), look.glasses, [s * 0.062, HEAD_Y - 0.026, -0.166], {
          turn: [PI / 2 - 0.05, 0, s * 0.32],
          line: 0.35,
        });
      m.add(
        tube(
          [
            [-0.024, 0, 0],
            [0, 0.006, -0.006],
            [0.024, 0, 0],
          ],
          [0.0045, 0.0045],
          6,
          5,
        ),
        look.glasses,
        [0, HEAD_Y - 0.024, -0.176],
        { line: 0.3 },
      );
      for (const s of [-1, 1])
        m.add(
          tube(
            [
              [s * 0.102, 0, -0.15],
              [s * 0.16, 0.004, -0.09],
              [s * 0.176, 0.004, 0],
            ],
            [0.0048, 0.0048],
            6,
            5,
          ),
          look.glasses,
          [0, HEAD_Y - 0.022, 0],
          { line: 0.3 },
        );
    }
  }

  /* ── 몸짓: 목표 자세를 향해 용수철처럼 움직인다 ── */
  const REST = {
    yaw: 0,
    slide: 0,
    lean: 0.13,
    twist: 0,
    roll: 0,
    hy: 0,
    hp: 0.1,
    hr: 0,
    up: 0,
    lx: -0.085,
    ly: 0.848,
    lz: -0.385,
    rx: 0.085,
    ry: 0.848,
    rz: -0.385,
    chin: 0,
    grab: 0,
    point: 0,
  };
  const KEYS = Object.keys(REST);
  const wrap = a => {
    while (a > PI) a -= 2 * PI;
    while (a < -PI) a += 2 * PI;
    return a;
  };
  const Q = new Quaternion(),
    QE = new Euler(),
    DOWN = V3(0, -1, 0);
  const turnQ = (q, right, fwd, side) => q.setFromEuler(QE.set(-fwd, -right, -side, 'YXZ')); // 오른쪽으로 돌기, 앞으로 숙이기, 오른쪽으로 기울이기

  class Body {
    constructor(brain, seat) {
      this.b = brain;
      this.seat = seat;
      this.look = LOOKS[seat];
      this.seed = seat * 1.37 + 0.3;
      this.p = { ...REST };
      this.v = {};
      this.g = { ...REST };
      for (const k of KEYS) this.v[k] = 0;
      this.tail = [0, 0, 0, 0];
      this.blink = rand(1, 4);
      this.face = 0;
      this.glow = 0;
      this.aim = 0;
      this.light = [0, 0, 0];
      this.root = new Matrix4();
      this.m = new Matrix4();
      this.one = V3(1, 1, 1);
      this.q1 = new Quaternion();
      this.q2 = new Quaternion();
      this.neck = V3();
      this.headAt = V3();
      this.a = V3();
      this.e = V3();
      this.h = V3();
      this.s = V3();
    }

    put(bone, pos, quat, k = 1) {
      const e = this.m.compose(pos, quat, this.one.setScalar(k)).premultiply(this.root).elements,
        o = (this.seat * SKIN_W + bone * 3) * 4;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) boneData[o + r * 4 + c] = e[c * 4 + r];
    }

    // 어깨에서 손끝까지: 팔꿈치 위치를 구해 두 뼈를 놓는다
    arm(up, fore, side, hand, px, py, pz, finger) {
      const S = this.s
        .set(side * SHOULDER[0], SHOULDER[1] + this.p.up * 0.05, 0)
        .applyQuaternion(this.q1)
        .add(this.a);
      const d = this.e.copy(hand).sub(S),
        L = clamp(d.length(), 0.06, ARM + FORE - 0.002);
      d.normalize();
      const k = (ARM * ARM - FORE * FORE + L * L) / (2 * L),
        h = Math.sqrt(Math.max(0, ARM * ARM - k * k));
      const pole = this.h.set(px, py, pz);
      pole.addScaledVector(d, -pole.dot(d)).normalize();
      const E = V3().copy(S).addScaledVector(d, k).addScaledVector(pole, h),
        W = V3().copy(S).addScaledVector(d, L);
      this.put(up, S, Q.setFromUnitVectors(DOWN, V3().subVectors(E, S).normalize()));
      Q.setFromUnitVectors(DOWN, V3().subVectors(W, E).normalize());
      this.put(fore, V3(0, ARM, 0).applyQuaternion(Q).add(E), Q);
      if (finger !== undefined) this.put(B.finger, W, Q, Math.max(0.001, finger));
    }

    update(dt, t, T) {
      const b = this.b,
        g = Object.assign(this.g, REST),
        p = this.p,
        s = this.seed,
        w = Math.sin,
        T1 = t * 1.0 + s * 7;
      const j = { ly: 0, ry: 0, rx: 0, rz: 0, hop: 0, hy: 0, hp: 0, roll: 0 };
      const dx = T.x - b.x,
        dz = T.z - b.z,
        dist = Math.hypot(dx, dz) || 1;
      let a = Math.atan2(dx, -dz),
        face = FACE.focus;
      if (Math.abs(a) > 2.2 && a * p.yaw < 0 && Math.abs(p.yaw) > 0.8) a = Math.sign(p.yaw) * PI; // 등 뒤에서 좌우로 홱홱 돌지 않게
      const lookAt = (k = 1) => {
        g.hy = clamp(wrap(a - p.yaw), -1.9, 1.9) * k;
        g.hp = -Math.atan2(0.5, dist) * 0.75 * k;
      };
      const pose = b.pose,
        spoken = b.bubble && b.bubble.text;

      if (pose === 'study') {
        const typing = w(T1 * 0.7) > -0.45 ? 1 : 0.12;
        g.hy = 0.09 * w(T1 * 0.43);
        g.hp = 0.13 + 0.05 * w(T1 * 0.31);
        g.lean = 0.13 + 0.015 * w(T1 * 1.6);
        j.ly = 0.013 * Math.max(0, w(T1 * 19)) * typing;
        j.ry = 0.013 * Math.max(0, w(T1 * 16 + 2)) * typing;
      } else if (pose === 'game') {
        face = FACE.grin;
        const steer = b.gameType === 1 ? 0.17 * w(T1 * 1.9) : 0.05 * w(T1 * 2.3);
        g.lean = 0.36;
        g.slide = -0.03;
        g.hp = -0.06;
        g.up = 0.7;
        g.roll = steer;
        g.hr = steer * 0.7;
        g.lx = -0.12;
        g.lz = -0.4;
        g.rx = 0.265;
        g.rz = -0.4;
        j.ly = 0.015 * Math.abs(w(T1 * 15));
        j.rx = 0.02 * w(T1 * 8.7);
        j.rz = 0.014 * w(T1 * 11.3);
        j.hop = 0.007 * Math.abs(w(T1 * 6.5));
        j.ry = 0.004 * w(T1 * 23);
      } else if (pose === 'youtube') {
        const giggle = w(T1 * 0.83) > 0.25 ? 1 : 0;
        face = giggle ? FACE.laugh : FACE.grin;
        g.lean = 0.33;
        g.slide = -0.075;
        g.roll = -0.12;
        g.chin = 1;
        g.hr = -0.2;
        g.hp = 0.02;
        g.hy = 0.06;
        g.rx = 0.265;
        g.rz = -0.4;
        g.up = 0.25;
        j.hop = giggle * 0.008 * Math.abs(w(T1 * 14));
        j.hp = giggle * 0.05 * w(T1 * 14);
        j.rz = 0.012 * Math.max(0, w(T1 * 3));
      } else {
        // 들켰거나 억울하거나 손가락질하는 중: 의자를 돌려 선생님을 본다
        const v = b.pointAt,
          victim = v ? Math.atan2(v.x - b.x, -(v.z - b.z)) : 0;
        if (pose === 'caught') {
          face = FACE.cry;
          g.yaw = clamp(a, -2.75, 2.75);
          lookAt();
          g.hp += 0.22;
          g.grab = 1;
          g.up = 1;
          g.lean = 0.1;
          j.hop = 0.003 * w(t * 42);
          j.hy = 0.1 * w(t * 7);
        } else if (pose === 'wrong') {
          face = FACE.angry;
          g.yaw = clamp(a, -2.5, 2.5);
          lookAt();
          g.lean = -0.02;
          g.up = 0.8;
          g.lx = -0.27;
          g.rx = 0.27;
          g.ly = g.ry = 0.95;
          g.lz = g.rz = -0.24;
          j.ly = 0.03 * w(t * 13);
          j.ry = 0.03 * w(t * 13 + 1);
          j.hop = 0.012 * Math.abs(w(t * 9));
        } else {
          face = FACE.angry;
          const shy = pose === 'blame' ? 0.55 : 1;
          g.yaw = clamp(b.state === 'caught' ? a * 0.8 : wrap(victim) * 0.35, -2.5, 2.5);
          lookAt();
          const q = wrap(victim - p.yaw),
            x = Math.sin(q),
            z = -Math.cos(q);
          g.twist = clamp(q * 0.35, -0.6, 0.6);
          g.point = v ? 1 : 0;
          g.up = 0.4;
          g.lean = 0.04;
          g.rx = 0.12 + x * 0.36;
          g.rz = z * 0.36;
          g.ry = 0.86;
          g.lx = -0.2;
          g.ly = 0.72 + 0.2 * shy;
          g.lz = -0.2;
          j.ry = 0.02 * w(t * 15);
          j.hop = 0.02 * shy * Math.abs(w(t * 10));
          j.ly = 0.05 * (shy > 0.9 ? w(t * 16) : 0);
        }
      }
      if (spoken === LINES.accused) {
        face = FACE.shock;
        lookAt(0.8);
        g.rx = 0.03;
        g.ry = 0.8;
        g.rz = -0.17;
        g.up = 1;
      }
      if (b.state === 'game' && (b.peekLeft > 0 || b.alertTimer > 0)) {
        face = FACE.sly;
        lookAt();
        g.twist = clamp(a * 0.33, -0.7, 0.7);
        g.lean = 0.2;
      } // 힐끔!
      if (b.jolt > 0 && b.state !== 'caught') {
        face = FACE.shock;
        g.up = 1.3;
        j.hop += 0.03 * b.jolt;
        j.ly += 0.09 * b.jolt;
        j.ry += 0.09 * b.jolt;
        g.lean -= 0.12;
      } else if (b.jolt > 0.45) {
        face = FACE.shock;
        j.hop += 0.05 * w(b.jolt * PI);
      }

      // 용수철
      const h = Math.min(dt, 0.05);
      for (const k of KEYS) {
        const st = k === 'yaw' ? 90 : 190;
        this.v[k] += ((g[k] - p[k]) * st - this.v[k] * (k === 'yaw' ? 13.5 : 21)) * h;
        p[k] += this.v[k] * h;
      }
      this.blink -= dt;
      if (this.blink < 0) this.blink = rand(1.6, 4.5);
      this.face = face === FACE.focus && this.blink < 0.13 ? FACE.blink : face;

      // 뼈 놓기
      this.root.makeRotationY(-p.yaw).setPosition(b.x, 0, b.z);
      this.put(B.chair, V3(), Q.identity());
      turnQ(this.q1, p.twist, p.lean, p.roll + j.roll);
      this.a.set(0, HIP + j.hop, p.slide);
      this.put(B.torso, this.a, this.q1);
      this.neck.set(0, NECK, 0).applyQuaternion(this.q1).add(this.a);
      turnQ(this.q2, p.hy + j.hy, p.hp + j.hp, p.hr);
      this.put(B.head, this.neck, this.q2);
      this.headAt.set(0, HEAD_Y, 0).applyQuaternion(this.q2).add(this.neck);
      const L = V3(p.lx, p.ly + j.ly, p.lz),
        R = V3(p.rx + j.rx, p.ry + j.ry, p.rz + j.rz);
      if (p.chin > 0.01) L.lerp(V3(-0.092, -0.115, -0.108).applyQuaternion(this.q2).add(this.headAt), clamp(p.chin, 0, 1));
      if (p.grab > 0.01) {
        const k = clamp(p.grab, 0, 1);
        L.lerp(V3(-0.165, 0.1, -0.02).applyQuaternion(this.q2).add(this.headAt), k);
        R.lerp(V3(0.165, 0.1, -0.02).applyQuaternion(this.q2).add(this.headAt), k);
      }
      const gr = p.grab,
        ch = p.chin;
      this.arm(B.armL, B.foreL, -1, L, -0.6 - gr, -1 + gr * 1.1, 0.35 - 0.8 * Math.max(gr, ch));
      this.arm(B.armR, B.foreR, 1, R, 0.6 + gr, -1 + gr * 1.1, 0.35 - 0.8 * gr, p.point);

      // 묶은 머리는 한 박자 늦게 따라온다
      const tl = this.tail,
        wantY = p.hy + p.yaw + j.hy * 2,
        wantR = p.hr + p.roll + j.hop * 6;
      for (const [i, want] of [
        [0, wantY],
        [2, wantR],
      ]) {
        tl[i + 1] += ((want - tl[i]) * 80 - tl[i + 1] * 8) * h;
        tl[i] += tl[i + 1] * h;
      }
      if (this.look.hair === 'pony' || this.look.hair === 'twin') {
        const lagY = clamp(tl[0] - wantY, -0.9, 0.9),
          lagR = clamp(tl[2] - wantR, -0.6, 0.6) - p.hr * 0.6;
        const pos =
          this.look.hair === 'pony'
            ? [[B.tail, 0, 0.092, 0.185]]
            : [
                [B.tail, -0.165, 0.055, 0.07],
                [B.tail2, 0.165, 0.055, 0.07],
              ];
        for (const [bone, x, y, z] of pos)
          this.put(
            bone,
            V3(x, HEAD_Y + y, z)
              .applyQuaternion(this.q2)
              .add(this.neck),
            turnQ(new Quaternion(), p.hy + j.hy + lagY, p.hp * 0.3, lagR),
          );
      }
      const o = (this.seat * SKIN_W + BONES * 3) * 4;
      boneData[o] = this.glow;
      boneData[o + 1] = this.aim;
      boneData[o + 2] = this.face + (this.look.girl ? 8 : 0);
      boneData[o + 4] = this.light[0];
      boneData[o + 5] = this.light[1];
      boneData[o + 6] = this.light[2];
    }
  }

  /* ══════════════════════════════════════════════════════════════════
   7. 정보실 — 벽, 창문, 책상, 게시판, 모니터
   ══════════════════════════════════════════════════════════════════ */
  const seats = SEAT_Z.flatMap(z => SEAT_X.map(x => ({ x, z })));

  /* ── 종이에 그려 붙이는 것들: 큰 그림판 하나에 모아 쓴다 ── */
  class Sheet {
    constructor(size) {
      this.c = document.createElement('canvas');
      this.c.width = this.c.height = this.size = size;
      this.g = this.c.getContext('2d');
      this.x = this.y = this.h = 0;
    }
    put(w, h, draw) {
      if (this.x + w > this.size) {
        this.x = 0;
        this.y += this.h + 6;
        this.h = 0;
      }
      const g = this.g,
        x = this.x,
        y = this.y,
        s = this.size;
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      draw(g, w, h);
      g.restore();
      this.x += w + 6;
      this.h = Math.max(this.h, h);
      return [x / s, 1 - (y + h) / s, (x + w) / s, 1 - y / s];
    }
  }
  const say = (g, s, x, y, size, color, align = 'center', rot = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.font = size + 'px ' + FONT;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(s, 0, 0);
    g.restore();
  };
  const paper = (g, w, h, c, edge) => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
    }
  };

  const PICTURES = {
    board(g, w, h) {
      paper(g, w, h, '#fbfdff');
      g.lineCap = 'round';
      g.fillStyle = 'rgba(120,150,190,.07)';
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.ellipse(120 + i * 230, 90 + (i % 3) * 110, 150, 34, -0.2, 0, 7);
        g.fill();
      }
      say(g, '정보 수업', 66, 62, 74, '#2746a8', 'left', -0.01);
      say(g, '파이썬 반복문  for / while', 70, 150, 60, '#2746a8', 'left');
      g.strokeStyle = '#e0473d';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(452, 186);
      g.quadraticCurveTo(590, 178, 740, 188);
      g.stroke();
      g.strokeStyle = '#2f9e6b';
      g.lineWidth = 6;
      g.strokeRect(74, 222, 560, 160);
      say(g, 'for i in range(5):', 100, 268, 46, '#2f7d58', 'left');
      say(g, 'print("집중!")', 176, 334, 46, '#2f7d58', 'left');
      say(g, '→ 집중! 집중! 집중! 집중! 집중!', 664, 312, 34, '#5b6b8c', 'left', -0.015);
      say(g, '몰컴 금지!!', 1205, 74, 78, '#e0322b', 'center', -0.05);
      g.strokeStyle = '#e0322b';
      g.lineWidth = 6;
      for (const y of [126, 140]) {
        g.beginPath();
        g.moveTo(1050, y + 6);
        g.lineTo(1366, y - 10);
        g.stroke();
      }
      say(g, '오늘 걸린 사람', 1040, 202, 36, '#33405e', 'left');
      g.strokeStyle = '#33405e';
      g.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const x = 1050 + i * 66,
          y = 236,
          n = [5, 5, 3][i],
          L = [
            [0, 0, 44, 0],
            [22, 0, 22, 44],
            [22, 21, 40, 21],
            [6, 20, 6, 44],
            [-3, 45, 48, 45],
          ];
        for (let k = 0; k < n; k++) {
          g.beginPath();
          g.moveTo(x + L[k][0], y + L[k][1]);
          g.lineTo(x + L[k][2], y + L[k][3]);
          g.stroke();
        }
      }
      g.beginPath();
      g.arc(1392, 300, 50, 0, 7);
      g.stroke();
      g.beginPath();
      g.arc(1374, 290, 5, 0, 7);
      g.arc(1410, 290, 5, 0, 7);
      g.fillStyle = '#33405e';
      g.fill();
      g.beginPath();
      g.arc(1392, 302, 26, 0.3, 2.8);
      g.stroke();
      say(g, '쌤이 보고 있다', 1240, 360, 36, '#33405e', 'center', -0.03);
    },
    cork(g, w, h) {
      paper(g, w, h, '#d9a566');
      for (let i = 0; i < 900; i++) {
        g.fillStyle = i % 2 ? 'rgba(120,70,20,.22)' : 'rgba(255,230,180,.25)';
        g.fillRect((i * 97.3) % w, (i * 61.7) % h, 4, 3);
      }
      g.fillStyle = '#2f6fd0';
      g.fillRect(w / 2 - 190, 14, 380, 66);
      say(g, '제9기 비트부', w / 2, 48, 46, '#ffffff');
      const note = (x, y, nw, nh, c, r, f) => {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.fillStyle = 'rgba(60,30,0,.28)';
        g.fillRect(5, 7, nw, nh);
        g.fillStyle = c;
        g.fillRect(0, 0, nw, nh);
        f(nw, nh);
        g.fillStyle = '#e0322b';
        g.beginPath();
        g.arc(nw / 2, 9, 7, 0, 7);
        g.fill();
        g.restore();
      };
      note(34, 34, 170, 126, '#fff7b8', -0.05, a => {
        say(g, '코딩 대회', a / 2, 50, 30, '#33405e');
        say(g, '같이 나갈 사람!', a / 2, 90, 22, '#33405e');
      });
      note(60, 188, 150, 118, '#c9f0ff', 0.04, a => {
        say(g, '01000010', a / 2, 42, 24, '#2746a8');
        say(g, '01001001', a / 2, 70, 24, '#2746a8');
        say(g, '01010100', a / 2, 98, 24, '#2746a8');
      });
      note(248, 112, 196, 190, '#ffffff', 0.02, (a, b) => {
        ['#ff5c8a', '#ffd93b', '#4fd65c', '#3dc6ff'].forEach((c, i) => {
          g.fillStyle = c;
          g.fillRect(24 + i * 38, 138 - [50, 78, 34, 92][i], 28, [50, 78, 34, 92][i]);
        });
        say(g, '우리 반 타자 왕', a / 2, 164, 22, '#33405e');
      });
      note(478, 104, 210, 200, '#ffe3ea', -0.02, a => {
        dots(g, 'chick', 60, 30, 9);
        say(g, '우리가 만든 게임', a / 2, 156, 24, '#a8325a');
      });
      note(722, 34, 160, 120, '#d8f7cf', 0.05, a => {
        say(g, '축제 부스', a / 2, 48, 30, '#2f7d58');
        say(g, '놀러 오세요', a / 2, 86, 24, '#2f7d58');
      });
      note(736, 182, 230, 128, '#ffffff', -0.03, a => {
        say(g, 'print("Hello")', a / 2, 46, 28, '#33405e');
        say(g, '첫 코드의 추억', a / 2, 90, 24, '#e0473d');
      });
    },
    rules(g, w, h) {
      paper(g, w, h, '#ffffff', '#2f9e8f');
      g.fillStyle = '#2f9e8f';
      g.fillRect(0, 0, w, 74);
      say(g, '정보실 이용 수칙', w / 2, 40, 34, '#fff');
      ['1. 게임 하지 않기', '2. 유튜브 보지 않기', '3. 음식 먹지 않기', '4. 바른 자세로 앉기', '5. 끝나면 전원 끄기'].forEach(
        (s, i) => say(g, s, 26, 116 + i * 52, 27, '#26324f', 'left'),
      );
    },
    report(g, w, h) {
      paper(g, w, h, '#ffd23b', '#1f2540');
      say(g, '몰컴', w / 2, 66, 78, '#e0322b');
      say(g, '반드시 걸립니다', w / 2, 128, 31, '#1f2540');
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(w / 2, 216, 92, 54, 0, 0, 7);
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = '#1f2540';
      g.stroke();
      g.fillStyle = '#7a4a2e';
      g.beginPath();
      g.arc(w / 2, 216, 36, 0, 7);
      g.fill();
      g.fillStyle = '#1f2540';
      g.beginPath();
      g.arc(w / 2, 216, 18, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(w / 2 + 11, 205, 8, 0, 7);
      g.fill();
      say(g, '쌤은 다 보고 있다', w / 2, 312, 30, '#1f2540');
    },
    posture(g, w, h) {
      paper(g, w, h, '#d6f0ff', '#2f6fd0');
      say(g, '바른 자세', w / 2, 48, 42, '#2746a8');
      g.strokeStyle = '#2746a8';
      g.lineWidth = 15;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(104, 150);
      g.lineTo(108, 238);
      g.lineTo(168, 240);
      g.lineTo(172, 306);
      g.moveTo(108, 176);
      g.lineTo(174, 190);
      g.stroke();
      g.beginPath();
      g.arc(106, 114, 25, 0, 7);
      g.fillStyle = '#2746a8';
      g.fill();
      g.fillStyle = '#5b6b8c';
      g.fillRect(180, 200, 70, 9);
      g.fillRect(212, 140, 10, 60);
      say(g, '허리 쭉!', 70, 330, 28, '#e0473d', 'left');
    },
    motto(g, w, h) {
      paper(g, w, h, '#fffdf2', '#8a5a32');
      g.strokeStyle = '#d9b25c';
      g.lineWidth = 4;
      g.strokeRect(16, 16, w - 32, h - 32);
      say(g, '급훈', w / 2, 56, 34, '#8a5a32');
      say(g, '몰컴은', w / 2, 112, 48, '#26324f');
      say(g, '반드시 걸린다', w / 2, 164, 44, '#26324f');
    },
    table(g, w, h) {
      paper(g, w, h, '#ffffff', '#5b6b8c');
      g.fillStyle = '#5b6b8c';
      g.fillRect(0, 0, w, 48);
      say(g, '시간표', w / 2, 27, 30, '#fff');
      const D = ['월', '화', '수', '목', '금'],
        S = ['국어', '수학', '정보', '체육', '영어', '과학', '미술', '정보', '사회', '음악'];
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 5; c++) {
          const s = r ? S[(r * 3 + c * 7) % 10] : D[c],
            x = 12 + (c * (w - 24)) / 5,
            y = 56 + r * 36;
          g.fillStyle = !r ? '#dfe6f2' : s === '정보' ? '#ffd23b' : c % 2 ? '#f5f8fd' : '#fff';
          g.fillRect(x, y, (w - 24) / 5 - 3, 33);
          say(g, s, x + (w - 24) / 10, y + 18, 21, '#26324f');
        }
    },
    clock(g, w) {
      const c = w / 2;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(c, c, c, 0, 7);
      g.fill();
      g.strokeStyle = '#26324f';
      g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        g.lineWidth = i % 3 ? 4 : 8;
        g.beginPath();
        g.moveTo(c + Math.sin(a) * c * 0.8, c - Math.cos(a) * c * 0.8);
        g.lineTo(c + Math.sin(a) * c * 0.9, c - Math.cos(a) * c * 0.9);
        g.stroke();
      }
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c - c * 0.36, c - c * 0.3);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c, c + c * 0.0 - c * 0.72);
      g.stroke();
      g.strokeStyle = '#e0322b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + c * 0.6, c + c * 0.35);
      g.stroke();
      g.fillStyle = '#e0322b';
      g.beginPath();
      g.arc(c, c, 6, 0, 7);
      g.fill();
    },
    keys(g, w, h) {
      paper(g, w, h, '#2b2f3b');
      const R = [14, 14, 13, 12, 7];
      R.forEach((n, r) => {
        const cw = (w - 12) / n;
        for (let i = 0; i < n; i++) {
          g.fillStyle = r === 4 && i === 3 ? '#7b8296' : r === 0 && i === 0 ? '#ff6b5a' : '#575d70';
          g.fillRect(7 + i * cw, 6 + r * ((h - 10) / 5), cw - 3.5, (h - 10) / 5 - 4);
        }
      });
    },
    rainbow(g, w, h) {
      paper(g, w, h, '#1a1c26');
      const R = [14, 14, 13, 12, 7];
      R.forEach((n, r) => {
        const cw = (w - 12) / n;
        for (let i = 0; i < n; i++) {
          g.fillStyle = 'hsl(' + ((i / n) * 330 + r * 14) + ',95%,64%)';
          g.fillRect(7 + i * cw, 6 + r * ((h - 10) / 5), cw - 3.5, (h - 10) / 5 - 4);
        }
      });
    },
    pc(g, w, h) {
      paper(g, w, h, '#333845');
      g.fillStyle = '#20242e';
      g.fillRect(14, 16, w - 28, 26);
      g.fillRect(14, 50, w - 28, 14);
      g.fillStyle = '#4de08a';
      g.beginPath();
      g.arc(w / 2, 92, 9, 0, 7);
      g.fill();
      g.fillStyle = '#20242e';
      for (let y = 124; y < h - 16; y += 12) g.fillRect(16, y, w - 32, 5);
    },
    book(g, w, h) {
      paper(g, w, h, '#2f6fd0');
      g.fillStyle = '#ffd23b';
      g.fillRect(0, h * 0.62, w, h * 0.12);
      say(g, '정보', w / 2, h * 0.36, 40, '#fff');
    },
    snack(g, w, h) {
      paper(g, w, h, '#ff4b3e');
      g.fillStyle = '#ffd23b';
      g.beginPath();
      g.ellipse(w / 2, h * 0.62, w * 0.36, h * 0.2, 0, 0, 7);
      g.fill();
      say(g, '감자칩', w / 2, h * 0.28, 32, '#fff');
    },
    server(g, w, h) {
      paper(g, w, h, '#1b2130');
      for (let i = 0; i < 9; i++) {
        const y = 16 + i * 40;
        g.fillStyle = '#39435c';
        g.fillRect(12, y, w - 24, 31);
        for (let k = 0; k < 8; k++) {
          g.fillStyle = ['#4de08a', '#4de08a', '#ffcc40', '#2a3246'][(i * 5 + k * 3) % 4];
          g.fillRect(24 + k * 15, y + 12, 8, 8);
        }
      }
    },
    exit(g, w, h) {
      paper(g, w, h, '#1fa35c');
      say(g, '비상구', w / 2, h / 2 + 2, 40, '#fff');
    },
    fire(g, w, h) {
      paper(g, w, h, '#e0322b');
      say(g, '소화기', w / 2, h / 2 + 2, 34, '#fff');
    },
    doorWin(g, w, h) {
      const a = g.createLinearGradient(0, 0, w, h);
      a.addColorStop(0, '#cfe9f5');
      a.addColorStop(1, '#8fbcd6');
      g.fillStyle = a;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath();
      g.moveTo(w * 0.2, 0);
      g.lineTo(w * 0.5, 0);
      g.lineTo(w * 0.1, h);
      g.lineTo(0, h);
      g.lineTo(0, h * 0.6);
      g.fill();
    },
    attend(g, w, h) {
      paper(g, w, h, '#1e6b52');
      say(g, '출석부', w / 2, h / 2, 34, '#ffe9a8');
    },
    air(g, w, h) {
      paper(g, w, h, '#f4f6fa');
      g.strokeStyle = '#b8c1d1';
      g.lineWidth = 6;
      g.strokeRect(20, 20, w - 40, h - 40);
      g.lineWidth = 4;
      for (let y = 40; y < h - 34; y += 13) {
        g.beginPath();
        g.moveTo(36, y);
        g.lineTo(w - 36, y);
        g.stroke();
      }
    },
  };

  function buildRoom() {
    const wall = new Mold(),
      solid = new Mold(),
      cut = new Mold(),
      glow = new Mold(),
      sheet = new Sheet(2048);
    wall.line = 0;
    const X = 7,
      Zr = 6.5,
      H = 3;

    /* 그림 붙이기: at 가운데, right·up 방향 */
    const card = (cell, at, right, up, w, h, color = '#ffffff') => {
      const R = V3(...right).multiplyScalar(w / 2),
        T = V3(...up).multiplyScalar(h / 2),
        N = V3().crossVectors(R, T).normalize(),
        pos = [],
        nor = [];
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        pos.push(at[0] + R.x * a + T.x * b, at[1] + R.y * a + T.y * b, at[2] + R.z * a + T.z * b);
        nor.push(N.x, N.y, N.z);
      }
      cut.add(
        rawGeo(pos, nor, [0, 1, 2, 0, 2, 3], [cell[0], cell[1], cell[2], cell[1], cell[2], cell[3], cell[0], cell[3]]),
        color,
        null,
        { keepUv: 1 },
      );
    };
    const pic = {};
    for (const [k, w, h] of [
      ['board', 1500, 412],
      ['cork', 1000, 334],
      ['rules', 290, 380],
      ['report', 270, 350],
      ['posture', 280, 360],
      ['motto', 300, 210],
      ['table', 330, 240],
      ['clock', 160, 160],
      ['keys', 250, 84],
      ['rainbow', 250, 84],
      ['pc', 90, 220],
      ['book', 110, 150],
      ['snack', 120, 150],
      ['server', 170, 384],
      ['exit', 170, 60],
      ['fire', 130, 50],
      ['doorWin', 90, 150],
      ['attend', 130, 170],
      ['air', 256, 256],
    ])
      pic[k] = sheet.put(w, h, PICTURES[k]);

    /* 벽: 구석으로 갈수록 살짝 어둡게 */
    const span = (a, b, step) => {
      const n = Math.max(1, Math.round((b - a) / step));
      return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    };
    const plane = (us, vs, at, nrm, color) => {
      const pos = [],
        nor = [],
        idx = [],
        n = us.length,
        cols = [];
      vs.forEach((v, j) =>
        us.forEach((u, i) => {
          pos.push(...at(u, v));
          nor.push(...nrm);
          cols.push(color(u, v));
          if (i && j) {
            const a = (j - 1) * n + i - 1;
            idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
          }
        }),
      );
      let k = 0;
      const p = V3(pos[0], pos[1], pos[2]),
        q = V3(pos[3], pos[4], pos[5]).sub(p),
        r = V3(pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]).sub(p);
      if (q.cross(r).dot(V3(...nrm)) < 0)
        for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      wall.add(rawGeo(pos, nor, idx), () => cols[k++]);
    };
    const CREAM = '#f7ecd4',
      MINT = '#a9d3c6',
      shadeAt = (u, y, half) =>
        1 - 0.17 * Math.exp(-(half - Math.abs(u)) / 0.45) - 0.13 * Math.exp(-(H - y) / 0.4) - 0.16 * Math.exp(-y / 0.3);
    const face = (u0, u1, y0, y1, half, at, nrm) => {
      const paint = c => (u, y) => rgb(c).map(v => v * shadeAt(u, y, half)),
        us = span(u0, u1, 0.45);
      if (y0 < 1)
        plane(
          us,
          [0, 0.1, 0.25, 0.5, 1].filter(y => y >= y0 && y <= y1),
          at,
          nrm,
          paint(MINT),
        );
      if (y1 > 1)
        plane(
          us,
          [Math.max(1, y0), ...[1.4, 1.8, 2.2, 2.5, 2.7, 2.85].filter(y => y > y0 + 0.02 && y < y1 - 0.02), y1],
          at,
          nrm,
          paint(CREAM),
        );
    };
    const L = (u, y) => [-X, y, u],
      Rt = (u, y) => [X, y, u],
      F = (u, y) => [u, y, -Zr],
      Bk = (u, y) => [u, y, Zr];
    face(-X, X, 0, H, X, F, [0, 0, 1]);
    face(-X, X, 0, H, X, Bk, [0, 0, -1]);
    face(-Zr, Zr, 0, H, Zr, Rt, [-1, 0, 0]);
    const WZ = [-3.6, 0, 3.6],
      WW = 1.2,
      Y0 = 1.06,
      Y1 = 2.52; // 창문 세 개
    face(-Zr, Zr, 0, Y0 + 0.01, Zr, L, [1, 0, 0]);
    face(-Zr, Zr, Y1 - 0.01, H, Zr, L, [1, 0, 0]);
    [-Zr, ...WZ.flatMap(z => [z - WW, z + WW]), Zr].forEach((z, i, a) => {
      if (i % 2 === 0) face(z, a[i + 1], Y0, Y1, Zr, L, [1, 0, 0]);
    });

    /* 걸레받이와 띠 */
    for (const [w, d, x, z] of [
      [2 * X, 0.03, 0, -Zr],
      [2 * X, 0.03, 0, Zr],
      [0.03, 2 * Zr, -X, 0],
      [0.03, 2 * Zr, X, 0],
    ]) {
      wall.add(rbox(w, 0.12, d, 0.008), '#9a7350', [x, 0.06, z]);
      wall.add(rbox(w, 0.035, d * 0.9, 0.008), '#7fb5a6', [x, 1.0, z]);
    }

    /* 창문과 커튼, 바깥 */
    for (const z of WZ) {
      const W = '#ffffff';
      solid.add(rbox(0.26, 0.05, 2 * WW + 0.16, 0.015), W, [-6.93, Y0 - 0.02, z]);
      for (const y of [Y0 + 0.03, Y1 - 0.02]) solid.add(rbox(0.1, 0.06, 2 * WW + 0.04, 0.012), W, [-7.0, y, z]);
      for (const k of [-1, 0, 1]) solid.add(rbox(0.09, Y1 - Y0, 0.06, 0.012), W, [-7.0, (Y0 + Y1) / 2, z + k * WW]);
      solid.add(rbox(0.05, 0.035, 2 * WW, 0.01), W, [-7.0, Y0 + 0.98, z], { line: 0.6 });
      for (let i = 0; i < 9; i++)
        solid.add(rbox(0.1, 0.52, 0.1, 0.03), '#f3f5f9', [-6.88, 0.42, z - 0.52 + i * 0.13], { line: 0.55 }); // 라디에이터
      for (const s of [-1, 1]) {
        const n = 22,
          pos = [],
          idx = [];
        for (let j = 0; j < 4; j++)
          for (let i = 0; i <= n; i++) {
            const u = i / n,
              v = j / 3,
              w = 0.36 * (1 - 0.35 * Math.sin(v * PI) * (v > 0.5 ? 1 : 0.7));
            pos.push(-6.86 + 0.035 * Math.sin(u * PI * 9), 2.7 - v * 1.86, z + s * (WW + 0.2 - 0.0 - u * w));
            if (i && j) {
              const a = (j - 1) * (n + 1) + i - 1,
                b = a + n + 1;
              idx.push(...(s > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
            }
          }
        solid.add(rawGeo(pos, null, idx), '#9fd0ea', null, { line: 0.7 });
        solid.add(rbox(0.09, 0.05, 0.27, 0.02), '#ffd166', [-6.855, 1.62, z + s * (WW + 0.075)], { line: 0.7 });
      }
      solid.add(rbox(0.03, 0.03, 2 * WW + 0.6, 0.012), '#c9ced8', [-6.86, 2.72, z]);
    }
    const sky = canvasTex(1024, 512, (g, w, h) => {
      const a = g.createLinearGradient(0, 0, 0, h);
      a.addColorStop(0, '#57b4f5');
      a.addColorStop(0.62, '#c9ecff');
      a.addColorStop(1, '#eafaff');
      g.fillStyle = a;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (const [x, y, s] of [
        [130, 120, 1.1],
        [430, 70, 0.8],
        [660, 150, 1.25],
        [910, 90, 0.9],
      ]) {
        for (const [dx, dy, r] of [
          [0, 0, 40],
          [44, 8, 32],
          [-44, 10, 30],
          [20, -22, 30],
          [82, 16, 20],
        ]) {
          g.beginPath();
          g.arc(x + dx * s, y + dy * s, r * s, 0, 7);
          g.fill();
        }
      }
      for (let i = 0; i < 9; i++) {
        const x = i * 122 - 20,
          bh = 120 + ((i * 53) % 90);
        g.fillStyle = i % 2 ? '#b9cfe0' : '#a9c1d6';
        g.fillRect(x, 430 - bh, 88, bh);
        g.fillStyle = 'rgba(255,255,255,.65)';
        for (let r = 0; r < bh / 22 - 1; r++) for (let c = 0; c < 4; c++) g.fillRect(x + 10 + c * 19, 440 - bh + r * 22, 11, 11);
      }
      for (let i = 0; i < 26; i++) {
        g.fillStyle = ['#4fae62', '#3f9a56', '#63bf6d'][i % 3];
        g.beginPath();
        g.arc(i * 42, 432 + ((i * 37) % 22), 38 + ((i * 13) % 18), 0, 7);
        g.fill();
      }
      g.fillStyle = '#e2c48f';
      g.fillRect(0, 462, w, 60);
    });
    const out = new Mold(),
      OP = [
        [-13, -1.6, 13],
        [-13, -1.6, -13],
        [-13, 7.4, -13],
        [-13, 7.4, 13],
      ];
    out.add(
      rawGeo(OP.flat(), [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], [0, 1, 2, 0, 2, 3], [0, 0, 1, 0, 1, 1, 0, 1]),
      '#ffffff',
      null,
      { keepUv: 1 },
    );

    /* 앞: 칠판, 시계, 교탁 */
    const wood = '#e3b47c',
      brown = '#a8794d',
      dark = '#262a35',
      metal = '#aab3c2';
    solid.add(rbox(6.24, 1.86, 0.06, 0.025), '#b4bdcb', [0, 1.76, -6.46]);
    card(pic.board, [0, 1.77, -6.425], [1, 0, 0], [0, 1, 0], 6.02, 1.652);
    solid.add(rbox(6.0, 0.04, 0.13, 0.015), '#c9d0db', [0, 0.84, -6.4]);
    ['#e0322b', '#2746a8', '#26324f', '#2f9e6b'].forEach((c, i) =>
      solid.add(cyl(0.013, 0.013, 0.14, 8), c, [-0.5 + i * 0.2, 0.875, -6.4], { turn: [0, 0, PI / 2], line: 0.5 }),
    );
    solid.add(rbox(0.18, 0.05, 0.07, 0.015), '#3b4a6b', [0.7, 0.885, -6.4], { line: 0.6 });
    solid.add(ringGeo(0.225, 0.028, 30, 8), '#26324f', [0, 2.84 - 0.02, -6.44], { turn: [PI / 2, 0, 0] });
    card(pic.clock, [0, 2.82, -6.435], [1, 0, 0], [0, 1, 0], 0.42, 0.42);
    for (const s of [-1, 1]) solid.add(rbox(0.24, 0.36, 0.2, 0.03), dark, [s * 3.55, 2.62, -6.36]);
    solid.add(rbox(1.14, 0.82, 0.05, 0.02), brown, [-5.0, 2.02, -6.46]);
    card(pic.motto, [-5.0, 2.02, -6.43], [1, 0, 0], [0, 1, 0], 1.02, 0.714);
    card(pic.rules, [4.62, 1.92, -6.47], [1, 0, 0], [0, 1, 0], 0.86, 1.127);
    solid.add(rbox(2.25, 0.05, 0.82, 0.02), wood, [0, 0.83, -4.9]);
    solid.add(rbox(2.1, 0.79, 0.66, 0.02), brown, [0, 0.41, -4.92]);
    solid.add(rbox(1.7, 0.5, 0.02, 0.008), '#c4935f', [0, 0.44, -4.58], { line: 0.6 });
    solid.add(rbox(0.72, 0.46, 0.045, 0.014), dark, [0.55, 1.12, -4.92], { turn: [0, 0.1, 0] });
    solid.add(rbox(0.07, 0.14, 0.04), dark, [0.55, 0.88, -4.94]);
    solid.add(rbox(0.26, 0.02, 0.18, 0.008), dark, [0.55, 0.862, -4.94]);
    solid.add(rbox(0.26, 0.035, 0.34, 0.01), '#1e6b52', [-0.45, 0.872, -4.78], { turn: [0, 0.25, 0], line: 0.7 });
    card(pic.attend, [-0.45, 0.8915, -4.78], [-0.969, 0, 0.247], [0.247, 0, 0.969], 0.25, 0.33);
    solid.add(
      lathe(
        [
          [0.0001, 0],
          [0.036, 0],
          [0.042, 0.01],
          [0.042, 0.1],
          [0.036, 0.1],
          [0.034, 0.02],
          [0.0001, 0.02],
        ],
        16,
      ),
      '#ff8a5c',
      [-0.05, 0.855, -4.72],
      { line: 0.7 },
    );
    solid.add(ringGeo(0.026, 0.007, 12, 6), '#ff8a5c', [-0.105, 0.905, -4.72], { turn: [PI / 2, 0, 0], line: 0.5 });
    solid.add(ball(14), '#e8352e', [-0.82, 0.9, -4.74], { size: [0.05, 0.046, 0.05], line: 0.8 });
    solid.add(
      tube(
        [
          [0, 0, 0],
          [0.008, 0.03, 0],
        ],
        [0.005, 0.004],
        5,
        3,
      ),
      '#6b4423',
      [-0.82, 0.935, -4.74],
      { line: 0.4 },
    );

    /* 화분, 책, 사물함 위 물건 */
    const plant = (x, y, z, k = 1) => {
      solid.add(
        lathe(
          [
            [0.0001, 0],
            [0.075, 0],
            [0.085, 0.01],
            [0.11, 0.17],
            [0.125, 0.175],
            [0.122, 0.21],
            [0.1, 0.21],
            [0.0001, 0.19],
          ],
          18,
        ),
        '#e58c5b',
        [x, y, z],
        { size: [k, k, k] },
      );
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          r = 0.05 + (i % 4) * 0.025,
          h = 0.34 + ((i * 7) % 5) * 0.05;
        solid.add(
          tube(
            [
              [0, 0.17, 0],
              [Math.sin(a) * r, h * 0.75, Math.cos(a) * r],
              [Math.sin(a) * r * 3.2, h + 0.03, Math.cos(a) * r * 3.2],
            ],
            [0.008, 0.034, 0.003],
            6,
            7,
          ),
          i % 3 ? '#3fa65a' : '#6fc46a',
          [x, y, z],
          { size: [k, k, k], line: 0.7 },
        );
      }
    };
    const books = (x, y, z, turn = 0) =>
      ['#e0473d', '#2f6fd0', '#ffcc40', '#3fa65a'].forEach((c, i) =>
        solid.add(rbox(0.24 - i * 0.012, 0.045, 0.32 - i * 0.014, 0.008), c, [x, y + 0.023 + i * 0.046, z], {
          turn: [0, turn + ((i * 1.7) % 0.5) - 0.2, 0],
          line: 0.7,
        }),
      );
    plant(-0.98, 0.855, -5.06, 0.8);
    plant(-6.45, 0, -5.9, 1.9);
    plant(-6.45, 0, 6.0, 1.9);
    // 사물함
    const LK = ['#f2c879', '#8ccfc0', '#f2a08a', '#9cc3ea'];
    solid.add(rbox(10.5, 1.16, 0.42, 0.02), '#f4efe2', [-1.1, 0.6, 6.27]);
    for (let i = 0; i < 26; i++) {
      const x = -5.9 + (i % 13) * 0.8,
        y = i < 13 ? 0.34 : 0.88;
      solid.add(rbox(0.75, 0.5, 0.03, 0.012), LK[(i * 3 + ((i / 13) | 0) * 2) % 4], [x, y, 6.055], { line: 0.7 });
      solid.add(rbox(0.03, 0.1, 0.03, 0.01), '#ffffff', [x - 0.29, y, 6.03], { line: 0.5 });
      solid.add(rbox(0.16, 0.06, 0.012, 0.004), '#ffffff', [x + 0.0, y + 0.15, 6.038], { line: 0.35 });
    }
    books(-5.2, 1.18, 6.24, 0.3);
    plant(-4.3, 1.18, 6.26, 0.85);
    plant(3.4, 1.18, 6.26, 0.85);
    solid.add(
      ball(20),
      v => (Math.sin(v.x * 5 + 1) * Math.cos(v.y * 4) + Math.sin(v.z * 6 + v.y * 3) * 0.7 > 0.35 ? '#5fbf6a' : '#3f8fe0'),
      [2.45, 1.42, 6.24],
      { size: [0.15, 0.15, 0.15] },
    );
    solid.add(cyl(0.09, 0.03, 0.09, 14), '#8a5a32', [2.45, 1.215, 6.24]);
    solid.add(
      lathe(
        [
          [0.0001, 0],
          [0.07, 0],
          [0.07, 0.05],
          [0.025, 0.07],
          [0.022, 0.13],
          [0.075, 0.19],
          [0.095, 0.3],
          [0.085, 0.3],
          [0.0001, 0.2],
        ],
        18,
      ),
      '#ffc93c',
      [1.75, 1.18, 6.24],
    );
    for (const s of [-1, 1])
      solid.add(ringGeo(0.036, 0.01, 12, 6), '#ffc93c', [1.75 + s * 0.11, 1.425, 6.24], { turn: [PI / 2, 0, 0], line: 0.7 });
    solid.add(rbox(0.5, 0.32, 0.36, 0.015), '#d8a467', [-3.4, 1.34, 6.25], { turn: [0, 0.12, 0] });
    solid.add(rbox(0.1, 0.325, 0.365, 0.01), '#f0d9a8', [-3.4, 1.34, 6.25], { turn: [0, 0.12, 0], line: 0 });
    // 게시판과 벽보
    solid.add(rbox(3.72, 1.32, 0.05, 0.02), brown, [-0.9, 2.18, 6.46]);
    card(pic.cork, [-0.9, 2.18, 6.43], [-1, 0, 0], [0, 1, 0], 3.58, 1.196);
    card(pic.report, [-3.75, 2.12, 6.47], [-1, 0, 0], [0, 1, 0], 0.88, 1.14);
    card(pic.posture, [1.85, 2.15, 6.47], [-1, 0, 0], [0, 1, 0], 0.84, 1.08);
    card(pic.rules, [3.55, 2.13, 6.47], [-1, 0, 0], [0, 1, 0], 0.84, 1.1);

    /* 오른쪽: 문, 시간표, 서버, 프린터 */
    const D = 4.8;
    solid.add(rbox(0.1, 2.24, 1.34, 0.02), '#fff6e4', [6.98, 1.12, D]);
    solid.add(rbox(0.09, 2.1, 1.14, 0.015), '#c78f56', [6.955, 1.06, D]);
    solid.add(rbox(0.05, 0.72, 0.62, 0.012), '#ffffff', [6.92, 1.56, D], { line: 0.7 });
    card(pic.doorWin, [6.89, 1.56, D], [0, 0, 1], [0, 1, 0], 0.52, 0.62);
    solid.add(rbox(0.05, 0.22, 0.05, 0.02), metal, [6.88, 1.02, D - 0.42]);
    card(pic.exit, [6.93, 2.42, D], [0, 0, 1], [0, 1, 0], 0.62, 0.22);
    solid.add(rbox(0.05, 1.02, 1.36, 0.02), '#5b6b8c', [6.98, 1.85, 1.4]);
    card(pic.table, [6.95, 1.85, 1.4], [0, 0, 1], [0, 1, 0], 1.25, 0.91);
    card(pic.report, [6.985, 1.95, -1.3], [0, 0, 1], [0, 1, 0], 0.86, 1.115);
    card(pic.posture, [6.985, 1.95, -2.7], [0, 0, 1], [0, 1, 0], 0.84, 1.08);
    solid.add(cyl(0.085, 0.085, 0.42, 16, 0.03), '#e8352e', [6.82, 0.26, 3.35]);
    solid.add(rbox(0.05, 0.1, 0.05, 0.015), dark, [6.82, 0.52, 3.35]);
    solid.add(
      tube(
        [
          [6.8, 0.52, 3.35],
          [6.7, 0.5, 3.37],
          [6.7, 0.3, 3.4],
        ],
        [0.012, 0.016],
        6,
        8,
      ),
      dark,
      null,
      { line: 0.6 },
    );
    card(pic.fire, [6.985, 0.98, 3.35], [0, 0, 1], [0, 1, 0], 0.42, 0.16);
    solid.add(rbox(0.72, 2.0, 0.72, 0.03), '#4a556e', [6.6, 1.0, -6.08]);
    card(pic.server, [6.235, 1.05, -6.08], [0, 0, 1], [0, 1, 0], 0.6, 1.72);
    solid.add(rbox(0.72, 0.72, 1.0, 0.02), wood, [6.6, 0.36, -4.9]);
    solid.add(rbox(0.5, 0.3, 0.52, 0.04), '#eef1f6', [6.62, 0.88, -4.9]);
    solid.add(rbox(0.3, 0.02, 0.32, 0.008), '#ffffff', [6.34, 0.83, -4.9], { turn: [0, 0, 0.15] });
    solid.add(rbox(0.06, 0.05, 0.2, 0.015), '#4a90ff', [6.38, 1.0, -4.9], { line: 0.6 });
    for (const [x, c] of [
      [4.75, '#3f8fe0'],
      [5.25, '#5fbf6a'],
      [5.75, '#ffcc40'],
    ]) {
      solid.add(cyl(0.17, 0.2, 0.52, 18, 0.02), c, [x, 0.27, 6.18]);
      solid.add(cyl(0.21, 0.21, 0.05, 18, 0.015), '#f4f6fa', [x, 0.55, 6.18]);
    }
    solid.add(rbox(0.75, 1.95, 0.5, 0.02), '#d7dfe8', [6.58, 0.98, 6.22]);
    solid.add(rbox(0.012, 1.8, 0.012, 0.004), '#9aa6b8', [6.58, 0.98, 5.965], { line: 0.5 });
    for (const s of [-1, 1]) solid.add(rbox(0.02, 0.16, 0.03, 0.008), metal, [6.58 + s * 0.06, 1.05, 5.955], { line: 0.6 });

    /* 천장: 등, 에어컨, 빔 프로젝터 */
    for (const x of [-3, 3])
      for (const z of [-3.7, 0, 3.7]) {
        solid.add(rbox(0.38, 0.06, 1.75, 0.02), '#ffffff', [x, 2.965, z], { line: 0.7 });
        glow.add(rbox(0.28, 0.02, 1.62, 0.008), '#fffdf2', [x, 2.93, z]);
      }
    solid.add(rbox(1.0, 0.05, 1.0, 0.02), '#f4f6fa', [0, 2.975, 1.6]);
    card(pic.air, [0, 2.947, 1.6], [1, 0, 0], [0, 0, 1], 0.94, 0.94);
    solid.add(cyl(0.02, 0.02, 0.24, 8), metal, [0, 2.88, -2.9]);
    solid.add(rbox(0.38, 0.13, 0.32, 0.03), '#f4f6fa', [0, 2.72, -2.9]);
    solid.add(cyl(0.045, 0.045, 0.04, 14), '#3b4a6b', [0.08, 2.72, -3.07], { turn: [PI / 2, 0, 0] });

    /* 자리 열두 개 */
    const PADS = ['#ff8a8a', '#8fb8ff', '#ffd166', '#8ee0b8', '#c9a6ff'],
      BAGS = ['#e0473d', '#2f6fd0', '#3fa65a', '#ffb52e', '#8a5fd0', '#26324f'];
    seats.forEach((s, i) => {
      const f = new Matrix4().makeTranslation(s.x, 0, s.z);
      solid.frame = f;
      cut.frame = f;
      const at = (x, y, z) => [x, y, z];
      solid.add(rbox(1.18, 0.045, 0.64, 0.016), wood, at(0, 0.765, -0.62));
      for (const k of [-1, 1]) solid.add(rbox(0.04, 0.74, 0.54, 0.012), brown, at(k * 0.54, 0.372, -0.63));
      solid.add(rbox(1.06, 0.36, 0.025, 0.008), brown, at(0, 0.53, -0.89));
      solid.add(rbox(0.72, 0.47, 0.04, 0.016), dark, at(0, 1.065, -0.842));
      solid.add(rbox(0.46, 0.28, 0.05, 0.02), dark, at(0, 1.06, -0.878));
      solid.add(rbox(0.08, 0.14, 0.03, 0.01), dark, at(0, 0.85, -0.875));
      solid.add(rbox(0.28, 0.016, 0.19, 0.007), dark, at(0, 0.796, -0.845));
      solid.add(rbox(0.012, 0.006, 0.006, 0.002), '#4de08a', at(0.32, 0.838, -0.82), { line: 0 });
      const label = sheet.put(64, 64, g => {
        g.fillStyle = '#ffcc40';
        g.beginPath();
        g.arc(32, 32, 31, 0, 7);
        g.fill();
        say(g, String(i + 1), 32, 34, 40, '#1f2540');
      });
      card(label, at(0, 1.065, -0.9045), [-1, 0, 0], [0, 1, 0], 0.18, 0.18);
      const gamer = LOOKS[i].hair === 'headset';
      solid.add(rbox(0.44, 0.02, 0.15, 0.007), gamer ? '#1a1c26' : '#2b2f3b', at(0, 0.799, -0.455), { line: 0.7 });
      card(gamer ? pic.rainbow : pic.keys, at(0, 0.8095, -0.455), [1, 0, 0], [0, 0, -1], 0.42, 0.135);
      solid.add(rbox(0.23, 0.005, 0.2, 0.002), PADS[(i * 3) % 5], at(0.35, 0.79, -0.455), { line: 0.5 });
      solid.add(ball(12), gamer ? '#1a1c26' : '#f4f6fa', at(0.27, 0.8, -0.445), { size: [0.03, 0.022, 0.048], line: 0.7 });
      solid.add(rbox(0.18, 0.4, 0.42, 0.015), '#333845', at(0.4, 0.205, -0.66));
      card(pic.pc, at(0.4, 0.205, -0.4465), [1, 0, 0], [0, 1, 0], 0.16, 0.38);
      // 책가방
      const bag = BAGS[(i * 5) % 6],
        bx = i % 4 < 2 ? -0.46 : -0.44;
      solid.add(rbox(0.17, 0.36, 0.28, 0.07), bag, at(bx, 0.185, -0.03));
      solid.add(rbox(0.06, 0.17, 0.21, 0.03), blend(bag, '#ffffff', 0.22), at(bx - 0.08, 0.13, -0.03), { line: 0.7 });
      solid.add(ringGeo(0.03, 0.009, 10, 5), '#26324f', at(bx, 0.375, -0.03), { turn: [PI / 2, 0, 0], line: 0.5 });
      // 책상 위 소품
      const can = (x, z, c) => {
        solid.add(cyl(0.031, 0.031, 0.115, 14, 0.008), c, at(x, 0.846, z), { line: 0.7 });
        solid.add(cyl(0.024, 0.024, 0.006, 12, 0.002), '#e6ebf2', at(x, 0.906, z), { line: 0.3 });
      };
      const bottle = (x, z, c) => {
        solid.add(
          lathe(
            [
              [0.0001, 0],
              [0.034, 0],
              [0.037, 0.01],
              [0.037, 0.14],
              [0.018, 0.175],
              [0.018, 0.19],
            ],
            14,
          ),
          c,
          at(x, 0.788, z),
          { line: 0.7 },
        );
        solid.add(cyl(0.021, 0.021, 0.028, 12, 0.005), '#ffffff', at(x, 0.99, z), { line: 0.6 });
      };
      const note = (x, z, r) => {
        solid.add(rbox(0.19, 0.022, 0.26, 0.006), '#2f6fd0', at(x, 0.8, z), { turn: [0, r, 0], line: 0.7 });
        card(pic.book, at(x, 0.8118, z), [Math.cos(r), 0, -Math.sin(r)], [-Math.sin(r), 0, -Math.cos(r)], 0.185, 0.25);
      };
      const snack = (x, z, r) => {
        solid.add(rbox(0.17, 0.22, 0.07, 0.034), '#ff4b3e', at(x, 0.895, z), { turn: [-0.12, r, 0], line: 0.8 });
        card(
          pic.snack,
          at(x + 0.036 * Math.sin(r), 0.9, z + 0.036 * Math.cos(r) + 0.003),
          [Math.cos(r), 0, -Math.sin(r)],
          [0, 1, -0.12],
          0.13,
          0.165,
        );
      };
      const pen = (x, z, c) => {
        solid.add(cyl(0.035, 0.035, 0.09, 12, 0.006), c, at(x, 0.833, z), { line: 0.7 });
        [
          ['#ffcc40', 0.12],
          ['#e0473d', -0.15],
          ['#3fa65a', 0.02],
        ].forEach(([p, t], k) =>
          solid.add(cyl(0.006, 0.006, 0.12, 6, 0.002), p, at(x + (k - 1) * 0.014, 0.905, z), { turn: [t, 0, -t], line: 0.35 }),
        );
      };
      const bear = (x, z) => {
        const c = '#c98d57';
        solid.add(ball(12), c, at(x, 0.838, z), { size: [0.052, 0.052, 0.046], line: 0.8 });
        solid.add(ball(12), c, at(x, 0.915, z), { size: [0.046, 0.042, 0.042], line: 0.8 });
        for (const k of [-1, 1]) solid.add(ball(8), c, at(x + k * 0.036, 0.95, z), { size: [0.018, 0.018, 0.012], line: 0.7 });
        solid.add(ball(8), '#f5dcb8', at(x, 0.905, z + 0.036), { size: [0.02, 0.016, 0.014], line: 0 });
      };
      const cactus = (x, z) => {
        solid.add(
          lathe(
            [
              [0.0001, 0],
              [0.036, 0],
              [0.046, 0.07],
              [0.0001, 0.065],
            ],
            14,
          ),
          '#ff8a5c',
          at(x, 0.788, z),
          { line: 0.7 },
        );
        solid.add(ball(12), '#4fae62', at(x, 0.905, z), { size: [0.034, 0.058, 0.034], line: 0.8 });
        solid.add(ball(8), '#ff7da0', at(x, 0.968, z), { size: [0.014, 0.012, 0.014], line: 0.5 });
      };
      [
        () => {
          note(-0.4, -0.52, 0.2);
          pen(0.49, -0.8, '#8fb8ff');
        },
        () => {
          bottle(-0.47, -0.72, '#ff9ab5');
          note(-0.4, -0.45, -0.15);
        },
        () => {
          can(-0.46, -0.62, '#3dc6ff');
          pen(-0.48, -0.8, '#ffcc40');
        },
        () => {
          bear(-0.47, -0.76);
          note(-0.4, -0.48, 0.1);
        },
        () => {
          bottle(0.49, -0.78, '#8ee0d0');
          note(-0.4, -0.5, -0.2);
        },
        () => {
          snack(-0.45, -0.68, 0.35);
          can(0.5, -0.76, '#ff8a2b');
        },
        () => {
          bear(-0.47, -0.72);
          pen(0.49, -0.8, '#ff9ab5');
        },
        () => {
          note(-0.4, -0.5, 0.12);
          solid.add(rbox(0.19, 0.022, 0.26, 0.006), '#ffcc40', at(-0.4, 0.824, -0.52), { turn: [0, -0.2, 0], line: 0.7 });
        },
        () => {
          can(-0.45, -0.7, '#7dff5c');
          can(-0.37, -0.76, '#7dff5c');
          snack(0.47, -0.76, -0.4);
        },
        () => {
          bottle(-0.47, -0.74, '#c9a6ff');
          cactus(0.5, -0.8);
        },
        () => {
          note(-0.4, -0.52, -0.1);
          can(0.5, -0.78, '#e0473d');
        },
        () => {
          cactus(-0.48, -0.78);
          note(-0.4, -0.48, 0.15);
        },
      ][i]();
    });
    solid.frame = new Matrix4();
    cut.frame = new Matrix4();

    /* 바닥과 천장 */
    const floorTex = canvasTex(
      1024,
      1024,
      (g, w) => {
        for (let r = 0; r < 4; r++)
          for (let c = 0; c < 4; c++) {
            const k = [0, 7, 3, 10, 5, 1, 8, 2][(r * 5 + c * 3) % 8];
            g.fillStyle = `rgb(${160 + k},${175 + k},${188 + k})`;
            g.fillRect(c * 256, r * 256, 256, 256);
          }
        for (let i = 0; i < 2600; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,.20)' : 'rgba(70,90,120,.13)';
          g.fillRect((i * 389.7) % w, (i * 211.3) % w, 3 + (i % 4), 2 + (i % 3));
        }
        g.strokeStyle = 'rgba(80,100,128,.55)';
        g.lineWidth = 5;
        for (let i = 0; i <= 4; i++) {
          g.beginPath();
          g.moveTo(i * 256, 0);
          g.lineTo(i * 256, w);
          g.moveTo(0, i * 256);
          g.lineTo(w, i * 256);
          g.stroke();
        }
      },
      { repeat: 1, aniso: 8 },
    );
    const ceilTex = canvasTex(
      512,
      512,
      (g, w) => {
        paper(g, w, w, '#fbf8f0');
        g.fillStyle = 'rgba(150,140,120,.20)';
        for (let i = 0; i < 700; i++) g.fillRect((i * 97.7) % w, (i * 53.9) % w, 3, 3);
        g.strokeStyle = '#d3cdbf';
        g.lineWidth = 6;
        for (const k of [0, 256, 512]) {
          g.beginPath();
          g.moveTo(k, 0);
          g.lineTo(k, w);
          g.moveTo(0, k);
          g.lineTo(w, k);
          g.stroke();
        }
      },
      { repeat: 1 },
    );
    const ao = canvasTex(560, 520, (g, w, h) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      const p = (x, z, a, b, blur, k) => {
        g.save();
        g.shadowColor = `rgba(20,24,50,${k})`;
        g.shadowBlur = blur;
        g.shadowOffsetX = 2000;
        g.fillStyle = '#000';
        g.fillRect((x - a / 2 + X) * 40 - 2000, (z - b / 2 + Zr) * 40, a * 40, b * 40);
        g.restore();
      };
      for (const s of seats) {
        p(s.x, s.z - 0.62, 1.1, 0.5, 26, 0.62);
        p(s.x, s.z, 0.45, 0.45, 20, 0.5);
        p(s.x - 0.45, s.z, 0.16, 0.28, 12, 0.5);
      }
      p(0, -4.9, 2.1, 0.7, 28, 0.6);
      p(-1.1, 6.3, 10.5, 0.45, 26, 0.55);
      p(6.6, -5.4, 0.7, 2, 26, 0.5);
      p(5.25, 6.2, 1.4, 0.4, 20, 0.45);
      p(6.55, 6.2, 0.7, 0.5, 20, 0.45);
      p(-6.45, -5.9, 0.35, 0.35, 16, 0.5);
      p(-6.45, 6, 0.35, 0.35, 16, 0.5);
      p(0, -6.6, 14, 0.2, 30, 0.35);
      p(0, 6.6, 14, 0.2, 30, 0.35);
      p(-7.1, 0, 0.2, 13, 30, 0.35);
      p(7.1, 0, 0.2, 13, 30, 0.35);
    });
    const sheetGeo = (y, up, k) => {
      const s = new Mold(),
        n = [0, up, 0];
      s.line = 0;
      s.add(
        rawGeo(
          [-X, y, Zr, X, y, Zr, X, y, -Zr, -X, y, -Zr],
          [...n, ...n, ...n, ...n],
          up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2],
          [0, 0, (2 * X) / k, 0, (2 * X) / k, (2 * Zr) / k, 0, (2 * Zr) / k],
        ),
        '#ffffff',
        null,
        { keepUv: 1 },
      );
      return s.build();
    };

    /* 창으로 들어오는 빛줄기 */
    const beam = new Mold(),
      S = U.uSun.value,
      N = 7;
    for (const z of WZ)
      for (const [a, b] of [
        [
          [Y1, -1],
          [Y1, 0],
        ],
        [
          [Y1, 0],
          [Y1, 1],
        ],
        [
          [Y0, -1],
          [Y0, 1],
        ],
        [
          [Y0, -1],
          [Y1, -1],
        ],
        [
          [Y0, 0],
          [Y1, 0],
        ],
        [
          [Y0, 1],
          [Y1, 1],
        ],
      ]) {
        const pos = [],
          idx = [],
          al = [];
        for (let i = 0; i <= N; i++)
          for (const [y, k] of [a, b]) {
            const t = ((i / N) * y) / S.y;
            pos.push(-X - S.x * t, y - S.y * t + 0.01, z + k * WW - S.z * t);
            al.push(0.105 * (1 - i / N) ** 1.4);
            if (i && k === b[1] && y === b[0]) {
              const q = i * 2;
              idx.push(q - 2, q - 1, q, q - 1, q + 1, q);
            }
          }
        const base = beam.pos.length / 3;
        beam.add(
          rawGeo(
            pos,
            pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
            idx,
          ),
          '#ffe9b8',
        );
        al.forEach((v, i) => {
          beam.tint[(base + i) * 4 + 3] = v * 255;
        });
      }
    return {
      wall: wall.build(),
      solid: solid.build(),
      cut: cut.build(),
      glow: glow.build(),
      out: out.build(),
      sky,
      beam: beam.build(),
      floor: sheetGeo(0, 1, 2.4),
      ceil: sheetGeo(H, -1, 1.2),
      floorTex,
      ceilTex,
      ao,
      sheet: (() => {
        const t = new THREE.CanvasTexture(sheet.c);
        t.premultiplyAlpha = true;
        t.anisotropy = 8;
        return t;
      })(),
      count: solid.pos.length / 3,
    };
  }

  /* 걸어 다닐 때 부딪히는 곳: [x0, x1, z0, z1] */
  const WALLS = [
    ...seats.map(s => [s.x - 0.6, s.x + 0.6, s.z - 1.025, s.z + 0.325]),
    [-1.12, 1.12, -5.32, -4.48],
    [-6.36, 4.16, 6.05, 7],
    [4.5, 6, 5.96, 7],
    [6.2, 7, 5.95, 7],
    [6.22, 7, -7, -4.38],
    [-6.72, -6.18, -6.2, -5.62],
    [-6.72, -6.18, 5.72, 6.3],
  ];

  /* ── 햇빛 그림자: 처음에 한 번만 구워 둔다 ── */
  function bakeSun(renderer, things) {
    const cam = new THREE.OrthographicCamera(-9.4, 9.4, 6.2, -6.2, 1, 40),
      scene = new THREE.Scene();
    const S = U.uSun.value;
    cam.position.set(0, 1.2, 0).addScaledVector(S, 20);
    cam.lookAt(0, 1.2, 0);
    cam.updateMatrixWorld();
    const depth = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: depth });
    for (const [geo, skin] of things)
      mesh(
        geo,
        new THREE.ShaderMaterial({
          defines: skin ? { SKIN: 1 } : {},
          uniforms: U,
          vertexShader: VERT,
          fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }',
          side: THREE.DoubleSide,
        }),
        scene,
      );
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    U.uShadowM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);
    return depth;
  }

  /* ── 모니터 열두 대 ── */
  const GLOW = {
    code: [0.1, 0.17, 0.42],
    tube: [0.75, 0.72, 0.78],
    busted: [1, 0.12, 0.08],
    flash: [1, 1, 1],
    game: [
      [0.35, 0.62, 1],
      [0.35, 0.75, 0.42],
      [0.45, 0.25, 0.95],
      [1, 0.42, 0.66],
      [1, 0.55, 0.2],
    ],
  };
  class Monitor {
    constructor(brain, scene) {
      this.b = brain;
      this.W = 416;
      this.H = 260;
      this.next = 0;
      this.kind = '';
      this.tex = canvasTex(this.W, this.H);
      this.g = this.tex.image.getContext('2d', { alpha: false });
      this.g.setTransform(this.W / 320, 0, 0, this.H / 200, 0, 0);
      const m = new Mold(),
        x = brain.x,
        z = brain.z - 0.8195,
        w = 0.325,
        y0 = 0.862,
        y1 = 1.268,
        d = 0.7885;
      m.add(
        rawGeo(
          [
            x - w,
            y0,
            z,
            x + w,
            y0,
            z,
            x + w,
            y1,
            z,
            x - w,
            y1,
            z,
            x - w,
            d,
            z + 0.04,
            x + w,
            d,
            z + 0.04,
            x + w * 1.06,
            d,
            z + 0.33,
            x - w * 1.06,
            d,
            z + 0.33,
          ],
          new Array(24).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)),
          [0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5],
          [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0.8, 0, 0.8],
        ),
        '#ffffff',
        null,
        { keepUv: 1 },
      );
      [255, 255, 255, 255, 96, 96, 0, 0].forEach((a, i) => {
        m.tint[i * 4] = i < 4 ? 255 : 0;
        m.tint[i * 4 + 3] = a;
      });
      // 화면은 그대로, 책상에 비친 빛은 더하기로
      this.mesh = mesh(
        m.build(),
        new THREE.ShaderMaterial({
          uniforms: { uMap: { value: this.tex } },
          transparent: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          vertexShader:
            'attribute vec4 tint; varying vec4 vC; varying vec2 vUv; void main(){ vC = tint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader:
            'uniform sampler2D uMap; varying vec4 vC; varying vec2 vUv; void main(){ vec3 c = texture2D(uMap, vUv).rgb; if (vC.r > .5) { vec2 q = abs(vUv - .5) * 2.; c *= 1. - .10 * pow(max(q.x, q.y), 6.); c += .035 * step(.0, sin((vUv.x + vUv.y * .5) * 5. - 1.2)); gl_FragColor = vec4(c, 1.); } else gl_FragColor = vec4(c * vC.a, 0.); }',
        }),
        scene,
        1,
      );
      this.mesh.frustumCulled = true;
      this.mesh.geometry.computeBoundingSphere();
    }
    show() {
      const b = this.b;
      return b.flash > 0
        ? 'flash'
        : b.state === 'caught'
          ? 'busted'
          : b.state === 'game'
            ? b.activity === 'youtube'
              ? 'tube'
              : 'game'
            : 'code';
    }
    draw(t) {
      const k = (this.kind = this.show());
      paintScreen(this.g, k, t, this.b.seed, this.b.gameType);
      this.tex.needsUpdate = true;
    }
  }

  /* ══════════════════════════════════════════════════════════════════
   8. 저장과 소리
   ══════════════════════════════════════════════════════════════════ */
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem('molcom.' + k);
        return v === null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem('molcom.' + k, JSON.stringify(v));
      } catch (e) {
        /* 저장이 막힌 곳에서는 그냥 넘어간다 */
      }
    },
  };

  const Sound = {
    ctx: null,
    buf: {},
    song: null,
    wantSong: false,
    muted: !!store.get('muted', false),
    async load() {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Off || !window.SOUND_DATA) return;
      const off = new Off(2, 1, 44100);
      for (const [name, b64] of Object.entries(window.SOUND_DATA)) {
        const raw = atob(b64),
          bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        try {
          this.buf[name] = await new Promise((ok, no) => {
            const p = off.decodeAudioData(bytes.buffer, ok, no);
            if (p && p.catch) p.catch(no);
          });
        } catch (e) {
          /* 이 소리만 빼고 진행 */
        }
        if (name === 'bgm' && this.wantSong) this.startSong();
      }
    },
    wake() {
      // 브라우저는 첫 클릭 뒤에만 소리를 허락한다
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        try {
          this.ctx = new C();
        } catch (e) {
          return;
        }
        this.out = this.ctx.createGain();
        this.out.gain.value = this.muted ? 0 : 1;
        const soft = this.ctx.createDynamicsCompressor();
        soft.threshold.value = -8;
        soft.ratio.value = 6;
        this.out.connect(soft);
        soft.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    },
    play(name, vol = 1, rate = 1) {
      if (!this.ctx || !this.buf[name]) return;
      const s = this.ctx.createBufferSource(),
        g = this.ctx.createGain();
      s.buffer = this.buf[name];
      s.playbackRate.value = rate;
      g.gain.value = vol;
      s.connect(g);
      g.connect(this.out);
      s.start();
      return s;
    },
    startSong() {
      this.stopSong(0.05);
      this.wantSong = true;
      if (!this.ctx || !this.buf.bgm) return;
      const s = this.ctx.createBufferSource(),
        g = this.ctx.createGain();
      s.buffer = this.buf.bgm;
      s.loop = true;
      s.loopStart = 0.15;
      s.loopEnd = 60.14732; // 이음새 없이 되풀이되는 구간
      g.gain.value = CFG.musicVolume;
      s.connect(g);
      g.connect(this.out);
      s.start(0, 0.15);
      this.song = { s, g };
    },
    stopSong(fade = 0.35) {
      this.wantSong = false;
      if (!this.song) return;
      const { s, g } = this.song,
        t = this.ctx.currentTime;
      this.song = null;
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + fade);
      s.stop(t + fade + 0.05);
    },
    beep(freq, dur, vol = 0.2, type = 'triangle') {
      if (!this.ctx) return;
      const t = this.ctx.currentTime,
        o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.out);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    step(run) {
      // 발소리: 뛰면 크게 난다
      if (!this.ctx) return;
      if (!this.noise) {
        this.noise = this.ctx.createBuffer(1, 4410, 44100);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < 4410; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 700);
      }
      const s = this.ctx.createBufferSource(),
        f = this.ctx.createBiquadFilter(),
        g = this.ctx.createGain();
      s.buffer = this.noise;
      s.playbackRate.value = rand(0.85, 1.15);
      f.type = 'lowpass';
      f.frequency.value = run ? 900 : 380;
      g.gain.value = run ? 0.75 : 0.16;
      s.connect(f);
      f.connect(g);
      g.connect(this.out);
      s.start();
    },
    mute(on) {
      this.muted = on;
      store.set('muted', on);
      if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02);
    },
    hold(on) {
      if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
    },
  };

  /* ══════════════════════════════════════════════════════════════════
   9. 무대 차리기
   ══════════════════════════════════════════════════════════════════ */
  const app = $('app'),
    canvas = $('view');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('loadMsg').textContent =
      '이 브라우저에서는 3D 화면을 켤 수 없어요. 크롬이나 엣지를 최신판으로 바꾸거나, 브라우저 설정에서 "하드웨어 가속"을 켠 뒤 다시 열어 주세요.';
    return;
  }
  renderer.autoClear = false;
  renderer.setClearColor(0x9fd2f2);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    $('loading').hidden = false;
    $('loadMsg').textContent = '화면이 멈췄어요. 새로고침(F5)을 눌러 주세요.';
  });

  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  cam.rotation.order = 'YXZ';
  const world = {
    students: [],
    teacher: { x: 0, z: 40, speed: 0 },
    tasks: [],
    after(sec, fn) {
      this.tasks.push([sec, fn]);
    },
    play: n => G.phase === 'playing' && Sound.play(n),
    toast: (s, c) => G.phase === 'playing' && toast(s, c),
  };
  const brains = (world.students = seats.map(s => new Brain(s.x, s.z, world)));
  const bodies = brains.map((b, i) => new Body(b, i));
  const room = buildRoom(),
    crowd = new Mold(true);
  LOOKS.forEach((look, i) => buildStudent(crowd, i, look));
  const folk = crowd.build();
  for (let i = 0; i < 40; i++) for (const o of bodies) o.update(1 / 30, i / 30, world.teacher);
  boneTex.needsUpdate = true;
  const shell = [[room.wall], [room.ceil], [room.solid]],
    sunRoom = bakeSun(renderer, shell),
    sunAll = bakeSun(renderer, [...shell, [folk, 1]]);

  mesh(room.out, flat({ map: room.sky }), scene, -2);
  mesh(room.wall, toon({ shadow: sunAll }), scene);
  mesh(room.floor, toon({ shadow: sunAll, map: room.floorTex, ao: room.ao }), scene);
  mesh(room.ceil, toon({ map: room.ceilTex }), scene);
  mesh(room.solid, toon({ shadow: sunAll }), scene);
  const inkRoom = mesh(room.solid, toon({ ink: 1 }), scene);
  mesh(room.cut, toon({ shadow: sunAll, map: room.sheet, cut: 1 }), scene);
  mesh(room.glow, flat(), scene);
  mesh(folk, toon({ skin: 1, map: peopleAtlas(), shadow: sunRoom }), scene);
  const inkFolk = mesh(folk, toon({ skin: 1, ink: 1 }), scene);
  const ghost = mesh(folk, toon({ skin: 1, xray: 1 }), scene, 3);
  mesh(room.beam, flat({ add: 1 }), scene, 6);
  const screens = brains.map(b => new Monitor(b, scene));

  /* 들통난 학생 자리의 붉은 고리와 빛기둥 */
  const halo = (() => {
    const m = new Mold(true),
      C = 40,
      band = (r0, y0, a0, r1, y1, a1) => {
        const pos = [],
          idx = [],
          al = [];
        for (let i = 0; i <= C; i++) {
          const q = (i / C) * 2 * PI;
          for (const [r, y, a] of [
            [r0, y0, a0],
            [r1, y1, a1],
          ]) {
            pos.push(Math.sin(q) * r, y, Math.cos(q) * r);
            al.push(a);
          }
          if (i) {
            const k = i * 2;
            idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
          }
        }
        let k = 0;
        m.add(
          rawGeo(
            pos,
            pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
            idx,
          ),
          () => [al[k++], 0, 0],
        );
      };
    seats.forEach((s, i) => {
      m.seat = i;
      m.bone = B.chair;
      band(0.6, 0.014, 230, 0.76, 0.014, 230);
      band(0.3, 0.013, 0, 0.6, 0.013, 120);
      band(0.74, 0.02, 95, 0.74, 1.9, 0);
    });
    return mesh(
      m.build(),
      new THREE.ShaderMaterial({
        defines: { SKIN: 1, HALO: 1 },
        uniforms: U,
        vertexShader: VERT,
        fragmentShader:
          'varying vec3 vC; varying vec4 vA; uniform float uTime; void main(){ gl_FragColor = vec4(1., .16, .10, vC.r * vA.x * (.75 + .25 * sin(uTime * 12.))); }',
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      scene,
      4,
    );
  })();

  /* "똑바로 관리 안 하나!" 때 퍼지는 물결 */
  const wave = (() => {
    const m = new Mold(),
      pos = [],
      idx = [],
      C = 64;
    for (let i = 0; i <= C; i++) {
      const q = (i / C) * 2 * PI;
      for (const r of [0.8, 1]) pos.push(Math.sin(q) * r, 0, Math.cos(q) * r);
      if (i) {
        const k = i * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
    let k = 0;
    m.add(
      rawGeo(
        pos,
        pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        idx,
      ),
      '#ff4a35',
    );
    for (let i = 0; i <= C; i++) {
      m.tint[i * 8 + 3] = 0;
      m.tint[i * 8 + 7] = 220;
    }
    const o = mesh(m.build(), flat({ add: 1 }), scene, 5);
    o.visible = false;
    o.life = 0;
    return o;
  })();

  /* 꽃가루 */
  const confetti = (() => {
    const N = 160,
      geo = new THREE.BufferGeometry(),
      pos = new Float32Array(N * 12),
      tint = new Uint8Array(N * 16),
      idx = [],
      P = [],
      COL = ['#ffd23b', '#ffb41f', '#fff3b0', '#4de8ff', '#ff6ad5', '#7dff8a'];
    for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 8), 2));
    geo.setIndex(idx);
    const o = mesh(geo, flat(), scene, 2);
    o.visible = false;
    let at = 0;
    return {
      burst(x, y, z) {
        for (let i = 0; i < 80; i++) {
          const k = at++ % N,
            a = rand(0, 2 * PI),
            v = rand(0.6, 2.6),
            c = rgb(i < 45 ? COL[i % 3] : COL[3 + (i % 3)]);
          P[k] = {
            x,
            y,
            z,
            vx: Math.cos(a) * v,
            vy: rand(1.4, 4.2),
            vz: Math.sin(a) * v,
            a: rand(0, 6),
            w: rand(-9, 9),
            b: rand(0, 6),
            s: rand(0.018, 0.036),
            t: rand(1.1, 1.9),
          };
          for (let q = 0; q < 4; q++) tint.set([c[0], c[1], c[2], 255], (k * 4 + q) * 4);
        }
        geo.attributes.tint.needsUpdate = true;
        o.visible = true;
      },
      step(dt) {
        if (!o.visible) return;
        let alive = 0;
        for (let k = 0; k < N; k++) {
          const p = P[k],
            j = k * 12;
          if (!p || p.t <= 0) {
            pos.fill(0, j, j + 12);
            continue;
          }
          alive++;
          p.t -= dt;
          const drag = Math.exp(-dt * 2.2);
          p.vx *= drag;
          p.vz *= drag;
          p.vy = p.vy * drag - 5.2 * dt;
          p.x += p.vx * dt;
          p.y = Math.max(0.02, p.y + p.vy * dt);
          p.z += p.vz * dt;
          p.a += p.w * dt;
          const s = p.s * Math.min(1, p.t * 3),
            cx = Math.cos(p.a) * s,
            sx = Math.sin(p.a) * s,
            cy = Math.cos(p.b) * s * 0.6,
            sy = Math.sin(p.b) * s * 0.6;
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].forEach(([u, v], q) => {
            pos[j + q * 3] = p.x + u * cx + v * sy * 0.5;
            pos[j + q * 3 + 1] = p.y + u * sx + v * cy;
            pos[j + q * 3 + 2] = p.z + v * sy - u * cx * 0.4;
          });
        }
        geo.attributes.position.needsUpdate = true;
        o.visible = alive > 0;
      },
    };
  })();

  /* 선생님 손과 지시봉: 교실 위에 따로 겹쳐 그린다 */
  const handScene = new THREE.Scene(),
    handCam = new THREE.PerspectiveCamera(46, 1, 0.02, 5);
  const hand = (() => {
    const m = new Mold(),
      skin = '#fbd3ae';
    m.line = 0.34;
    m.add(
      tube(
        [
          [0, 0, 0.02],
          [0.001, 0.003, -0.16],
          [0, 0, -0.33],
        ],
        [0.0085, 0.0075, 0.0062],
        10,
        8,
      ),
      '#c98f4e',
    );
    m.add(cyl(0.0125, 0.0125, 0.19, 14, 0.004), '#2c3040', [0, 0, 0.02], { turn: [PI / 2, 0, 0] });
    m.add(cyl(0.0095, 0.0095, 0.014, 12, 0.002), '#ffd166', [0, 0, -0.295], { turn: [PI / 2, 0, 0] });
    m.add(ball(14), '#f03a2e', [0, 0, -0.34], { size: [0.0155, 0.0155, 0.022] });
    m.add(ball(18), skin, [0.004, -0.012, 0.03], { size: [0.037, 0.034, 0.044] });
    for (let i = 0; i < 4; i++)
      m.add(
        tube(
          [
            [0.03, -0.016, 0.052 - i * 0.019],
            [0.012, 0.017, 0.05 - i * 0.019],
            [-0.017, 0.012, 0.048 - i * 0.019],
            [-0.022, -0.01, 0.048 - i * 0.019],
          ],
          [0.0105, 0.0105, 0.01, 0.009],
          8,
          9,
        ),
        skin,
      );
    m.add(
      tube(
        [
          [-0.018, -0.026, 0.046],
          [-0.024, -0.004, 0.018],
          [-0.014, 0.012, -0.012],
        ],
        [0.0125, 0.0115, 0.0095],
        8,
        7,
      ),
      skin,
    );
    m.add(
      tube(
        [
          [0.006, -0.018, 0.062],
          [0.03, -0.062, 0.17],
          [0.075, -0.13, 0.34],
        ],
        [0.029, 0.037, 0.046],
        16,
        8,
      ),
      '#2f7f74',
    );
    m.add(
      tube(
        [
          [0.004, -0.015, 0.056],
          [0.013, -0.028, 0.092],
        ],
        [0.031, 0.034],
        16,
        3,
      ),
      '#ffffff',
    );
    const g = m.build(),
      o = new THREE.Object3D();
    mesh(g, toon(), o);
    mesh(g, toon({ ink: 1 }), o);
    handScene.add(o);
    return o;
  })();

  /* ══════════════════════════════════════════════════════════════════
   10. 화면 글자와 말풍선
   ══════════════════════════════════════════════════════════════════ */
  const punch = (el, p) => {
    el.style.setProperty('--p', p);
    el.classList.remove('punch');
    void el.offsetWidth;
    el.classList.add('punch');
  };
  const timers = { toast: 0, banner: 0, shout: 0, flash: 0 };
  function toast(text, color) {
    const e = $('toast');
    e.textContent = text;
    e.style.color = color;
    timers.toast = 1.4;
    punch(e, 1.4);
  }
  function banner(text, sec) {
    const e = $('banner');
    e.textContent = text;
    timers.banner = sec;
    if (text) punch(e, 1.6);
  }
  function flash(color, sec) {
    const e = $('flash');
    e.style.setProperty('--fc', color);
    timers.flash = timers.flashMax = sec;
  }
  $('shout').innerHTML = LINES.shout.map(s => '<span>' + s + '</span>').join('');
  const syllables = [...$('shout').children],
    beats = [];
  LINES.shout.forEach((_, i) => beats.push(LINES.shoutTimes[i] ?? (i ? beats[i - 1] + 0.5 : 0))); // 글자를 늘리면 0.5초 간격으로 이어 붙인다

  const bubbleEls = brains.map(() => {
    const d = document.createElement('div');
    d.className = 'bubble';
    d.hidden = true;
    $('bubbles').appendChild(d);
    return d;
  });
  const spot = V3();
  function drawBubbles() {
    const W = app.clientWidth,
      H = app.clientHeight;
    brains.forEach((b, i) => {
      const e = bubbleEls[i],
        u = b.bubble;
      if (!u) {
        if (!e.hidden) e.hidden = true;
        return;
      }
      spot.set(b.x, 1.44, b.z);
      const d = spot.distanceTo(cam.position);
      spot.project(cam);
      if (spot.z > 1 || Math.abs(spot.x) > 1.25) {
        e.hidden = true;
        return;
      }
      if (e.hidden || e.textContent !== u.text) {
        e.hidden = false;
        e.textContent = u.text;
        e.style.setProperty('--c', u.color);
        u.w = 0;
      }
      if (!u.w) {
        u.w = e.offsetWidth / 2;
        u.h = e.offsetHeight;
      }
      const pop = u.age < 0.18 ? 0.5 + 0.62 * Math.sin((u.age / 0.18) * 1.9) : 1,
        s = clamp(2.9 / d, 0.55, 1.15) * pop,
        w = u.w * s + 6;
      const x = clamp((spot.x * 0.5 + 0.5) * W, w, Math.max(w, W - w)),
        y = Math.max(u.h * s + 14, (0.5 - spot.y * 0.5) * H - 8);
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(3)})`;
      e.style.transformOrigin = '50% 100%';
      e.style.zIndex = Math.round(100 - d * 5);
    });
  }

  /* ══════════════════════════════════════════════════════════════════
   11. 선생님(나) — 움직이기, 둘러보기
   ══════════════════════════════════════════════════════════════════ */
  const RAD = PI / 180;
  const me = {
    x: 0,
    z: -3.8,
    vx: 0,
    vz: 0,
    yaw: PI,
    pitch: -12 * RAD,
    bob: 0,
    speed: 0,
    step: 0,
    shake: 0,
    shakeLeft: 0,
    shakeMax: 1,
    swing: -1,
    swayX: 0,
    swayY: 0,
  };
  const keys = new Set(),
    input = { sx: 0, sy: 0, run: false, edgeX: 0, edgeY: 0 };
  const shake = (amount, sec) => {
    me.shake = amount;
    me.shakeLeft = me.shakeMax = sec;
  };
  function lookBy(dx, dy, deg = CFG.mouse) {
    me.yaw -= dx * deg * RAD;
    me.pitch = clamp(me.pitch - dy * deg * RAD, -70 * RAD, 60 * RAD);
    me.swayX = clamp(me.swayX + dx * 0.0006, -0.06, 0.06);
    me.swayY = clamp(me.swayY + dy * 0.0006, -0.05, 0.05);
  }
  function moveMe(dt) {
    let x = input.sx,
      y = input.sy;
    if (keys.has('KeyD')) x += 1;
    if (keys.has('KeyA')) x -= 1;
    if (keys.has('KeyW')) y += 1;
    if (keys.has('KeyS')) y -= 1;
    if (keys.has('ArrowUp')) y += 1;
    if (keys.has('ArrowDown')) y -= 1;
    const turn = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) + input.edgeX;
    if (turn) me.yaw -= turn * 2.3 * dt;
    if (input.edgeY) me.pitch = clamp(me.pitch - input.edgeY * 1.4 * dt, -70 * RAD, 60 * RAD);
    const n = Math.hypot(x, y);
    if (n > 1) {
      x /= n;
      y /= n;
    }
    const top = keys.has('ShiftLeft') || keys.has('ShiftRight') || input.run ? CFG.runSpeed : CFG.walkSpeed,
      s = Math.sin(me.yaw),
      c = Math.cos(me.yaw);
    const wx = (x * c - y * s) * top,
      wz = (-x * s - y * c) * top,
      dx = wx - me.vx,
      dz = wz - me.vz,
      need = Math.hypot(dx, dz),
      k = need > 25 * dt ? (25 * dt) / need : 1;
    me.vx += dx * k;
    me.vz += dz * k;
    const ox = me.x,
      oz = me.z;
    me.x += me.vx * dt;
    me.z += me.vz * dt;
    const R = 0.36,
      inRoom = () => {
        me.x = clamp(me.x, -7 + R, 7 - R);
        me.z = clamp(me.z, -6.4 + R, 6.5 - R);
      };
    inRoom();
    for (let pass = 0; pass < 2; pass++)
      for (const [x0, x1, z0, z1] of WALLS) {
        const px = clamp(me.x, x0, x1),
          pz = clamp(me.z, z0, z1),
          ex = me.x - px,
          ez = me.z - pz,
          d = Math.hypot(ex, ez);
        if (d >= R) continue;
        if (d > 1e-5) {
          me.x = px + (ex / d) * R;
          me.z = pz + (ez / d) * R;
        } else {
          const out = [
            [me.x - x0, -1, 0],
            [x1 - me.x, 1, 0],
            [me.z - z0, 0, -1],
            [z1 - me.z, 0, 1],
          ].sort((a, b) => a[0] - b[0])[0];
          me.x += out[1] * (out[0] + R);
          me.z += out[2] * (out[0] + R);
        }
        inRoom();
      }
    me.speed = Math.hypot(me.x - ox, me.z - oz) / dt;
    if (me.speed < 0.02) {
      me.vx *= 0.5;
      me.vz *= 0.5;
    }
    me.bob += dt * me.speed * 2.2;
    const beat = Math.floor(me.bob / PI);
    if (beat !== me.step) {
      me.step = beat;
      if (me.speed > 0.6) Sound.step(me.speed > 3.5);
    }
  }

  /* ══════════════════════════════════════════════════════════════════
   12. 게임 진행
   ══════════════════════════════════════════════════════════════════ */
  const G = {
    phase: 'title',
    paused: false,
    level: clamp(store.get('level', 1) | 0, 0, CFG.levels.length - 1),
    best: store.get('best', 0) | 0,
    left: CFG.roundTime,
    score: 0,
    caught: 0,
    wrong: 0,
    combo: 0,
    cool: 0,
    ready: 0,
    count: 4,
    target: null,
    t: 0,
    back: 0,
    sec: -1,
  };

  function drawScore() {
    $('score').textContent = '점수 ' + G.score;
    punch($('score'), 1.2);
    $('stats').textContent = '적발 ' + G.caught + ' · 오적발 ' + G.wrong + (G.combo >= 2 ? '  ·  ' + G.combo + '콤보' : '');
  }
  function drawTime() {
    const s = Math.max(0, Math.ceil(G.left)),
      e = $('time');
    document.querySelector('#timeBar i').style.transform = `scaleX(${clamp(G.left / CFG.roundTime, 0, 1).toFixed(4)})`;
    if (s === G.sec) return;
    G.sec = s;
    e.textContent = ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0');
    e.classList.toggle('hurry', s <= 10);
    if (s <= 10 && s > 0) {
      punch(e, 1.25);
      if (G.phase === 'playing') Sound.beep(s <= 3 ? 1180 : 880, 0.09, 0.12);
    }
  }
  function drawSkill() {
    const n = G.cool > 0 ? String(Math.ceil(G.cool)) : '',
      b = document.querySelector('#slotE b');
    document.querySelector('#slotE u').style.transform = `scaleY(${clamp(G.cool / CFG.revealCooldown, 0, 1).toFixed(3)})`;
    if (b.textContent !== n) b.textContent = n;
  }
  const press = id => {
    const e = $(id);
    e.classList.add('press');
    setTimeout(() => e.classList.remove('press'), 70);
  };

  // 바로 옆(1.6m 안)에 있고, 바라보는 방향에 가장 가까운 학생
  const eye = V3(),
    ahead = V3();
  function findTarget() {
    cam.getWorldDirection(ahead);
    let best = null,
      bestDot = Math.cos(CFG.catchAngle * RAD);
    for (const b of brains) {
      if (!b.canBeTargeted() || Math.hypot(b.x - me.x, b.z - me.z) > CFG.catchRange) continue;
      const dot = eye
        .set(b.x, 1, b.z - 0.3)
        .sub(cam.position)
        .normalize()
        .dot(ahead);
      if (dot >= bestDot) {
        best = b;
        bestDot = dot;
      }
    }
    return best;
  }

  function tryCatch() {
    if (G.phase !== 'playing' || G.paused) return;
    press('slotF');
    if (me.swing < 0) me.swing = 0;
    const b = findTarget();
    if (!b) {
      toast('학생을 바라보며 바로 옆에서 SPACE!', '#d9e0f2');
      return;
    }
    if (b.isCatchable()) {
      G.combo++;
      G.caught++;
      const pts = CFG.catchPoints + (G.combo - 1) * CFG.comboBonus;
      G.score += pts;
      toast('적발! +' + pts, '#66ff8c');
      Sound.play('catch');
      confetti.burst(b.x, 1.5, b.z);
      shake(0.06, 0.3);
      flash('#ffcc40', 0.35);
      b.onCaught();
    } else {
      G.combo = 0;
      G.wrong++;
      G.score = Math.max(0, G.score - CFG.wrongPenalty);
      b.onWrong();
      Sound.play('wrong');
      shake(0.03, 0.2);
      flash('#ff3b30', 0.35);
      toast('오적발! -' + CFG.wrongPenalty, '#ff6659');
    }
    drawScore();
  }

  function shout() {
    if (G.phase !== 'playing' || G.paused) return;
    if (G.cool > 0) {
      toast('아직 쿨타임이에요 (' + Math.ceil(G.cool) + '초)', '#d9e0f2');
      return;
    }
    G.cool = CFG.revealCooldown;
    press('slotE');
    timers.shout = beats[beats.length - 1] + 1;
    syllables.forEach(s => s.classList.remove('on'));
    $('shout').style.opacity = 1;
    Sound.play('shout');
    shake(0.1, 0.5);
    flash('#ff3b30', 0.7);
    wave.visible = true;
    wave.life = 0;
    wave.position.set(me.x, 0.03, me.z);
    for (const b of brains) b.reveal(CFG.revealDuration);
  }

  function begin() {
    if (G.phase !== 'title') return;
    if (document.activeElement) document.activeElement.blur();
    Sound.wake();
    Sound.startSong();
    keys.clear();
    const L = CFG.levels[G.level];
    world.tasks.length = 0;
    for (const b of brains) {
      b.reset();
      b.alertness = L.alert;
      b.slack = L.slack;
    }
    Object.assign(me, {
      x: 0,
      z: -3.8,
      vx: 0,
      vz: 0,
      yaw: PI,
      pitch: -12 * RAD,
      bob: 0,
      speed: 0,
      step: 0,
      shakeLeft: 0,
      swing: -1,
    });
    Object.assign(G, {
      phase: 'ready',
      left: CFG.roundTime,
      score: 0,
      caught: 0,
      wrong: 0,
      combo: 0,
      cool: 0,
      ready: 3.2,
      count: 4,
      target: null,
      sec: -1,
    });
    $('title').hidden = true;
    $('hud').hidden = false;
    app.classList.remove('menu');
    for (const k in timers) timers[k] = 0;
    $('toast').textContent = $('banner').textContent = '';
    $('shout').style.opacity = 0;
    drawScore();
    drawTime();
    drawSkill();
    grab();
  }

  function finish() {
    G.phase = 'ended';
    G.left = 0;
    G.back = CFG.backToTitle;
    G.target = null;
    drawTime();
    for (const b of brains) b.setPlaying(false);
    const isNew = G.score > G.best;
    if (isNew) {
      G.best = G.score;
      store.set('best', G.best);
    }
    const [, grade, rank] = CFG.grades.find(g => G.score >= g[0]) || CFG.grades[CFG.grades.length - 1];
    Sound.stopSong();
    Sound.play('bell');
    release();
    keys.clear();
    $('hud').hidden = true;
    app.classList.add('menu');
    $('result').hidden = false;
    $('grade').textContent = grade;
    $('rank').textContent = rank;
    $('rBest').textContent = (isNew ? '신기록! ' : '') + '최고 점수 ' + G.best;
    $('detail').innerHTML =
      '점수 ' + G.score + '<br>적발 ' + G.caught + ' · 오적발 ' + G.wrong + '<br>잠시 후 처음 화면으로 돌아가요';
    punch($('resultCard'), 0.6);
  }

  // 첫 화면: 선생님 없는 교실에서 마음껏 딴짓하는 학생들
  function toTitle() {
    G.phase = 'title';
    G.paused = false;
    world.tasks.length = 0;
    world.teacher.x = 0;
    world.teacher.z = 40;
    world.teacher.speed = 0;
    for (const b of brains) {
      b.reset();
      b.alertness = 0;
      b.slack = 3;
      b.stateTimer = rand(0, 2.5);
      b.playing = true;
    }
    $('result').hidden = $('pause').hidden = $('hud').hidden = true;
    $('title').hidden = false;
    app.classList.add('menu');
    $('best').textContent = G.best > 0 ? '최고 점수 ' + G.best : '';
  }

  function step(dt) {
    G.t += dt;
    if (G.phase === 'ready') {
      G.ready -= dt;
      const c = Math.ceil(G.ready - 0.2);
      if (c !== G.count) {
        G.count = c;
        banner(c >= 1 ? String(c) : '수업 시작!', 1);
        Sound.beep(c >= 1 ? 660 : 1320, c >= 1 ? 0.16 : 0.4, 0.22);
      }
      if (G.ready <= 0) {
        G.phase = 'playing';
        for (const b of brains) b.setPlaying(true);
      }
    }
    if (G.phase === 'ready' || G.phase === 'playing') {
      moveMe(dt);
      Object.assign(world.teacher, { x: me.x, z: me.z, speed: me.speed });
    }
    for (const task of world.tasks) task[0] -= dt;
    const due = world.tasks.filter(k => k[0] <= 0);
    if (due.length) {
      world.tasks = world.tasks.filter(k => k[0] > 0);
      for (const k of due) k[1]();
    }
    for (const b of brains) {
      b.think(dt);
      b.tick(dt);
    }
    if (G.phase === 'playing') {
      if (G.cool > 0) {
        G.cool = Math.max(0, G.cool - dt);
        if (G.cool === 0) {
          punch($('slotE'), 1.15);
          Sound.beep(990, 0.12, 0.08);
        }
      }
      G.left -= dt;
      if (G.left <= 0) finish();
    } else if (G.phase === 'ended') {
      G.back -= dt;
      if (G.back <= 0) toTitle();
    }
  }

  /* 카메라 놓기 */
  function placeCamera(dt, now) {
    if (G.phase === 'title') {
      const a = now * 0.11;
      cam.position.set(-0.4 + Math.sin(a) * 2.6, 1.95, 5.5 - Math.cos(a) * 0.35);
      cam.rotation.set(-0.2, 0.16 * Math.sin(a + 0.5), 0);
      return;
    }
    let sx = 0,
      sy = 0,
      sr = 0;
    if (me.shakeLeft > 0) {
      me.shakeLeft -= dt;
      const k = me.shake * Math.max(0, me.shakeLeft / me.shakeMax);
      sx = rand(-k, k);
      sy = rand(-k, k);
      sr = rand(-k, k) * 40 * RAD;
    }
    cam.position.set(me.x + sx, CFG.eyeHeight + Math.sin(me.bob) * 0.03 * Math.min(1, me.speed / 2) + sy, me.z);
    cam.rotation.set(me.pitch, me.yaw, sr);
  }
  function placeHand(dt, now) {
    hand.visible = G.phase === 'ready' || G.phase === 'playing';
    if (!hand.visible) return;
    let k = 0;
    if (me.swing >= 0) {
      me.swing += dt;
      const s = me.swing;
      if (s < 0.08) k = 1 - (1 - s / 0.08) ** 2;
      else if (s < 0.1) k = 1;
      else if (s < 0.35) {
        const u = (s - 0.1) / 0.25 - 1;
        k = -(2.70158 * u * u * u + 1.70158 * u * u);
      }
      if (s >= 0.36) {
        me.swing = -1;
        k = 0;
      }
    }
    me.swayX *= Math.exp(-dt * 9);
    me.swayY *= Math.exp(-dt * 9);
    const go = Math.min(1, me.speed / 3),
      narrow = Math.min(1, app.clientWidth / app.clientHeight / 1.5);
    hand.position.set(
      (0.302 + Math.cos(me.bob) * 0.008 * go - me.swayX) * narrow,
      -0.238 + Math.abs(Math.sin(me.bob)) * 0.01 * go + Math.sin(now * 1.7) * 0.0025 + me.swayY + k * 0.05,
      -0.5 - k * 0.05,
    );
    hand.scale.setScalar(0.45 + 0.55 * narrow);
    hand.rotation.set(0.84 - k * 0.96, 0.12 + k * 0.22, -0.06 + me.swayX * 2);
  }

  /* 모니터는 가까운 것부터 자주 다시 그린다 */
  function drawScreens(now) {
    let budget = 2;
    const list = screens.map(s => {
      const b = s.b,
        d = Math.hypot(b.x - cam.position.x, b.z - cam.position.z),
        seen = cam.position.z > b.z - 0.8,
        moving = s.kind !== 'code';
      return {
        s,
        wait: s.kind !== s.show() ? 0 : now - s.next,
        gap: !seen ? 0.6 : d < 3.4 ? (moving ? 0.05 : 0.12) : d < 7 ? (moving ? 0.11 : 0.3) : moving ? 0.2 : 0.5,
        fresh: s.kind !== s.show(),
      };
    });
    for (const o of list)
      if (o.fresh) {
        o.s.draw(now);
        o.s.next = now;
      }
    for (const o of list.filter(o => !o.fresh && o.wait > o.gap).sort((a, b) => b.wait / b.gap - a.wait / a.gap)) {
      if (budget-- <= 0) break;
      o.s.draw(now);
      o.s.next = now;
    }
  }
  const demos = [0, 1, 2].map(i => {
    const c = $('demo' + i);
    c.width = 480;
    c.height = 300;
    const g = c.getContext('2d');
    g.scale(1.5, 1.5);
    return g;
  });
  let demoAt = 0;
  function drawDemos(now) {
    if (now - demoAt < 0.07) return;
    demoAt = now;
    paintScreen(demos[0], 'game', now, 0, Math.floor(now / 5) % 5);
    paintScreen(demos[1], 'tube', now, 3);
    paintScreen(demos[2], 'code', now, 0);
  }

  /* 한 장면 그리기 */
  let last = 0,
    quality = 1;
  const tune = { slow: 0, fast: 0, avg: 1 / 60, start: 0, done: false };
  function resize() {
    const w = app.clientWidth || innerWidth,
      h = app.clientHeight || innerHeight,
      a = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * quality);
    renderer.setSize(w, h, false);
    cam.aspect = handCam.aspect = a;
    cam.fov = a < 1.15 ? Math.min(82, (2 * Math.atan((Math.tan(30 * RAD) * 1.15) / a)) / RAD) : 60;
    cam.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
  }
  /* 느린 컴퓨터에서는 그림을 조금씩 작게 그려 부드럽게 한다 */
  function adapt(dt) {
    tune.avg = mix(tune.avg, dt, 1 - Math.exp(-dt / 0.4));
    tune.slow = dt > 0.026 ? tune.slow + dt : Math.max(0, tune.slow - dt * 0.5);
    tune.fast = dt < 0.0175 ? tune.fast + dt : 0;
    if (tune.slow > 1.2 && !tune.done) {
      tune.slow = 0;
      if (quality === 1) tune.start = tune.avg;
      if (quality > 0.5) quality *= 0.84;
      else if (tune.avg > tune.start * 0.85) {
        quality = 1;
        tune.done = true;
      } // 작게 그려도 그대로면 그림 탓이 아니다 (절전 모드 등)
      else {
        tune.done = true;
        if (tune.avg > 0.045) {
          quality = 0.42;
          inkRoom.visible = inkFolk.visible = false;
        }
      } // 그래도 많이 느리면 외곽선도 뺀다
      resize();
    } else if (tune.fast > 12 && quality < 1) {
      quality = Math.min(1, quality * 1.12);
      tune.fast = 0;
      tune.done = false;
      inkRoom.visible = inkFolk.visible = true;
      resize();
    }
  }
  function update(dt, now) {
    if (!G.paused)
      for (let left = dt; left > 1e-4;) {
        const h = Math.min(left, 1 / 25);
        step(h);
        left -= h;
      }
    const live = G.paused ? 0 : dt;
    placeCamera(live, now);
    cam.updateMatrixWorld();
    G.target = G.phase === 'playing' ? findTarget() : null;
    $('cross').classList.toggle('on', !!G.target);
    $('prompt').classList.toggle('on', !!G.target);
    if (live) {
      const T = G.phase === 'title' ? { x: cam.position.x, z: cam.position.z } : world.teacher;
      bodies.forEach((o, i) => {
        const b = o.b,
          L = GLOW[screens[i].kind],
          C = L ? (screens[i].kind === 'game' ? L[b.gameType] : L) : GLOW.code;
        o.glow += ((b.revealTimer > 0 ? 1 : 0) - o.glow) * Math.min(1, live * 14);
        if (o.glow < 0.02) o.glow = 0;
        o.aim += ((G.target === b ? 1 : 0) - o.aim) * Math.min(1, live * 18);
        for (let k = 0; k < 3; k++) o.light[k] += (C[k] - o.light[k]) * Math.min(1, live * 12);
        o.update(live, now, T);
      });
      boneTex.needsUpdate = true;
      ghost.visible = halo.visible = bodies.some(o => o.glow > 0);
      confetti.step(live);
      if (wave.visible) {
        wave.life += live;
        const k = wave.life / 0.85;
        wave.scale.setScalar(0.3 + 11 * k);
        wave.material.uniforms.uFade.value = Math.max(0, 1 - k);
        wave.visible = k < 1;
      }
      for (const [k, id] of [
        ['toast', 'toast'],
        ['banner', 'banner'],
      ])
        if (timers[k] > 0) {
          timers[k] -= live;
          if (timers[k] <= 0) $(id).textContent = '';
        }
      if (timers.shout > 0) {
        timers.shout -= live;
        const at = beats[beats.length - 1] + 1 - timers.shout;
        syllables.forEach((s, i) => {
          if (at >= beats[i] && !s.classList.contains('on')) s.classList.add('on');
        });
        $('shout').style.opacity = timers.shout <= 0 ? 0 : Math.min(1, timers.shout / 0.3);
      }
      if (timers.flash > 0) {
        timers.flash -= live;
        $('flash').style.opacity = Math.max(0, timers.flash / timers.flashMax) * 0.75;
      } else if ($('flash').style.opacity !== '0') $('flash').style.opacity = 0;
      if (G.phase === 'playing') {
        drawTime();
        drawSkill();
      }
    }
    placeHand(live, now);
    drawBubbles();
    drawScreens(now);
    if (G.phase === 'title') drawDemos(now);
    U.uTime.value = now % 1000;
  }
  function render() {
    renderer.clear();
    renderer.render(scene, cam);
    if (hand.visible) {
      renderer.clearDepth();
      renderer.render(handScene, handCam);
    }
  }
  function frame(ms) {
    requestAnimationFrame(frame);
    const now = ms / 1000,
      dt = now - last;
    last = now;
    if (dt <= 0 || molcom.manual) return;
    update(Math.min(dt, 0.25), now);
    render();
    adapt(dt);
  }

  /* ══════════════════════════════════════════════════════════════════
   13. 키보드 · 마우스 · 터치
   ══════════════════════════════════════════════════════════════════ */
  const busy = () => G.phase === 'ready' || G.phase === 'playing';
  let lockable = !!canvas.requestPointerLock,
    hadLock = false,
    touch = false;
  const locked = () => document.pointerLockElement === canvas;
  function grab() {
    if (touch || !lockable || locked()) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch)
        p.catch(() => {
          if (!hadLock) lockable = false;
        });
    } catch (e) {
      lockable = false;
    }
  }
  function release() {
    input.edgeX = input.edgeY = 0;
    if (locked()) document.exitPointerLock();
  }
  function pause(on) {
    if (on === G.paused || (on && !busy())) return;
    G.paused = on;
    $('pause').hidden = !on;
    keys.clear();
    input.sx = input.sy = 0;
    Sound.hold(on);
  }
  document.addEventListener('pointerlockchange', () => {
    if (locked()) {
      hadLock = true;
      pause(false);
    } else if (busy()) pause(true);
  });
  document.addEventListener('pointerlockerror', () => {
    if (!hadLock) lockable = false;
  });
  window.addEventListener('blur', () => pause(true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(true);
  });
  $('pause').addEventListener('click', () => {
    pause(false);
    grab();
  });

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) setMute(!Sound.muted);
    if (G.phase === 'title') {
      if (e.code === 'Enter' && !e.repeat && e.target === document.body) begin();
      return;
    }
    if (!busy()) return;
    if (/^(Key[WASDE]|Space|Arrow|Shift)/.test(e.code)) beKeys();
    if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault();
    if (G.paused) {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        if (!e.repeat) {
          pause(false);
          grab();
        }
      }
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      pause(true);
      return;
    }
    if (!e.repeat) {
      if (e.code === 'Space') tryCatch();
      if (e.code === 'KeyE') shout();
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  document.addEventListener('mousemove', e => {
    if (!busy() || G.paused || touch) return;
    const mx = clamp(e.movementX || 0, -180, 180),
      my = clamp(e.movementY || 0, -180, 180); // 가끔 튀는 값은 자른다
    if (locked() || e.buttons & 2) {
      input.edgeX = input.edgeY = 0;
      lookBy(mx, my);
      return;
    }
    // 마우스를 가둘 수 없는 곳: 움직인 만큼 보고, 화면 끝에 대면 계속 돈다
    lookBy(mx, my);
    const u = (e.clientX / innerWidth) * 2 - 1,
      v = (e.clientY / innerHeight) * 2 - 1,
      edge = q => (Math.abs(q) > 0.8 ? Math.sign(q) * Math.min(1, (Math.abs(q) - 0.8) / 0.16) : 0);
    input.edgeX = edge(u);
    input.edgeY = edge(v) * 0.5;
  });
  document.addEventListener('mouseleave', () => {
    input.edgeX = input.edgeY = 0;
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (!busy() || G.paused || touch || e.button !== 0) return;
    if (locked() || !lockable) tryCatch();
    else grab();
  });

  /* 터치: 왼쪽 아래는 이동, 나머지는 둘러보기 */
  const fingers = {},
    stick = $('stick'),
    knob = stick.firstElementChild;
  function beTouch() {
    if (touch) return;
    touch = true;
    app.classList.add('touch');
  }
  function beKeys() {
    if (!touch) return;
    touch = false;
    app.classList.remove('touch');
  }
  if (matchMedia('(hover:none) and (pointer:coarse)').matches) beTouch();
  app.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') beKeys();
    if (e.pointerType !== 'touch') return;
    beTouch();
    if (!busy() || G.paused || e.target.closest('button')) return;
    const left =
      e.clientX < app.clientWidth * 0.45 && e.clientY > app.clientHeight * 0.35 && !Object.values(fingers).some(f => f.move);
    fingers[e.pointerId] = { move: left, x: e.clientX, y: e.clientY };
    if (left) {
      const r = stick.getBoundingClientRect();
      stick.style.transform = `translate(${e.clientX - r.left - r.width / 2}px,${e.clientY - r.top - r.height / 2}px)`;
    }
  });
  app.addEventListener('pointermove', e => {
    const f = fingers[e.pointerId];
    if (!f) return;
    if (f.move) {
      let x = e.clientX - f.x,
        y = e.clientY - f.y;
      const d = Math.hypot(x, y),
        R = 46;
      if (d > R) {
        x *= R / d;
        y *= R / d;
      }
      input.sx = x / R;
      input.sy = -y / R;
      knob.style.transform = `translate(${x}px,${y}px)`;
    } else {
      lookBy(e.clientX - f.x, e.clientY - f.y, 0.3);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });
  const lift = e => {
    const f = fingers[e.pointerId];
    if (!f) return;
    delete fingers[e.pointerId];
    if (f.move) {
      input.sx = input.sy = 0;
      knob.style.transform = stick.style.transform = '';
    }
  };
  app.addEventListener('pointerup', lift);
  app.addEventListener('pointercancel', lift);
  $('slotF').addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      e.preventDefault();
      tryCatch();
    }
  });
  $('slotE').addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      e.preventDefault();
      shout();
    }
  });
  $('runBtn').addEventListener('pointerdown', e => {
    e.preventDefault();
    input.run = !input.run;
    $('runBtn').classList.toggle('on', input.run);
  });

  /* 단추와 첫 화면 글: 설정을 바꾸면 따라 바뀐다 */
  const mm = (CFG.roundTime / 60) | 0,
    ss = CFG.roundTime % 60;
  $('limit').textContent = '제한 시간 ' + [mm && mm + '분', ss && ss + '초'].filter(Boolean).join(' ');
  $('yell').textContent = LINES.shout.join('');
  CFG.levels.forEach((L, i) => {
    const b = document.createElement('button');
    b.dataset.d = i;
    b.textContent = L.name;
    $('diff').appendChild(b);
  });
  function setLevel(i) {
    G.level = i;
    store.set('level', i);
    document.querySelectorAll('.diff button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === i)));
  }
  document.querySelectorAll('.diff button').forEach(b =>
    b.addEventListener('click', () => {
      setLevel(+b.dataset.d);
      Sound.wake();
      Sound.beep(520 + 140 * G.level, 0.1, 0.15);
    }),
  );
  function setMute(on) {
    Sound.mute(on);
    $('mute').querySelector('.on').toggleAttribute('hidden', on);
    $('mute').querySelector('.off').toggleAttribute('hidden', !on);
    $('mute').setAttribute('aria-pressed', String(on));
  }
  $('mute').addEventListener('click', () => {
    Sound.wake();
    setMute(!Sound.muted);
    $('mute').blur();
  });
  const root = document.documentElement,
    goFull = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!goFull) $('full').hidden = true;
  $('full').addEventListener('click', () => {
    $('full').blur();
    try {
      const p = document.fullscreenElement ? document.exitFullscreen() : goFull.call(root);
      if (p && p.catch)
        p.catch(() => {
          $('full').hidden = true;
        });
    } catch (e) {
      $('full').hidden = true;
    }
  });
  $('start').addEventListener('click', begin);
  $('home').addEventListener('click', () => {
    if (G.phase === 'ended') toTitle();
  });

  /* 문 열기 */
  setLevel(G.level);
  setMute(Sound.muted);
  resize();
  window.addEventListener('resize', resize);
  toTitle();
  for (let i = 0; i < 12; i++) screens[i].draw(i);
  $('loading').hidden = true;
  Sound.load();
  requestAnimationFrame(ms => {
    last = ms / 1000;
    requestAnimationFrame(frame);
  });
  window.molcom = {
    G,
    me,
    tune,
    adapt,
    move: moveMe,
    get quality() {
      return quality;
    },
    get inked() {
      return inkFolk.visible;
    },
    cam,
    brains,
    bodies,
    screens,
    world,
    keys,
    input,
    Sound,
    CFG,
    renderer,
    begin,
    finish,
    toTitle,
    tryCatch,
    shout,
    update,
    render,
    pause,
  };
}
