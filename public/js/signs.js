// Questions about features a photo often hides. Pure data and functions, covered by tests/.
// A "yes" can only add a warning. No answer ever makes a mushroom safe or removes one.
// Every question restates a feature from the species texts in species.js.
const S = (id, species, de, en) => ({ id, species, de, en });
export const SIGNS = [
  S('sack', ['Amanita phalloides', 'Amanita virosa'], 'Steckt der Stiel unten in einer Knolle mit häutiger Hülle? Lege das Stielende vorsichtig ganz frei.', 'Does the stem end in a bulb inside a skin-like sack? Gently uncover the whole base.'),
  S('white', ['Amanita phalloides', 'Amanita virosa'], 'Sind die Lamellen reinweiß, und hat der Stiel einen Ring?', 'Are the gills pure white, and is there a ring on the stem?'),
  S('cobweb', ['Cortinarius rubellus', 'Cortinarius orellanus'], 'Hat er echte, zimtbraune bis rostbraune Lamellen?', 'Does it have true gills that are cinnamon to rusty brown?'),
  S('silver', ['Galerina marginata'], 'Ist der Stiel unter dem Ring silbrig-faserig statt schuppig?', 'Is the stem silvery and fibrous below the ring, not scaly?'),
  S('small', ['Lepiota brunneoincarnata'], 'Ist der Hut kleiner als etwa 6 cm und rosabraun geschuppt?', 'Is the cap smaller than about 6 cm, with pink-brown scales?'),
  S('brick', ['Inosperma erubescens'], 'Ist der Hut kegelig und eingerissen, oder wird er ziegelrot?', 'Is the cap conical with splits, or turning brick red?'),
  S('bloom', ['Clitocybe rivulosa'], 'Ist er klein und weißlich bereift, mit engen Lamellen, die etwas am Stiel herablaufen?', 'Is it small with a whitish bloom, and crowded gills running slightly down the stem?'),
  S('rolled', ['Paxillus involutus'], 'Ist der Hutrand eingerollt, und werden die Lamellen beim Drücken braun?', 'Is the cap edge rolled in, and do the gills bruise brown?'),
  S('brain', ['Gyromitra esculenta'], 'Ist der Hut wie ein Gehirn gewunden statt wabenartig?', 'Is the cap folded like a brain, not pitted like a honeycomb?'),
  S('flecks', ['Amanita pantherina', 'Amanita muscaria', 'Amanita gemmata', 'Amanita citrina'], 'Hat der Hut helle Flocken oder Fetzen und der Stiel unten eine Knolle?', 'Does the cap have pale flecks or patches, and the stem a bulb at the base?'),
  S('chrome', ['Agaricus xanthodermus'], 'Wird er beim Reiben oder unten im Stiel sofort chromgelb, oder riecht er nach Tinte?', 'Does it turn chrome yellow when rubbed or at the stem base, or smell of ink?'),
  S('rim', ['Chlorophyllum brunneum'], 'Hat die Knolle einen scharfen Rand, und wird das Fleisch rot?', 'Does the bulb have a sharp rim, and does the flesh turn red?'),
  S('redpores', ['Rubroboletus satanas'], 'Sind die Poren blutrot und der Hut blass wie Kreide?', 'Are the pores blood red and the cap pale as chalk?'),
  S('redstem', ['Caloboletus calopus'], 'Sind die Poren gelb, und ist der Stiel leuchtend rot mit hellem Netz?', 'Are the pores yellow, and is the stem bright red with a pale net?'),
  S('redcap', ['Russula emetica'], 'Ist der Hut leuchtend rot und sind Lamellen und Stiel schneeweiß?', 'Is the cap bright red, with snow-white gills and stem?'),
  S('salmon', ['Entoloma sinuatum'], 'Sind die Lamellen gelblich oder lachsrosa, und riecht er nach Mehl?', 'Are the gills yellowish or salmon pink, and does it smell of flour?'),
  S('radish', ['Mycena pura'], 'Riecht er deutlich nach Rettich?', 'Does it smell clearly of radish?'),
  S('sulphur', ['Tricholoma equestre'], 'Sind die Lamellen schwefelgelb und fehlt ein Ring?', 'Are the gills sulphur yellow, with no ring on the stem?'),
  S('greyscale', ['Tricholoma pardinum'], 'Ist der Hut silbergrau mit dunklen Schuppen?', 'Is the cap silver-grey with dark scales?'),
  S('nipple', ['Psilocybe semilanceata'], 'Ist er winzig und spitzkegelig mit einer Warze oben?', 'Is it tiny and sharply conical with a nipple on top?'),
  S('green', ['Hypholoma fasciculare'], 'Haben die Lamellen einen grünlichen Ton?', 'Do the gills have a greenish tinge?'),
  S('wood', ['Omphalotus olearius'], 'Wächst er büschelig an Holz und hat echte, scharfe Lamellen?', 'Does it grow in clusters on wood, with true, sharp-edged gills?'),
  S('dark', ['Scleroderma citrinum'], 'Ist er innen nicht reinweiß, oder hat er eine dicke, zähe Haut?', 'Is the inside anything but pure white, or the skin thick and tough?'),
  S('coral', ['Ramaria formosa'], 'Ist er wie eine Koralle verzweigt, lachsrosa mit gelben Spitzen?', 'Is it branched like coral, salmon pink with yellow tips?'),
];
export const MAX = 4;

// The questions worth asking for a result from match(): deadly species first, in the order of "danger".
export function ask({ danger }) {
  const out = [];
  for (const s of danger) for (const q of SIGNS) if (q.species.includes(s.id) && !out.includes(q)) out.push(q);
  return out.slice(0, MAX);
}

// answers: { [sign id]: 'yes' | 'no' | 'dunno' }. "hits" are the dangerous species a yes points to.
export function weigh(result, answers) {
  const asked = ask(result), ids = new Set(asked.filter(q => answers[q.id] === 'yes').flatMap(q => q.species));
  const hits = result.danger.filter(s => ids.has(s.id));
  return { hits, open: asked.filter(q => !answers[q.id] || answers[q.id] === 'dunno').length, against: hits.length > 0 && !ids.has(result.matches[0].id) };
}
