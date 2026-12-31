/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 飞行原理：四个小课堂，每个课堂都有可以动手玩的小装置
import { ICON, makeScope, $, $$, clamp, rad, bindRange } from '../utils.js';
import { getState, update, addTo } from '../store.js';
import { AIRLINER_BODY } from '../data/illustrations.js';
import { createFlow } from './flow.js';
import { createAirfoilFlow } from './airfoil-flow.js';
import { sfx } from '../sfx.js';

const LESSONS = [
  {
    id: 'balance', no: 1, title: '四个力，让飞机飞起来', icon: 'wind',
    lead: '飞机在天上，一直被四个力“拔河”。它们配合得好，飞机就能稳稳地飞。',
    points: [
      '<b>升力</b>：空气托住机翼，让飞机往上走。',
      '<b>重力</b>：地球一直把飞机往下拉。',
      '<b>推力</b>：发动机把飞机往前推。',
      '<b>阻力</b>：空气一直在后面“拖后腿”。',
    ],
    tip: '飞机平飞时，升力和重力一样大，推力和阻力一样大。想爬升，就让升力大过重力；想加速，就让推力大过阻力。',
  },
  {
    id: 'lift', no: 2, title: '升力的秘密', icon: 'up',
    lead: '机翼上下表面的气流速度不一样：上面流得快、压强小，下面流得慢、压强大。下面的空气就把机翼“托”起来了。',
    points: [
      '机翼的形状像一条被拉长的水滴，前面圆、后面尖。',
      '空气流过上表面时跑得更快，压强变小；流过下表面时跑得慢，压强变大。',
      '迎角（机头抬起的角度）变大，升力会变大——但抬得太高，气流会“脱开”机翼，这就是<b>失速</b>。',
    ],
    tip: '把迎角从 0° 慢慢调到 30° 试试看：15° 以后气流会从机翼上表面“脱开”，机翼上方出现橙红色的分离区，升力不升反降——这就是失速。',
  },
  {
    id: 'engine', no: 3, title: '发动机怎么产生推力', icon: 'gear',
    lead: '喷气发动机其实在做四件事：吸气、压紧、点火、喷出。喷出去的气越快，飞机就被推得越猛。',
    points: [
      '空气先被风扇吸进发动机。',
      '压气机把空气压得又紧又热。',
      '燃烧室喷油点火，燃气猛地膨胀。',
      '高温燃气从尾喷口高速喷出，把飞机往前推——这叫“反冲”。',
    ],
    tip: '和气球松开手会乱飞是一个道理：往后喷气，物体就往前跑。',
  },
  {
    id: 'wind', no: 4, title: '风洞实验：什么形状飞得快', icon: 'flask',
    lead: '把物体放进风洞，看气流怎么绕过它。气流越顺，阻力越小，飞机就越省油、飞得越快。',
    points: [
      '流线型（像水滴）的物体，尾巴尖尖的，气流顺滑地合拢，阻力最小。',
      '圆形和方形的物体，后面会拖着一团乱糟糟的涡流，阻力很大。',
      '平板正对着风，阻力最大——所以降落伞能让人慢慢飘下来。',
    ],
    tip: '飞机的机身、机翼、发动机整流罩，都被设计成流线型。',
  },
];

const SHAPES = [
  { id: 'streamline', name: '流线型', drag: 0.08, note: '气流顺滑地合拢，几乎没有涡流' },
  { id: 'airfoil', name: '机翼剖面', drag: 0.12, note: '和流线型一样顺，还能产生升力' },
  { id: 'circle', name: '圆形', drag: 0.55, note: '身后拖着一团涡流' },
  { id: 'square', name: '方形', drag: 1.0, note: '气流被棱角撞得七零八落' },
  { id: 'plate', name: '平板', drag: 1.2, note: '正对着风，阻力最大' },
];

const ENGINE_STEPS = [
  { name: '进气', color: '#4e7d74', text: '风扇像一台大风扇，把空气源源不断地吸进发动机。' },
  { name: '压缩', color: '#123f3b', text: '一排排压气机叶片把空气挤得又紧又热，体积变小了很多。' },
  { name: '燃烧', color: '#b5462a', text: '喷油嘴喷出燃油并点火，空气和燃油一起剧烈燃烧，温度超过 1000℃。' },
  { name: '排气', color: '#5e645f', text: '滚烫的燃气从尾喷口高速喷出，把发动机和整架飞机往前推。' },
];

