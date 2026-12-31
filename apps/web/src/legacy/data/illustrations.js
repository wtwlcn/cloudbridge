/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 手绘风格的 SVG 插画（全部用代码画出来，不需要任何图片文件）
const wrap = (inner, vb = '0 0 400 200') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${inner}</svg>`;
const shadow = '<ellipse cx="200" cy="182" rx="140" ry="8" fill="#161a1b" opacity=".12"/>';
const win = (x0, x1, y, step = 16, r = 3.3) => {
  let s = '';
  for (let x = x0; x <= x1; x += step) s += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  return `<g fill="#161a1b">${s}</g>`;
};

const airlinerBody = `
  <path d="M62 92 30 22h42l56 66z" fill="#123f3b"/>
  <path d="m72 50 5-11 5 11 11 2-8 7 2 11-10-6-10 6 2-11-8-7z" fill="#b5462a"/>
  <path d="m58 104-40-8-4 12 48 10z" fill="#d6d0c2"/>
  <path d="M40 108q0-20 26-22h224q50 2 78 26 6 10-6 16l-62 8H84q-44 0-44-28z" fill="#fbf8f0"/>
  <path d="M44 122h322q2 4-4 6l-62 8H84q-36 0-40-14z" fill="#123f3b"/>
  <path d="M44 118h323v4H44z" fill="#b5462a"/>
  <path d="m318 92 28 12-24 2z" fill="#161a1b"/>
  ${win(96, 300, 104)}
  <path d="m196 124-56 42h42l80-40z" fill="#e6e1d4"/>
  <rect x="206" y="138" width="60" height="24" rx="12" fill="#fbf8f0" stroke="#d6d0c2" stroke-width="2"/>
  <rect x="252" y="138" width="14" height="24" rx="7" fill="#123f3b"/>`;

const wideBody = `
  <path d="M44 96 14 16h44l62 68z" fill="#123f3b"/>
  <path d="m52 48 6-13 6 13 13 2-10 8 3 13-12-7-12 7 3-13-10-8z" fill="#b5462a"/>
  <path d="M40 108q0-38 40-40h210q54 4 82 36 6 16-8 26l-64 12H90q-50 0-50-34z" fill="#fbf8f0"/>
  <path d="M44 124h328q0 4-8 6l-64 12H90q-42 0-46-18z" fill="#123f3b"/>
  <path d="M44 119h329v5H44z" fill="#b5462a"/>
  <path d="m324 76 30 16-26 2z" fill="#161a1b"/>
  ${win(96, 300, 84, 17)}
  ${win(96, 300, 102, 17)}
  <path d="m190 130-70 46h50l98-42z" fill="#e6e1d4"/>
  <rect x="146" y="150" width="54" height="22" rx="11" fill="#fbf8f0" stroke="#d6d0c2" stroke-width="2"/>
  <rect x="188" y="156" width="10" height="22" rx="5" fill="#123f3b"/>
  <rect x="218" y="142" width="54" height="22" rx="11" fill="#fbf8f0" stroke="#d6d0c2" stroke-width="2"/>
  <rect x="260" y="142" width="10" height="22" rx="5" fill="#123f3b"/>`;

const fighter = `
  <path d="M14 100v22l26-4z" fill="#ff8a3d"/>
  <path d="M10 106v10l16-3z" fill="#ffd867"/>
  <path d="M78 98 58 58h24l32 38z" fill="#6b7a8c"/>
  <path d="m58 106-22-14 4 14 18 8z" fill="#6b7a8c"/>
  <path d="M40 112 70 96l80-4 222 18-122 14-130 2-68-4z" fill="#8b98a9"/>
  <path d="M150 92q40-20 84 4l-54 4z" fill="#7dd3fc"/>
  <path d="m150 112-52 40h54l100-34z" fill="#6b7a8c"/>
  <path d="m150 100-34 16h34z" fill="#77869a"/>
  <circle cx="300" cy="109" r="4.5" fill="#b5462a"/>
  <path d="M200 104h40" stroke="#ff6b5e" stroke-width="4" stroke-linecap="round"/>`;

const helicopter = `
  <rect x="196" y="34" width="8" height="30" fill="#6b7a8c"/>
  <rect x="40" y="28" width="320" height="8" rx="4" fill="#334155"/>
  <path d="M120 104q0-42 78-42 66 0 72 42 2 32-34 34h-76q-40-2-40-34z" fill="#ff6b5e"/>
  <path d="M198 70q54 2 62 32h-56z" fill="#bae6fd"/>
  <path d="m122 96-92-8-4 10 94 18z" fill="#e2553f"/>
  <circle cx="30" cy="92" r="17" fill="#fbf8f0" opacity=".55"/>
  <path d="M30 76v32M14 92h32" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
  <path d="m156 138-10 24M244 138l10 24" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
  <path d="M122 164h158" stroke="#334155" stroke-width="7" stroke-linecap="round"/>
  <rect x="146" y="104" width="44" height="8" rx="4" fill="#b5462a"/>`;

const drone = `
  <g stroke="#334155" stroke-width="9" stroke-linecap="round"><path d="M110 110 290 80"/><path d="M110 80 290 110"/></g>
  <g fill="#38bdf8" opacity=".75"><ellipse cx="110" cy="76" rx="46" ry="6"/><ellipse cx="290" cy="76" rx="46" ry="6"/><ellipse cx="110" cy="108" rx="46" ry="6"/><ellipse cx="290" cy="108" rx="46" ry="6"/></g>
  <g fill="#334155"><rect x="102" y="76" width="16" height="16" rx="4"/><rect x="282" y="76" width="16" height="16" rx="4"/><rect x="102" y="106" width="16" height="16" rx="4"/><rect x="282" y="106" width="16" height="16" rx="4"/></g>
  <rect x="172" y="72" width="56" height="46" rx="14" fill="#f4f7fb" stroke="#d6d0c2" stroke-width="2.5"/>
  <circle cx="200" cy="92" r="6" fill="#22e06b"/>
  <path d="M186 118v8M214 118v8" stroke="#334155" stroke-width="4"/>
  <circle cx="200" cy="134" r="13" fill="#334155"/><circle cx="200" cy="134" r="5.5" fill="#7dd3fc"/>
  <path d="M150 152q50 14 100 0" stroke="#bcd4ee" stroke-width="3" fill="none" stroke-linecap="round"/>`;

const glider = `
  <path d="m150 104-80-38h30l130 38z" fill="#dbe4ee"/>
  <path d="M64 100 44 66h20l28 32z" fill="#ff6b5e"/>
  <path d="M60 112q0-14 22-14h218q40 2 56 14 4 10-10 12H84q-24 0-24-12z" fill="#fbf8f0" stroke="#dbe4ee" stroke-width="2"/>
  <path d="M300 100q36 2 50 12l-44-2z" fill="#bae6fd"/>
  <path d="m150 112-92 40h38l144-38z" fill="#e8eef5"/>
  <path d="M58 152v-12l24 12z" fill="#ff6b5e"/>
  <path d="M70 138h60" stroke="#ff6b5e" stroke-width="4" stroke-linecap="round"/>`;

const balloon = `
  <path d="M200 18c70 0 100 52 100 78 0 32-38 54-64 68h-72c-26-14-64-36-64-68 0-26 30-78 100-78z" fill="#ff6b5e"/>
  <path d="M200 18c26 0 40 52 40 78 0 32-14 54-22 68h-36c-8-14-22-36-22-68 0-26 14-78 40-78z" fill="#b5462a"/>
  <path d="M200 18c10 0 16 52 16 78 0 32-6 54-10 68h-12c-4-14-10-36-10-68 0-26 6-78 16-78z" fill="#fbf8f0"/>
  <path d="m166 164 12 20M234 164l-12 20" stroke="#6b5a3a" stroke-width="3"/>
  <rect x="176" y="182" width="48" height="20" rx="5" fill="#a9743f"/>
  <path d="M176 190h48" stroke="#8a5c2e" stroke-width="3"/>`;

const airship = `
  <path d="M40 100c0-40 70-56 160-56s160 16 160 56-70 56-160 56S40 140 40 100z" fill="#fbf8f0"/>
  <path d="M40 100c0 28 70 56 160 56s160-28 160-56z" fill="#123f3b"/>
  <path d="M44 98h312" stroke="#b5462a" stroke-width="6"/>
  <path d="M42 78 8 58v84l34-20z" fill="#ff6b5e"/>
  <rect x="168" y="150" width="64" height="22" rx="9" fill="#334155"/>
  <g fill="#bae6fd"><rect x="178" y="155" width="10" height="8" rx="2"/><rect x="195" y="155" width="10" height="8" rx="2"/><rect x="212" y="155" width="10" height="8" rx="2"/></g>
  <path d="M120 80h160" stroke="#123f3b" stroke-width="10" stroke-linecap="round" stroke-dasharray="2 18"/>
  <circle cx="286" cy="80" r="7" fill="#ff6b5e"/>`;

const seaplane = `
  <path d="M96 84 76 48h24l32 32z" fill="#e2553f"/>
  <path d="M90 98q0-16 22-18h168q38 2 56 20 4 8-6 12l-60 6H120q-30 0-30-20z" fill="#b5462a"/>
  <path d="M282 84q30 2 44 16h-42z" fill="#bae6fd"/>
  <rect x="116" y="56" width="176" height="11" rx="5.5" fill="#fbf8f0" stroke="#e2e8f0" stroke-width="2"/>
  <rect x="196" y="84" width="50" height="22" rx="11" fill="#fbf8f0" stroke="#e2e8f0" stroke-width="2"/>
  <path d="M250 72v46" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
  <path d="M150 118v22M290 118v22" stroke="#334155" stroke-width="5"/>
  <path d="M108 140h222q18 0 22-12H108z" fill="#f4f7fb" stroke="#d6d0c2" stroke-width="2.5" stroke-linejoin="round"/>
  ${win(132, 176, 96, 15, 3)}`;

const cargo = `
  <path d="M40 112 26 30h40l54 62z" fill="#123f3b"/>
  <path d="M40 108q0-18 24-20h236v50H84q-44 0-44-30z" fill="#fbf8f0"/>
  <path d="M44 124h256v14H84q-34 0-40-14z" fill="#123f3b"/>
  <path d="M44 119h256v5H44z" fill="#b5462a"/>
  <rect x="296" y="98" width="46" height="32" fill="#10243f"/>
  <rect x="304" y="108" width="18" height="18" fill="#b5462a"/>
  <rect x="325" y="112" width="14" height="14" fill="#c98a4b"/>
  <path d="M300 88q40 2 62 22 6 10-6 18l-56 10z" fill="#f4f7fb" stroke="#d6d0c2" stroke-width="2.5" transform="rotate(-42 300 88)"/>
  ${win(96, 250, 106, 22)}
  <path d="m190 124-50 40h40l76-38z" fill="#e6e1d4"/>
  <rect x="200" y="138" width="56" height="22" rx="11" fill="#fbf8f0" stroke="#d6d0c2" stroke-width="2"/>
  <rect x="242" y="138" width="12" height="22" rx="6" fill="#123f3b"/>`;

const bizjet = `
  <path d="M104 96 82 46h22l38 46z" fill="#123f3b"/>
  <rect x="62" y="42" width="64" height="9" rx="4.5" fill="#123f3b"/>
  <path d="M100 108q0-14 22-16h148q40 2 68 18 6 10-8 14H130q-30 0-30-16z" fill="#fbf8f0" stroke="#e2e8f0" stroke-width="2"/>
  <path d="M270 95q34 2 52 15l-46-2z" fill="#bae6fd"/>
  <path d="M102 118h230" stroke="#b5462a" stroke-width="4"/>
  <path d="m200 116-34 26h30l56-24z" fill="#e6e1d4"/>
  <rect x="206" y="122" width="42" height="17" rx="8.5" fill="#f4f7fb" stroke="#d6d0c2" stroke-width="2"/>
  <path d="m102 114-24 12 34-2z" fill="#e6e1d4"/>
  ${win(150, 254, 104, 22, 3.2)}`;

const rocket = `
  <path d="M184 150 200 194l16-44z" fill="#b5462a"/>
  <path d="M190 150 200 178l10-28z" fill="#ff8a3d"/>
  <path d="M168 118 138 166l30-14zM232 118l30 48-30-14z" fill="#ff6b5e"/>
  <path d="M200 14c22 24 32 56 32 96v40h-64v-40c0-40 10-72 32-96z" fill="#fbf8f0" stroke="#e2e8f0" stroke-width="2"/>
  <path d="M200 14c12 14 20 32 24 52h-48c4-20 12-38 24-52z" fill="#ff6b5e"/>
  <rect x="168" y="96" width="64" height="10" fill="#123f3b"/>
  <circle cx="200" cy="82" r="9" fill="#bae6fd" stroke="#123f3b" stroke-width="3.5"/>
  <path d="M168 150h64" stroke="#d6d0c2" stroke-width="4"/>`;

const paperPlane = `
  <path d="M40 120 360 30 250 180 200 128z" fill="#fbf8f0" stroke="#d6d0c2" stroke-width="3" stroke-linejoin="round"/>
  <path d="M200 128 360 30 250 180z" fill="#dbe4ee"/>
  <path d="M200 128 250 180 216 150z" fill="#b9c6d6"/>`;

export const ART = {
  airliner: wrap(shadow + airlinerBody),
  widebody: wrap(shadow + wideBody),
  fighter: wrap(shadow + fighter),
  helicopter: wrap(shadow + helicopter),
  drone: wrap(shadow + drone),
  glider: wrap(shadow + glider),
  balloon: wrap(shadow + balloon),
  airship: wrap(shadow + airship),
  seaplane: wrap(shadow + seaplane),
  cargo: wrap(shadow + cargo),
  bizjet: wrap(shadow + bizjet),
  rocket: wrap(shadow + rocket),
  paperPlane: wrap(paperPlane),
};

/** 侧视客机（不含地面阴影），用于叠加箭头等标注 */
export const AIRLINER_BODY = airlinerBody;
