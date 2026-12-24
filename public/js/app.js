import T, { LINKS, CENTRES } from './i18n.js';
import { SPECIES, GROUPS, SYNDROMES, BY_ID } from './species.js';
import { draw } from './draw.js';
import { match, average } from './match.js';
import { recognise } from './recognise.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const slug = id => id.toLowerCase().replace(/[^a-z]+/g, '-');
const BY_SLUG = new Map(SPECIES.map(s => [slug(s.id), s]));
const month = new Date().getMonth() + 1;
const inSeason = ({ season: [a, b] }, m = month) => a <= b ? m >= a && m <= b : m >= a || m <= b;
const icon = {
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 12C3 7 7 4 12 4s9 3 9 8zM10 12l-1 7q3 2 6 0l-1-7"/></svg>',
  sos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18"/></svg>',
};

let lang = store.get('pilzner-lang') || (navigator.language?.startsWith('de') ? 'de' : 'en');
let view = 'home', q = '', status = 'all', group = 'all', shots = [], state = null, job = 0;
const t = () => T[lang], name = s => s.name[lang];
const tag = st => `<span class="tag ${st}">${t()[st]}</span>`;
const foam = '<svg class="foam" viewBox="0 0 400 54" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H400V26C392 42 372 42 364 28 352 46 326 44 318 26 306 40 284 38 276 24 266 50 232 54 222 28 212 40 190 40 182 26 172 46 142 46 134 26 124 38 104 38 96 24 86 48 54 50 46 28 36 42 10 42 0 28Z"/></svg>';