const TEMPLATE = `
<div class="page forces">
  <div class="page-head">
    <div>
      <span class="page-tag">飞行原理</span>
      <h1>飞机为什么能飞？</h1>
      <p>四个小课堂，每个课堂都有可以亲手玩的小装置。玩一玩、想一想，然后点“我明白了”。演示为简化物理模型。</p>
    </div>
    <div class="s3d-progress"><span class="badge badge-sun">已学 <b id="lesson-count">0</b> / ${LESSONS.length} 课</span></div>
  </div>

  <div class="lesson-nav" id="lesson-nav"></div>
  <div class="card lesson" id="lesson"></div>
</div>`;

let scope = null;
let current = 0;
let cleanupWidget = null;

function doneList() { return getState().lessons; }

function renderNav(container) {
  const done = doneList();
  $('#lesson-nav', container).innerHTML = LESSONS.map((l, i) => `
    <button class="lesson-tab ${i === current ? 'on' : ''} ${done.includes(l.id) ? 'done' : ''}" data-lesson="${i}">
      <i>${done.includes(l.id) ? ICON.check : l.no}</i>
      <span><b>第 ${l.no} 课</b>${l.title}</span>
    </button>`).join('');
  $('#lesson-count', container).textContent = done.length;
}

function renderLesson(container) {
  const l = LESSONS[current];
  const done = doneList().includes(l.id);
  const box = $('#lesson', container);
  box.innerHTML = `
    <div class="lesson-head">
      <span class="lesson-no">第 ${l.no} 课</span>
      <h2>${l.title}</h2>
      <p>${l.lead}</p>
    </div>
    <div class="widget" id="widget"></div>
    <div class="lesson-body">
      <ul class="lesson-points">${l.points.map((p) => `<li>${p}</li>`).join('')}</ul>
      <div class="note"><span class="note-icon">${ICON.bulb}</span><span><b>小提示：</b>${l.tip}</span></div>
    </div>
    <div class="row lesson-foot">
      <button class="btn btn-sm" data-act="prev" ${current === 0 ? 'disabled' : ''}>${ICON.left}上一课</button>
      <button class="btn btn-sm" data-act="next" ${current === LESSONS.length - 1 ? 'disabled' : ''}>下一课${ICON.right}</button>
      <span class="spacer"></span>
      <button class="btn ${done ? 'btn-mint' : 'btn-primary'}" data-act="got">${done ? `${ICON.check}这一课我学会了` : `${ICON.check}我明白了`}</button>
    </div>`;
  const w = $('#widget', box);
  if (cleanupWidget) { cleanupWidget(); cleanupWidget = null; }
  cleanupWidget = WIDGETS[l.id](w);
}

