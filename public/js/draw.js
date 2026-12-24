// Draws a simple mushroom from a species' "draw" field. These are illustrations, not identification aids.
const mix = (hex, to, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
const dark = (c, k = .2) => mix(c, 20, k), light = (c, k = .35) => mix(c, 255, k);

const CAPS = { // [top outline, underside y, half width]
  dome: ['M14 50C12 24 32 13 50 13S88 24 86 50Q50 58 14 50Z', 50, 36],
  flat: ['M8 43C12 27 32 21 50 21S88 27 92 43Q50 52 8 43Z', 43, 42],
  cone: ['M20 51C27 36 40 24 47 11Q50 7 53 11C60 24 73 36 80 51Q50 59 20 51Z', 51, 30],
  bell: ['M22 50C22 30 38 25 44 18Q50 13 56 18C62 25 78 30 78 50Q50 58 22 50Z', 50, 28],
  egg:  ['M31 60C28 28 38 9 50 9S72 28 69 60Q50 66 31 60Z', 60, 19],
};

export function draw([shape, cap, stem, under, extras = '']) {
  const has = x => extras.split(' ').includes(x);
  const id = 'c' + Math.random().toString(36).slice(2, 8);
  let out;
  if (CAPS[shape]) {
    const [d, y, w] = CAPS[shape], h = has('slim') ? 5 : has('fat') ? 13 : 8, by = 91;
    let b = '';
    if (has('volva')) b += `<path d="M${50 - h - 9} 78Q${50 - h - 12} 97 50 97T${50 + h + 9} 78L${50 + h + 2} 84 ${50 + h - 3} 79 50 85 ${50 - h + 3} 79 ${50 - h - 2} 84Z" fill="${light(stem, .3)}" stroke="${dark(stem, .25)}" stroke-width="1"/>`;
    const bulge = has('fat') ? 6 : has('bulb') || has('volva') ? 7 : 1;
    const st = `M${50 - h} ${y - 2}C${50 - h} 70 ${50 - h - bulge} 78 ${50 - h - bulge} 86Q${50 - h - bulge + 2} ${by + 3} 50 ${by + 3}T${50 + h + bulge} 86C${50 + h + bulge} 78 ${50 + h} 70 ${50 + h} ${y - 2}Z`;
    let s = `<path d="${st}" fill="${stem}"/><path d="M${50 + h * .35} ${y}C${50 + h * .35} 72 ${50 + h} 80 ${50 + h * .4} ${by + 3}L${50 + h + bulge + 4} 94V${y}Z" fill="${dark(stem, .16)}" clip-path="url(#${id}s)"/>`;
    if (has('net')) for (let i = 0; i < 5; i++) s += `<path d="M${50 - h - 5} ${60 + i * 6}l${2 * h + 10} 9M${50 + h + 5} ${60 + i * 6}l-${2 * h + 10} 9" stroke="${dark(stem, .28)}" stroke-width=".7" clip-path="url(#${id}s)"/>`;
    if (has('scales')) for (let i = 0; i < 16; i++) s += `<path d="M${50 - h + 1 + (i * 5.3) % (2 * h - 3)} ${58 + i * 2}h2.4" stroke="#3a322b" stroke-width="1.5"/>`;
    if (has('ring')) s += `<path d="M${50 - h - 4} 66Q50 59 ${50 + h + 4} 66L${50 + h + 2} 72Q50 66 ${50 - h - 2} 72Z" fill="${light(stem, .45)}" stroke="${dark(stem, .28)}" stroke-width=".8"/>`;
    // underside, seen from slightly below
    const uy = y - 1, ry = has('fat') ? 9 : 8;
    let u = `<ellipse cx="50" cy="${uy}" rx="${w - 1}" ry="${ry}" fill="${under}"/>`;
    const lines = has('pores') ? '' : Array.from({ length: 19 }, (_, i) => { const a = Math.PI * i / 18; return `M50 ${uy}L${(50 + Math.cos(a) * (w - 1)).toFixed(1)} ${(uy + Math.sin(a) * ry).toFixed(1)}`; }).join('');
    if (has('pores')) for (let i = 0; i < 26; i++) u += `<circle cx="${50 - w + 6 + (i * 13.7) % (2 * w - 12)}" cy="${uy + 2 + (i % 4) * 1.4}" r=".8" fill="${dark(under, .3)}"/>`;
    else if (has('spines')) u += Array.from({ length: 24 }, (_, i) => { const x = 50 - w + 5 + i * (2 * w - 10) / 23, e = Math.sqrt(1 - ((x - 50) / w) ** 2) * ry; return `<path d="M${x - 1.4} ${uy + e - 3}l1.4 7 1.4-7z" fill="${dark(under, .12)}"/>`; }).join('');
    else u += `<path d="${lines}" stroke="${dark(under, has('ridges') ? .3 : .22)}" stroke-width="${has('ridges') ? 1.5 : .8}"/>`;
    let c = `<path d="${d}" fill="${cap}"/><g clip-path="url(#${id})"><path d="M62 5Q82 28 74 62L100 60V0Z" fill="${dark(cap, .18)}"/><path d="M${50 - w * .6} ${y - 14}Q${50 - w * .45} ${y - 27} ${50 - w * .05} ${y - 31}" stroke="${light(cap, has('gloss') ? .75 : .4)}" stroke-width="${has('gloss') ? 5 : 4}" stroke-linecap="round" fill="none"/>`;
    if (has('spots')) c += [[32, 37, 4], [46, 24, 4.5], [62, 32, 5], [47, 40, 4], [75, 41, 4], [22, 46, 3], [62, 46, 3], [35, 25, 2.5], [66, 20, 2.6]].map(([x, z, r]) => `<ellipse cx="${x}" cy="${z}" rx="${r}" ry="${r * .8}" fill="#fffaf0"/>`).join('');
    if (has('flakes')) for (let i = 0; i < 24; i++) c += `<path d="M${10 + (i * 17.3) % 80} ${y - 34 + (i * 7.1) % 33}l3 2.6 3-2.6" stroke="${dark(cap, .42)}" stroke-width="1.7" fill="none"/>`;
    if (has('zones')) c += [.8, .55, .3].map(k => `<ellipse cx="50" cy="${y - 14}" rx="${w * k}" ry="${11 * k}" fill="none" stroke="${dark(cap, .25)}" stroke-width="2"/>`).join('');
    c += '</g>';
    const one = b + s + u + c;
    const tf = has('tall') && shape !== 'egg' ? 'translate(9 4) scale(.82 .94)' : '';
    const defs = `<defs><clipPath id="${id}"><path d="${d}"/></clipPath><clipPath id="${id}s"><path d="${st}"/></clipPath></defs>`;
    out = defs + (has('cluster')
      ? `<g transform="translate(-2 26) scale(.6)">${one}</g><g transform="translate(43 24) scale(.62)">${one}</g><g transform="translate(19 10) scale(.86)">${one}</g>`
      : `<g transform="${tf}">${one}</g>`);
  } else if (shape === 'funnel') {
    const e = has('slim') ? 5 : 8;
    const body = `M12 32C30 48 ${50 - e} 58 ${50 - e} 76L${50 - e + 1} 92Q50 96 ${50 + e - 1} 92L${50 + e} 76C${50 + e} 58 70 48 88 32Z`;
    const ribs = Array.from({ length: 13 }, (_, i) => { const x = 16 + i * 68 / 12; return `M${x.toFixed(1)} 34Q${(50 + (x - 50) * .5).toFixed(1)} 48 ${(50 + (x - 50) * .16).toFixed(1)} 68`; }).join('');
    const one = `<path d="${body}" fill="${stem}"/><path d="M12 32C30 48 ${50 - e} 58 ${50 - e} 68H${50 + e}C${50 + e} 58 70 48 88 32Z" fill="${under}"/><path d="${ribs}" fill="none" stroke="${dark(under, .24)}" stroke-width="${has('ridges') ? 2 : 1}"/>
      <path d="M10 31C8 22 28 24 34 19S62 17 70 20 94 22 90 31C86 40 66 41 50 41S14 40 10 31Z" fill="${cap}"/><path d="M22 29Q36 22 50 25T78 28Q66 36 50 36T22 29Z" fill="${dark(cap, .17)}"/>${has('zones') ? `<path d="M16 29Q50 14 84 29M27 31Q50 22 73 31" fill="none" stroke="${dark(cap, .3)}" stroke-width="1.8"/>` : ''}`;
    out = has('cluster') ? `<g transform="translate(-3 20) scale(.66)">${one}</g><g transform="translate(37 18) scale(.66)">${one}</g><g transform="translate(14 6) scale(.88)">${one}</g>` : one;
  } else out = ODD[shape](cap, stem, under, has);
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
}

const ODD = {
  trumpet: (c, s, u) => `<path d="M14 24C32 40 41 58 43 92Q50 97 57 92C59 58 68 40 86 24Z" fill="${s}"/><path d="M57 92C59 58 68 40 86 24L70 27C58 44 52 66 52 94Z" fill="${u}"/><path d="M12 24C10 14 32 18 40 13S66 14 74 13 92 18 88 25C80 35 20 35 12 24Z" fill="${c}"/><path d="M28 23Q50 14 72 23 62 31 50 31T28 23Z" fill="#17130f"/>`,
  ball: (c, s, u, has) => {
    const p = has('neck') ? 'M50 14C76 14 86 32 80 50 76 64 66 68 65 90Q50 97 35 90C34 68 24 64 20 50 14 32 24 14 50 14Z' : has('big') ? 'M50 12C80 12 95 34 93 58 91 82 72 93 50 93S9 82 7 58C5 34 20 12 50 12Z' : 'M50 28C76 28 88 44 85 62 83 80 68 88 50 88S17 80 15 62C12 44 24 28 50 28Z';
    const w = has('warts') ? Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 5 * Math.sqrt(i); return `<circle cx="${(50 + Math.cos(a) * r * 1.05).toFixed(1)}" cy="${((has('neck') ? 42 : 58) + Math.sin(a) * r * .85).toFixed(1)}" r="1.7" fill="${dark(c, .28)}"/>`; }).join('') : '';
    return `<path d="${p}" fill="${c}"/><path d="M68 18Q92 50 60 92 96 88 93 56 90 24 68 18Z" fill="${u}" opacity=".55"/>${w}<path d="M27 48Q31 31 45 26" stroke="${light(c, .7)}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  },
  shelf: (c, s, u) => [[16, 60, .95], [34, 36, .86], [22, 12, .8]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 20C2 2 28-4 48 0 70 4 80 14 76 24 60 34 18 36 0 20Z" fill="${c}"/><path d="M0 20C18 36 60 34 76 24 70 38 50 42 32 40 14 38 4 32 0 20Z" fill="${u}"/><path d="M10 16Q34 4 66 16" stroke="${light(c, .4)}" stroke-width="3" fill="none"/><path d="M16 23Q40 30 66 23" stroke="${dark(c, .2)}" stroke-width="1.6" fill="none"/></g>`).join('') + `<path d="M4 4Q16 50 6 97H20Q26 50 16 4Z" fill="#6a4a33"/>`,
  ear: (c, s, u) => `<path d="M4 78Q50 66 96 80L95 92Q50 80 4 92Z" fill="#6a4a33"/>` + [[18, 34, .8], [44, 20, 1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M10 52C-10 30 4 0 28 2 52 4 50 34 34 40 26 44 26 54 20 58Z" fill="${c}"/><path d="M14 40C4 26 14 10 28 12 40 14 38 30 28 32 20 34 22 44 14 40Z" fill="${u}"/><path d="M20 28Q20 19 28 19" stroke="${s}" stroke-width="3" fill="none"/></g>`).join(''),
  coral: (c, s, u, has) => has('open')
    ? `<path d="M38 94Q42 74 40 62H60Q58 74 62 94Z" fill="${s}"/>` + [[-34, 46], [-22, 28], [-9, 18], [6, 15], [20, 26], [34, 44]].map(([x, y]) => `<path d="M${50 + x * .25} 72Q${50 + x * .8} 60 ${50 + x} ${y}M${50 + x * .7} 55l${x > 0 ? 9 : -9}-14" stroke="${c}" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="${50 + x}" cy="${y}" r="3.6" fill="${u}"/><circle cx="${50 + x * .7 + (x > 0 ? 9 : -9)}" cy="41" r="3" fill="${u}"/>`).join('')
    : `<path d="M50 14C82 12 96 38 92 60 88 84 68 92 50 92S12 84 8 60C4 38 18 16 50 14Z" fill="${s}"/>` + Array.from({ length: 30 }, (_, i) => { const a = i * 2.4, r = 7 * Math.sqrt(i); return `<path transform="translate(${(48 + Math.cos(a) * r).toFixed(1)} ${(52 + Math.sin(a) * r * .9).toFixed(1)}) rotate(${i * 47})" d="M-6 0Q-3-7 1-2T8 1" stroke="${i % 3 ? c : dark(c, .28)}" stroke-width="4.4" fill="none" stroke-linecap="round"/>`; }).join(''),
  comb: (c, s, u) => `<path d="M39 60Q42 80 36 92 50 98 64 92 58 80 61 60Z" fill="${s}"/><path d="M50 7C68 9 77 32 74 50 71 66 60 69 50 69S29 66 26 50C23 32 32 9 50 7Z" fill="${c}"/>` + [[44, 17], [57, 19], [36, 30], [50, 31], [64, 32], [33, 45], [45, 46], [58, 46], [69, 46], [39, 59], [51, 60], [62, 59]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${4 + i % 2}" ry="5.6" fill="${u}"/>`).join(''),
  brain: (c, s, u) => `<path d="M36 60Q40 80 33 92 50 98 68 92 60 80 64 60Z" fill="${s}"/><path d="M50 14C62 8 84 18 84 36 94 50 80 70 64 66 54 72 40 70 34 66 16 68 8 50 17 38 14 20 36 8 50 14Z" fill="${c}"/><path d="M26 30Q38 20 42 32T30 48M48 20Q60 20 54 32T62 46 48 60M70 26Q80 32 70 40T76 56M24 56Q34 50 40 60" stroke="${u}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
};