function header() {
  const bubbles = Array.from({ length: 14 }, (_, i) => { const r = 5 + (i * 7) % 13; return `<i class="bub" style="left:${(i * 37) % 100}%;width:${r}px;height:${r}px;animation-delay:-${(i * 2.3) % 9}s;--b:${(i * 53) % 90}%"></i>`; }).join('');
  const scene = ['Suillus grevillei', 'Boletus edulis', 'Amanita muscaria', 'Cantharellus cibarius', 'Laccaria amethystina'].map(id => draw(BY_ID.get(id).draw)).join('');
  $('top').className = 'hero' + (view === 'home' ? '' : ' slim');
  $('top').innerHTML = `${bubbles}${foam}<div class="wrap"><div class="bar"><b>Pilzner</b><div class="lang" role="group" aria-label="Sprache / Language">${['de', 'en'].map(l => `<button data-lang="${l}" lang="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join('')}</div></div>
  ${view === 'home' ? `<div class="pitch"><div class="stack"><h1>${t().title}</h1><p>${t().pitch}</p><div class="acts"><button class="shoot" data-snap>${icon.cam}${t().snap}</button></div></div><div class="scene">${scene}</div></div>` : ''}</div>`;
}

const card = s => `<li><button class="card" data-open="${slug(s.id)}"><span class="pic" style="display:block">${draw(s.draw)}</span><strong>${name(s)}</strong><span class="lat" lang="la">${s.id}</span>${tag(s.status)}</button></li>`;

function listHtml() {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = SPECIES.filter(s => (group === 'all' || s.group === group) && (status === 'all' || (status === 'now' ? inSeason(s) : s.status === status))
    && words.every(w => [s.id, s.name.de, s.name.en, ...(s.syn || [])].join(' ').toLowerCase().includes(w)));
  if (!hit.length) return `<p>${t().none}</p>`;
  return Object.keys(GROUPS).map(g => { const l = hit.filter(s => s.group === g); return l.length ? `<div class="group"><h2>${GROUPS[g][lang]}</h2><ul class="grid">${l.map(card).join('')}</ul></div>` : ''; }).join('');
}
const chips = (key, cur, items) => `<div class="chips">${items.map(([v, l]) => `<button data-${key}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;

const VIEWS = {
  home: () => `<div class="warn"><div class="wrap"><p><b>${t().rule}</b></p><button class="link" data-go="help">${t().emergency}</button></div></div>${VIEWS.catalogue()}`,
  catalogue: () => `<section class="wrap"><h2>${t().list}</h2><div class="tools"><input id="q" type="search" autocomplete="off" aria-label="${t().search}" placeholder="${t().search}" value="${esc(q)}">
    ${chips('status', status, [['all', t().all], ['now', t().now], ...['deadly', 'poisonous', 'caution', 'edible'].map(s => [s, t()[s]])])}
    ${chips('group', group, [['all', t().all], ...Object.entries(GROUPS).map(([k, v]) => [k, v[lang]])])}</div><div id="list" aria-live="polite">${listHtml()}</div></section>`,
  help: () => `<section class="wrap sos"><h2>${t().sosT}</h2><a class="call" href="tel:112">${t().call}</a><ol class="steps">${t().sos.map(x => `<li><span>${x}</span></li>`).join('')}</ol>
    <div><h3>${t().giz}</h3><div class="phones">${CENTRES.map(([c, n]) => `<a href="tel:+49${n.replace(/\s/g, '').slice(1)}"><span>${c}</span><b>${n}</b></a>`).join('')}</div></div>
    <div class="prose"><h3>${t().about}</h3>${t().aboutP.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="prose"><h3>${t().sources}</h3><ul>${t().src.map((s, i) => `<li><a href="${LINKS[i]}" target="_blank" rel="noopener">${s}</a></li>`).join('')}</ul></div></section>`,
  result: resultHtml,
};

function resultHtml() {
  const pics = `<div class="stack"><div class="shots">${shots.map(s => `<img src="${s.url}" alt="${t().photoAlt}">`).join('')}</div>
    ${state.done ? `<div class="acts">${shots.length < 4 ? `<button class="shoot" data-more>${icon.cam}${t().more}</button>` : ''}<button class="link" data-snap>${t().again}</button></div><p class="small">${t().moreTip}</p>` : ''}</div>`;
  let main;
  if (state.error) main = `<div class="alert unknown"><p>${t()[state.error]}</p><div class="acts">${state.error === 'errNet' ? `<button class="link" data-retry>${t().retry}</button>` : ''}<button class="link" data-snap>${t().again}</button><button class="link" data-go="catalogue">${t().browse}</button></div></div>`;
  else if (!state.done) main = `<div class="wait" role="status"><div class="glass">${draw(BY_ID.get('Boletus edulis').draw)}</div><p id="waitText">${t().thinking}</p><div class="track" id="waitTrack" hidden><i style="width:0"></i></div></div>`;
  else {
    const r = state.done, names = r.danger.map(name).join(', ');
    main = `<div class="alert ${r.worst}"><h2>${t().dangerT[r.worst]}</h2><p>${names ? t().danger(names) : t()[r.worst + 'D']}</p><p><b>${t().never}</b></p><a href="https://www.dgfm-ev.de" target="_blank" rel="noopener"><b>${t().expert}</b></a></div>
    ${r.unsure ? `<div class="alert caution"><h3>${t().unsureT}</h3><p>${t().unsure}</p></div>` : ''}
    <h2>${t().results}</h2>${r.matches.map(m => {
      const s = m.species, p = Math.max(1, Math.round(m.p * 100)), bar = `<span class="small">${t().share(p)}</span><span class="track" style="display:block"><i style="width:${p}%"></i></span>`;
      if (!s) return `<div class="m"><div><h3 lang="la">${esc(m.id)}</h3>${tag('unknown')}<p class="small">${t().noInfo}</p>${bar}</div></div>`;
      const risky = s.look.map(id => BY_ID.get(id)).filter(x => x.status === 'deadly' || x.status === 'poisonous');
      return `<div class="m"><button data-open="${slug(s.id)}"><span class="pic">${draw(s.draw)}</span><span><h3>${name(s)}</h3><span class="lat" lang="la">${s.id}</span>${tag(s.status)}<br>${bar}</span></button>
        ${risky.length ? `<div><b>${t().compare}</b><ul class="look">${risky.map(lookRow).join('')}</ul></div>` : ''}</div>`;
    }).join('')}`;
  }
  return `<section class="wrap result">${pics}<div class="stack">${main}</div></section>`;
}
const lookRow = s => `<li><button data-open="${slug(s.id)}"><span class="pic">${draw(s.draw)}</span><span><strong>${name(s)}</strong> ${tag(s.status)}<br><span class="small">${s.desc[lang]}</span></span></button></li>`;

function sheet(s) {
  const L = t(), tox = SYNDROMES[s.tox], [a, b] = s.season, cap = x => x[0].toUpperCase() + x.slice(1);
  $('sheet').innerHTML = `<button class="x" data-close aria-label="${L.close}">×</button><div class="plate">${draw(s.draw)}</div><div class="body">
    <div><h2 id="sheetName">${name(s)}</h2><span class="lat" lang="la">${s.id}</span><span class="small">${s.name[lang === 'de' ? 'en' : 'de']}</span></div>
    <div class="verdict ${s.status}"><b>${L[s.status]}</b>${L['v' + cap(s.status)]}</div>
    <p>${s.desc[lang]}</p>
    ${s.note ? `<div><h3>${L.know}</h3><p>${s.note[lang]}</p></div>` : ''}
    ${s.blind ? `<p><b>${L.blind}</b></p>` : ''}
    ${tox ? `<div><h3>${L.poison}</h3><p>${tox[lang]}</p><p><b>${L.onset}: ${tox.onset[lang]}</b></p></div>` : ''}
    <div><h3>${L.look}</h3><ul class="look">${s.look.map(id => lookRow(BY_ID.get(id))).join('')}</ul></div>
    <dl class="facts"><div><dt>${L.where}</dt><dd>${s.where[lang]}</dd></div><div><dt>${L.group}</dt><dd>${GROUPS[s.group][lang]}</dd></div></dl>
    <div><p><b>${L.season}:</b> ${a === 1 && b === 12 ? L.year : `${L.monthNames[a - 1]} – ${L.monthNames[b - 1]}`}</p><div class="year" aria-hidden="true">${[...L.months].map((m, i) => `<i class="${inSeason(s, i + 1) ? 'on' : ''}">${m}</i>`).join('')}</div></div>
    ${s.law ? `<p><b>${L.lawT}:</b> ${L.law}</p>` : ''}
    <p class="small">${L.drawing}</p></div>`;
  $('sheet').setAttribute('aria-labelledby', 'sheetName');
  if (!$('sheet').open) $('sheet').showModal();
  $('sheet').scrollTop = 0;
}

function render() {
  document.documentElement.lang = lang;
  header();
  $('main').innerHTML = VIEWS[view]();
  const cur = view === 'help' ? 'help' : view === 'result' ? '' : 'catalogue';
  $('nav').innerHTML = `<button data-go="home" ${cur === 'catalogue' ? 'aria-current="page"' : ''}>${icon.book}${t().catalogue}</button><button class="snap" data-snap aria-label="${t().snap}">${icon.cam}</button><button data-go="help" ${cur === 'help' ? 'aria-current="page"' : ''}>${icon.sos}${t().help}</button>`;
}
// Both of these can be forbidden when the page is shown inside another one.
function setUrl(u) { try { history.replaceState(null, '', u); } catch { /* keep the old address */ } }
function go(v) { view = v; render(); scrollTo(0, 0); }

let adding = false;
function snap(more) { adding = more; $('photo').value = ''; $('photo').click(); }

async function analyse() {
  const mine = ++job; state = {}; go('result');
  try {
    for (const s of shots) if (!s.probs) {
      const r = await recognise(s.blob, (got, total) => {
        if (mine !== job || !$('waitTrack')) return;
        const mb = n => (n / 1e6).toFixed(0);
        $('waitText').textContent = got < total ? `${t().loading} ${t().mb(mb(got), mb(total))}` : t().thinking;
        $('waitTrack').hidden = !total; $('waitTrack').firstChild.style.width = `${Math.min(100, 100 * got / total)}%`;
      });
      s.probs = r.probs; s.labels = r.labels;
    }
    if (mine !== job) return;
    state = { done: match(average(shots.map(s => s.probs)), shots[0].labels) };
  } catch (e) {
    if (mine !== job) return;
    console.error(e);
    state = { error: e.message === 'model-missing' ? 'errModel' : e.name === 'InvalidStateError' || e.name === 'EncodingError' ? 'errPhoto' : 'errNet' };
  }
  render();
}

$('photo').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  if (!adding || state?.error) { shots.forEach(s => URL.revokeObjectURL(s.url)); shots = []; }
  shots.push({ blob: f, url: URL.createObjectURL(f) });
  analyse();
});
document.addEventListener('click', e => {
  if (e.target === $('sheet')) return $('sheet').close();
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.lang) { lang = d.lang; store.set('pilzner-lang', lang); render(); }
  else if (d.go) { go(d.go); }
  else if ('snap' in d) snap(false);
  else if ('more' in d) snap(true);
  else if ('retry' in d) analyse();
  else if ('close' in d) $('sheet').close();
  else if (d.open) { setUrl('#' + d.open); sheet(BY_SLUG.get(d.open)); }
  else if (d.status || d.group) {
    if (d.status) status = d.status; else group = d.group;
    b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('list').innerHTML = listHtml();
  }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; $('list').innerHTML = listHtml(); } });
$('sheet').addEventListener('close', () => setUrl(location.pathname + location.search));
const fromHash = () => { const s = BY_SLUG.get(location.hash.slice(1)); if (s) sheet(s); };
addEventListener('hashchange', fromHash);

render(); fromHash();
try { navigator.serviceWorker?.register('sw.js').catch(() => { /* needs https */ }); } catch { /* not allowed here */ }