const WIDGETS = {
  /* ---------- 第 1 课：四个力的拔河 ---------- */
  balance(root) {
    root.innerHTML = `
      <div class="force-stage">
        <svg viewBox="0 0 480 300" class="force-svg" aria-hidden="true">
          <g transform="translate(40 60)">${AIRLINER_BODY}</g>
          <g id="f-lift" class="force-arrow lift"><line x1="240" y1="150" x2="240" y2="60"/><polygon points="240,40 228,62 252,62"/></g>
          <g id="f-weight" class="force-arrow weight"><line x1="240" y1="150" x2="240" y2="240"/><polygon points="240,260 228,238 252,238"/></g>
          <g id="f-thrust" class="force-arrow thrust"><line x1="240" y1="150" x2="330" y2="150"/><polygon points="350,150 328,138 328,162"/></g>
          <g id="f-drag" class="force-arrow drag"><line x1="240" y1="150" x2="150" y2="150"/><polygon points="130,150 152,138 152,162"/></g>
          <g font-size="13" font-weight="800" text-anchor="middle">
            <text x="290" y="52" fill="#123f3b">升力</text>
            <text x="290" y="258" fill="#161a1b">重力</text>
            <text x="372" y="135" fill="#5e645f">推力</text>
            <text x="108" y="135" fill="#b5462a">阻力</text>
          </g>
        </svg>
        <div class="force-readout" id="force-readout"></div>
      </div>
      <div class="force-controls">
        <div class="field"><label for="fc-thr">油门 <output id="fo-thr"></output></label><input type="range" id="fc-thr" min="0" max="100" value="60"></div>
        <div class="field"><label for="fc-spd">速度 <output id="fo-spd"></output></label><input type="range" id="fc-spd" min="10" max="100" value="70"></div>
        <div class="field"><label for="fc-aoa">机头仰角 <output id="fo-aoa"></output></label><input type="range" id="fc-aoa" min="0" max="15" value="5"></div>
      </div>`;
    const setArrow = (id, dx, dy) => {
      const g = $(id, root);
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const x2 = 240 + dx, y2 = 150 + dy;
      const bx = x2 - ux * 14, by = y2 - uy * 14;
      g.querySelector('line').setAttribute('x2', bx.toFixed(1));
      g.querySelector('line').setAttribute('y2', by.toFixed(1));
      const px = -uy, py = ux;
      g.querySelector('polygon').setAttribute('points',
        `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px * 11).toFixed(1)},${(by + py * 11).toFixed(1)} ${(bx - px * 11).toFixed(1)},${(by - py * 11).toFixed(1)}`);
    };
    const paint = () => {
      const thr = +$('#fc-thr', root).value;
      const spd = +$('#fc-spd', root).value;
      const aoa = +$('#fc-aoa', root).value;
      const v = spd / 100;
      const lift = clamp(v * v * (0.55 + aoa * 0.06) * 100, 0, 160);
      const drag = clamp(v * v * 60 + 8, 0, 130);
      const thrust = thr * 0.9;
      const weight = 100;
      $('#fo-thr', root).textContent = `${thr}%`;
      $('#fo-spd', root).textContent = `${Math.round(spd * 8.6)} 千米/时`;
      $('#fo-aoa', root).textContent = `${aoa}°`;
      setArrow('#f-lift', 0, -lift * 0.62);
      setArrow('#f-weight', 0, weight * 0.62);
      setArrow('#f-thrust', thrust * 0.62, 0);
      setArrow('#f-drag', -drag * 0.62, 0);
      const up = lift - weight, fwd = thrust - drag;
      const vText = up > 4 ? '升力大于重力，飞机向上爬升' : up < -4 ? '升力小于重力，飞机往下掉' : '升力和重力一样大，飞机保持平飞';
      const hText = fwd > 4 ? '推力大于阻力，飞机在加速' : fwd < -4 ? '推力小于阻力，飞机在减速' : '推力和阻力一样大，飞机速度不变';
      $('#force-readout', root).innerHTML = `<span class="pill-v ${up > 4 ? 'up' : up < -4 ? 'down' : 'flat'}">${vText}</span><span class="pill-h ${fwd > 4 ? 'up' : fwd < -4 ? 'down' : 'flat'}">${hText}</span>`;
    };
    $$('input[type="range"]', root).forEach((i) => bindRange(i));
    paint();
    scope.on(root, 'input', paint);
    return () => {};
  },

  /* ---------- 第 2 课：升力与迎角 ---------- */
  lift(root) {
    root.innerHTML = `
      <div class="flow-box"><canvas id="flow-lift" aria-label="气流绕过机翼的动画"></canvas>
        <div class="flow-legend"><span class="slow">流得慢 · 压强大</span><span class="fast">流得快 · 压强小</span><span class="sep">橙红区 · 气流分离</span></div>
      </div>
      <p class="flow-note">流线按儒可夫斯基翼型势流实时计算（含库塔条件）；橙色失速区为简化示意。</p>
      <div class="flow-controls">
        <div class="field"><label for="fl-aoa">迎角 <output id="flo-aoa"></output></label><input type="range" id="fl-aoa" min="0" max="30" value="8"></div>
        <div class="field"><label for="fl-spd">速度 <output id="flo-spd"></output></label><input type="range" id="fl-spd" min="40" max="100" value="90"></div>
        <div class="lift-meter">
          <div class="lift-bar"><i id="lift-fill"></i><b class="lift-mark" style="left:62%"><span>重力</span></b></div>
          <span id="lift-text" class="lift-text"></span>
        </div>
        <div class="cl-chart">
          <svg viewBox="0 0 220 96" aria-hidden="true">
            <rect class="cl-zone" x="104" y="8" width="104" height="72" rx="6"/>
            <line class="cl-axis" x1="12" y1="80" x2="212" y2="80"/>
            <text x="104" y="92" class="cl-tick">15° 失速</text>
            <polyline id="cl-line" class="cl-line" points=""/>
            <circle id="cl-dot" class="cl-dot" r="4" cx="12" cy="80"/>
          </svg>
          <span class="cl-label">迎角越大，升力系数越大；超过 15° 反而下降</span>
        </div>
      </div>`;
    const flow = createAirfoilFlow($('#flow-lift', root));
    const clAt = (a) => (a > 14 ? Math.max(0.18, 1.25 - (a - 14) * 0.075) : 0.35 + a * 0.065);
    const clX = (a) => 12 + (a / 30) * 200;
    const clY = (c) => 80 - (c / 1.5) * 68;
    const clLine = $('#cl-line', root);
    clLine.setAttribute('points', Array.from({ length: 31 }, (_, a) => `${clX(a).toFixed(1)},${clY(clAt(a)).toFixed(1)}`).join(' '));
    const clDot = $('#cl-dot', root);
    const paint = () => {
      const aoa = +$('#fl-aoa', root).value;
      const spd = +$('#fl-spd', root).value;
      const stall = aoa > 14;
      const stallK = clamp((aoa - 14) / 12);
      const cl = clAt(aoa);
      const lift = (spd / 100) ** 2 * cl * 100;
      $('#flo-aoa', root).textContent = `${aoa}°`;
      $('#flo-spd', root).textContent = `${Math.round(spd * 8.6)} 千米/时`;
      $('#lift-fill', root).style.width = `${clamp(lift / 1.6, 0, 100)}%`;
      $('#lift-fill', root).classList.toggle('stall', stall);
      $('#lift-text', root).textContent = stall
        ? `失速！迎角 ${aoa}°，气流从机翼上表面脱开，升力不升反降`
        : lift > 100 ? '升力大于重力，飞机爬升' : '升力小于重力，飞机还飞不起来';
      $('#lift-text', root).classList.toggle('warn', stall);
      clDot.setAttribute('cx', clX(aoa).toFixed(1));
      clDot.setAttribute('cy', clY(cl).toFixed(1));
      flow.set({
        alpha: rad(aoa), speed: spd / 70, stall: stallK,
      });
    };
    $$('input[type="range"]', root).forEach((i) => bindRange(i));
    paint();
    scope.on(root, 'input', paint);
    return () => flow.destroy();
  },

  /* ---------- 第 3 课：发动机四步 ---------- */
  engine(root) {
    root.innerHTML = `
      <div class="engine-stage">
        <svg viewBox="0 0 600 220" class="engine-svg" aria-hidden="true">
          <defs>
            <!-- 云桥适配：发动机舱体平涂 -->
              
            
          </defs>
          <path d="M40 60q0-22 26-22h330q70 0 160 44l-10 14q-80-22-150-22H66q-26 0-26-14z" fill="#dce8e2" stroke="#123f3b" stroke-width="3"/>
          <path d="M40 160q0 22 26 22h330q70 0 160-44l-10-14q-80 22-150 22H66q-26 0-26 14z" fill="#dce8e2" stroke="#123f3b" stroke-width="3"/>
          <rect x="60" y="70" width="380" height="80" rx="10" fill="#fff" stroke="#d6d0c2" stroke-width="2"/>
          ${ENGINE_STEPS.map((s, i) => `<rect class="eng-zone" data-zone="${i}" x="${66 + i * 92}" y="74" width="88" height="72" rx="8" fill="${s.color}"/>`).join('')}
          <g class="eng-fan" stroke="#123f3b" stroke-width="4" stroke-linecap="round">
            <line x1="80" y1="78" x2="80" y2="142"/><line x1="94" y1="78" x2="94" y2="142"/>
          </g>
          <g class="eng-blades" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85">
            ${Array.from({ length: 6 }, (_, i) => `<line x1="${175 + i * 13}" y1="80" x2="${175 + i * 13}" y2="140"/>`).join('')}
          </g>
          <path d="M350 86q16 24 0 48q22-8 30-24q-8-16-30-24z" fill="#b5462a" stroke="#161a1b" stroke-width="2"/>
          <g class="eng-flow" stroke="#123f3b" stroke-width="4" stroke-linecap="round" fill="none">
            <path d="M14 110h30"/><path d="M570 110h22"/>
          </g>
          <g font-size="13" font-weight="800" text-anchor="middle" fill="#161a1b">
            ${ENGINE_STEPS.map((s, i) => `<text x="${110 + i * 92}" y="196">${s.name}</text>`).join('')}
          </g>
        </svg>
        <div class="engine-steps">
          ${ENGINE_STEPS.map((s, i) => `<button class="chip" data-step="${i}"><span class="dot" style="background:${s.color}"></span>${i + 1} ${s.name}</button>`).join('')}
        </div>
        <p class="engine-text" id="engine-text"></p>
      </div>`;
    let step = 0;
    const show = () => {
      $$('.eng-zone', root).forEach((z, i) => z.classList.toggle('on', i === step));
      $$('[data-step]', root).forEach((b, i) => b.classList.toggle('on', i === step));
      $('#engine-text', root).textContent = `${step + 1}. ${ENGINE_STEPS[step].name}：${ENGINE_STEPS[step].text}`;
    };
    show();
    scope.on(root, 'click', (e) => {
      const b = e.target.closest('[data-step]');
      if (b) { step = +b.dataset.step; sfx.click(); show(); }
    });
    return () => {};
  },

  /* ---------- 第 4 课：风洞里的形状 ---------- */
  wind(root) {
    root.innerHTML = `
      <div class="flow-box"><canvas id="flow-wind" aria-label="风洞里气流绕过不同形状的动画"></canvas></div>
      <div class="wind-controls">
        <div class="row" id="shape-chips">
          ${SHAPES.map((s) => `<button class="chip" data-shape="${s.id}">${s.name}</button>`).join('')}
        </div>
        <div class="drag-meter">
          <span>阻力</span>
          <div class="drag-bar"><i id="drag-fill"></i></div>
          <b id="drag-text"></b>
        </div>
        <p class="hint" id="shape-note"></p>
      </div>`;
    const flow = createFlow($('#flow-wind', root));
    let id = 'streamline';
    const paint = () => {
      const s = SHAPES.find((x) => x.id === id);
      $$('[data-shape]', root).forEach((b) => b.classList.toggle('on', b.dataset.shape === id));
      $('#drag-fill', root).style.width = `${clamp((s.drag / 1.2) * 100, 4, 100)}%`;
      $('#drag-text', root).textContent = s.drag < 0.2 ? '很小' : s.drag < 0.7 ? '中等' : '很大';
      $('#shape-note', root).textContent = s.note;
      const cfg = { streamline: { s: 4.2, R: 0.5, turb: 0 }, airfoil: { s: 4.6, R: 0.55, turb: 0 }, circle: { s: 1, R: 0.8, turb: 0.6 }, square: { s: 1, R: 0.85, turb: 0.9 }, plate: { s: 1, R: 0.95, turb: 1.1 } }[id];
      flow.set({ kind: id, s: cfg.s, R: cfg.R, turb: cfg.turb, alpha: id === 'airfoil' ? rad(5) : 0, gamma: id === 'airfoil' ? 0.45 : 0, camber: id === 'airfoil' ? 0.16 : 0, speed: 1 });
    };
    paint();
    scope.on(root, 'click', (e) => {
      const b = e.target.closest('[data-shape]');
      if (b) { id = b.dataset.shape; sfx.pop(); paint(); }
    });
    return () => flow.destroy();
  },
};

export default {
  id: 'forces',
  title: '飞行原理',
  icon: 'wind',

  render(container) {
    scope = makeScope();
    current = 0;
    container.innerHTML = TEMPLATE;
    renderNav(container);
    renderLesson(container);

    scope.on(container, 'click', (e) => {
      const tab = e.target.closest('[data-lesson]');
      if (tab) { current = +tab.dataset.lesson; sfx.click(); renderNav(container); renderLesson(container); return; }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'prev' && current > 0) current--;
      if (a === 'next' && current < LESSONS.length - 1) current++;
      if (a === 'got') {
        const id = LESSONS[current].id;
        if (getState().lessons.includes(id)) return;
        update((s) => addTo(s.lessons, id));
        sfx.good();
      }
      renderNav(container);
      renderLesson(container);
    });
  },

  destroy() {
    if (cleanupWidget) { cleanupWidget(); cleanupWidget = null; }
    if (scope) { scope.dispose(); scope = null; }
  },
};
