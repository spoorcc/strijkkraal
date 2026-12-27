import { LEEG, PALET, frisOp, kiesKralen, klem, legPlaatje, telKralen, zonderAchtergrond } from './kraal.js';

const $ = (id) => document.getElementById(id);
const doek = $('doek');
const minderBeweging = matchMedia('(prefers-reduced-motion: reduce)');

const MIN_PINNEN = 5;
const MAX_PINNEN = 100;
const GROOT_BORD = 29;
const PLAAT = '#dbe6e1';
const STAPPEN = ['plaatje', 'bord', 'kleuren', 'maken'];

const BORDEN = [
  { naam: 'Klein', pinnen: 14, borden: 1, maat: 32 },
  { naam: 'Groot', pinnen: 29, borden: 1, maat: 56 },
  { naam: '4 grote', pinnen: 58, borden: 4, maat: 38 },
];

const VOORBEELDEN = {
  '🦄': 'eenhoorn', '🐸': 'kikker', '🍓': 'aardbei', '🌈': 'regenboog',
  '🦖': 'dinosaurus', '🐠': 'vis', '❤️': 'hart', '🚀': 'raket',
  '🍄': 'paddenstoel', '⭐': 'ster', '🐼': 'panda', '🦋': 'vlinder',
};

const staat = {
  beeld: null, // { lagen: canvassen van klein naar groot, breed, hoog }
  kijk: { zoom: 1, midX: 0.5, midY: 0.5 },
  zonderAchtergrond: false,
  breed: GROOT_BORD,
  hoog: GROOT_BORD,
  kleuren: new Set(PALET.filter((k) => !k.extra).map((k) => k.id)),
  uitgelicht: null,
  gestreken: 0, // 0 tot 1: hoe ver de strijkbout over het bord is
  stap: 'plaatje',
};

let raster = new Int16Array(0); // per pin een plek in PALET, of LEEG
let ligging = null;

/* ---------- Bewaren op dit apparaat ---------- */

// Een bord leggen duurt lang. Gaat de pagina tussendoor dicht, dan komt precies
// hetzelfde voorbeeld terug. Alles blijft in deze browser.
function onthoud() {
  try {
    const { breed, hoog, kleuren, kijk, stap } = staat;
    localStorage.setItem('strijkkraal', JSON.stringify({
      breed, hoog, kleuren: [...kleuren], kijk, stap, zonderAchtergrond: staat.zonderAchtergrond,
    }));
  } catch { /* zonder opslag werkt alles ook, het wordt alleen niet onthouden */ }
}

function onthoudPlaatje(c) {
  try {
    localStorage.setItem('strijkkraal-plaatje', c.toDataURL('image/png'));
  } catch {
    try { localStorage.removeItem('strijkkraal-plaatje'); } catch { /* geen opslag */ }
  }
}

async function haalTerug() {
  try {
    const oud = JSON.parse(localStorage.getItem('strijkkraal'));
    if (!oud) return;
    staat.breed = heelPinnen(oud.breed) ?? staat.breed;
    staat.hoog = heelPinnen(oud.hoog) ?? staat.hoog;
    const bekend = new Set(PALET.map((k) => k.id));
    if (Array.isArray(oud.kleuren)) staat.kleuren = new Set(oud.kleuren.filter((id) => bekend.has(id)));

    const plaatje = localStorage.getItem('strijkkraal-plaatje');
    if (!plaatje) return;
    const img = new Image();
    img.src = plaatje;
    await img.decode();
    const c = maakDoek(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, 0, 0);
    zetBeeld(c);
    const { zoom, midX, midY } = oud.kijk ?? {};
    if ([zoom, midX, midY].every(Number.isFinite)) staat.kijk = { zoom, midX, midY };
    staat.zonderAchtergrond = oud.zonderAchtergrond === true;
    if (STAPPEN.includes(oud.stap)) staat.stap = oud.stap;
  } catch { /* onleesbaar: begin gewoon opnieuw */ }
}

function heelPinnen(waarde) {
  const n = Math.round(Number(waarde));
  return waarde !== '' && Number.isFinite(n) && n > 0 ? klem(n, MIN_PINNEN, MAX_PINNEN) : null;
}

/* ---------- Plaatje openen ---------- */

function maakDoek(breed, hoog) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(breed));
  c.height = Math.max(1, Math.round(hoog));
  return c;
}

async function openBestand(bestand) {
  if (!bestand) return;
  meld('');
  const url = URL.createObjectURL(bestand);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Een svg zonder afmetingen meldt 0 bij 0
    const breed = img.naturalWidth || 800, hoog = img.naturalHeight || 800;
    const schaal = Math.min(1, 800 / Math.max(breed, hoog));
    const c = maakDoek(breed * schaal, hoog * schaal);
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
    neemBeeld(c);
  } catch {
    meld('Dit plaatje lukt niet. Kies een ander.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function openVoorbeeld(teken) {
  const c = maakDoek(360, 360);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.font = '256px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(teken, 180, 190);
  neemBeeld(c);
}

function neemBeeld(bron) {
  const eerste = !staat.beeld;
  const { doek: c, doorzichtig } = knipLeegWeg(bron);
  if (!doorzichtig) {
    const ctx = c.getContext('2d');
    const beeld = ctx.getImageData(0, 0, c.width, c.height);
    frisOp(beeld.data);
    ctx.putImageData(beeld, 0, 0);
  }
  zetBeeld(c);
  onthoudPlaatje(c);
  // Een los figuur moet er helemaal op passen, een foto vult het bord.
  staat.kijk = { zoom: doorzichtig ? 0 : 1, midX: 0.5, midY: 0.5 };
  staat.zonderAchtergrond = false;
  meld('');
  ververs();
  houdWakker();
  // De knoppen voor het eerste plaatje komen boven de voorbeelden te staan: laat ze zien.
  if (eerste) $('paneel-plaatje').scrollTop = 0;
}

function zetBeeld(c) {
  // Steeds gehalveerde kopieën: verkleinen in één grote sprong slaat pixels over.
  const lagen = [c];
  for (let vorige = c; Math.min(vorige.width, vorige.height) > 64; vorige = lagen[0]) {
    const helft = maakDoek(vorige.width / 2, vorige.height / 2);
    helft.getContext('2d').drawImage(vorige, 0, 0, helft.width, helft.height);
    lagen.unshift(helft);
  }
  staat.beeld = { lagen, breed: c.width, hoog: c.height };
}

// Haalt doorzichtige randen weg, zodat een figuur het bord goed vult.
function knipLeegWeg(bron) {
  const { width: b, height: h } = bron;
  const { data } = bron.getContext('2d').getImageData(0, 0, b, h);
  let x0 = b, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < b; x++) {
      if (data[(y * b + x) * 4 + 3] < 40) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) throw new Error('leeg plaatje');
  if (x0 === 0 && y0 === 0 && x1 === b - 1 && y1 === h - 1) return { doek: bron, doorzichtig: false };
  const uit = maakDoek(x1 - x0 + 1, y1 - y0 + 1);
  uit.getContext('2d').drawImage(bron, -x0, -y0);
  return { doek: uit, doorzichtig: true };
}

/* ---------- Rekenen ---------- */

const meetDoek = maakDoek(1, 1);
const meetCtx = meetDoek.getContext('2d', { willReadFrequently: true });

function reken() {
  const { breed, hoog, beeld } = staat;
  if (!beeld) {
    raster = new Int16Array(breed * hoog).fill(LEEG);
    ligging = null;
    return;
  }
  ligging = legPlaatje(beeld, { breed, hoog }, staat.kijk);
  staat.kijk = ligging.kijk;

  const stap = Math.max(breed, hoog) > 60 ? 6 : 8;
  meetDoek.width = breed * stap;
  meetDoek.height = hoog * stap;
  const doelBreed = ligging.breed * stap;
  const laag = beeld.lagen.find((l) => l.width >= doelBreed) ?? beeld.lagen[beeld.lagen.length - 1];
  meetCtx.imageSmoothingQuality = 'high';
  meetCtx.drawImage(laag, ligging.x * stap, ligging.y * stap, doelBreed, ligging.hoog * stap);
  const { data } = meetCtx.getImageData(0, 0, meetDoek.width, meetDoek.height);

  const plekken = PALET.map((_, i) => i).filter((i) => staat.kleuren.has(PALET[i].id));
  raster = kiesKralen(data, breed, hoog, stap, plekken.map((i) => PALET[i].hex)).map((k) => (k === LEEG ? LEEG : plekken[k]));
  if (staat.zonderAchtergrond) raster = zonderAchtergrond(raster, breed, hoog);
}

/* ---------- Tekenen ---------- */

const mengMet = (hex, doel, deel) =>
  `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - deel) + doel * deel)).join()})`;

const stempels = new Map();

// Eén kraal van bovenaf. smelt 0 = los op de pin, 1 = gestreken.
function kraalStempel(hex, cel, smelt) {
  const sleutel = `${hex}|${cel}|${smelt}`;
  let c = stempels.get(sleutel);
  if (c) return c;
  if (stempels.size > 600) stempels.clear();
  c = maakDoek(cel, cel);
  const ctx = c.getContext('2d');
  const m = cel / 2;
  const straal = cel * (0.47 + 0.04 * smelt);
  const hoek = straal * (1 - 0.55 * smelt);
  const gat = cel * (0.21 - 0.12 * smelt);

  // arcTo in plaats van roundRect: dat laatste kennen oudere tablets niet.
  const a = m - straal, b = m + straal;
  ctx.beginPath();
  ctx.moveTo(m, a);
  ctx.arcTo(b, a, b, b, hoek);
  ctx.arcTo(b, b, a, b, hoek);
  ctx.arcTo(a, b, a, a, hoek);
  ctx.arcTo(a, a, b, a, hoek);
  ctx.closePath();
  ctx.fillStyle = hex;
  ctx.fill();
  ctx.lineWidth = Math.max(1, cel * 0.05);
  ctx.strokeStyle = mengMet(hex, 0, 0.22 * (1 - 0.6 * smelt));
  if (smelt < 1) ctx.stroke();

  ctx.beginPath();
  ctx.arc(m, m, cel * 0.35, Math.PI * 1.05, Math.PI * 1.6);
  ctx.lineWidth = cel * 0.07;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.6 * (1 - smelt * 0.8);
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(m, m, gat, 0, Math.PI * 2);
  ctx.fillStyle = mengMet(hex, 0, 0.4);
  ctx.fill();
  if (smelt < 0.5) pin(ctx, m, m, cel);
  stempels.set(sleutel, c);
  return c;
}

function pin(ctx, x, y, cel) {
  ctx.beginPath();
  ctx.arc(x, y, cel * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

function tekenBord(c, cel, { rand = cel / 2, plaat = PLAAT, uitgelicht = null, gestreken = 0, nummers = false } = {}) {
  const { breed, hoog } = staat;
  c.width = Math.round(breed * cel + rand * 2);
  c.height = Math.round(hoog * cel + rand * 2);
  const ctx = c.getContext('2d');
  if (plaat) {
    ctx.fillStyle = plaat;
    ctx.fillRect(0, 0, c.width, c.height);
  }

  for (let y = 0; y < hoog; y++) {
    for (let x = 0; x < breed; x++) {
      const px = rand + x * cel, py = rand + y * cel;
      const k = raster[y * breed + x];
      if (k === LEEG) {
        ctx.beginPath();
        ctx.arc(px + cel / 2, py + cel / 2 + cel * 0.05, cel * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = '#a9bdb5';
        ctx.fill();
        pin(ctx, px + cel / 2, py + cel / 2, cel);
        continue;
      }
      // De bout loopt van links naar rechts; kolommen achter hem smelten.
      const smelt = Math.round(klem((gestreken * (breed + 4) - x) / 4, 0, 1) * 6) / 6;
      ctx.globalAlpha = uitgelicht !== null && uitgelicht !== k ? 0.14 : 1;
      ctx.drawImage(kraalStempel(PALET[k].hex, cel, smelt), px, py);
      ctx.globalAlpha = 1;
    }
  }

  // Naden tussen losse borden die aan elkaar geklikt zijn
  ctx.fillStyle = 'rgba(13, 74, 64, 0.45)';
  const naad = Math.max(1, Math.round(cel * 0.12));
  if (breed > GROOT_BORD && breed % GROOT_BORD === 0) {
    for (let x = GROOT_BORD; x < breed; x += GROOT_BORD) ctx.fillRect(Math.round(rand + x * cel - naad / 2), 0, naad, c.height);
  }
  if (hoog > GROOT_BORD && hoog % GROOT_BORD === 0) {
    for (let y = GROOT_BORD; y < hoog; y += GROOT_BORD) ctx.fillRect(0, Math.round(rand + y * cel - naad / 2), c.width, naad);
  }

  if (nummers) {
    ctx.fillStyle = '#000';
    ctx.font = `${Math.round(cel * 0.6)}px Andika, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let x = 5; x <= breed; x += 5) ctx.fillText(x, rand + (x - 0.5) * cel, rand / 2);
    for (let y = 5; y <= hoog; y += 5) ctx.fillText(y, rand / 2, rand + (y - 0.5) * cel);
  }
}

function teken() {
  const vak = $('bord').getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const cel = Math.max(3, Math.floor(Math.min((vak.width * dpr) / (staat.breed + 1), ((vak.height - 5) * dpr) / (staat.hoog + 1))));
  tekenBord(doek, cel, { uitgelicht: staat.uitgelicht, gestreken: staat.gestreken });
  doek.style.width = `${doek.width / dpr}px`;
  doek.style.height = `${doek.height / dpr}px`;
}

// Een losse kraal voor knoppen en voor op papier
function kraalSvg(hex) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15.5" fill="none" stroke="${mengMet(hex, 0, 0.22)}" stroke-width="15"/><circle cx="24" cy="24" r="15.5" fill="none" stroke="${hex}" stroke-width="12.5"/><path d="M11 19a14.5 14.5 0 0 1 11-9" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/></svg>`;
}

/* ---------- Scherm bijwerken ---------- */

function ververs() {
  staat.gestreken = 0;
  staat.uitgelicht = null;
  stopStrijken();
  reken();
  teken();
  werkPanelenBij();
  onthoud();
}

function meld(tekst) {
  $('melding').textContent = tekst;
}

function kralenTekst(n) {
  return n === 1 ? '1 kraal' : `${n.toLocaleString('nl-NL')} kralen`;
}

function werkPanelenBij() {
  const heeftBeeld = !!staat.beeld;
  $('app').classList.toggle('met-beeld', heeftBeeld);

  for (const stap of STAPPEN) {
    const actief = stap === staat.stap;
    const tab = $(`tab-${stap}`);
    tab.setAttribute('aria-selected', actief);
    tab.tabIndex = actief ? 0 : -1;
    $(`paneel-${stap}`).hidden = !actief;
  }
  $('tab-maken').disabled = !heeftBeeld;
  $('verder').hidden = !heeftBeeld || staat.stap === 'maken';

  $('met-plaatje').hidden = !heeftBeeld;
  document.querySelector('#paneel-plaatje > h2').textContent = heeftBeeld ? 'Of neem een van deze' : 'Geen plaatje? Neem een van deze';
  $('kleiner').disabled = !ligging || ligging.kleinst;
  $('groter').disabled = !ligging || ligging.grootst;
  $('achtergrond').setAttribute('aria-checked', staat.zonderAchtergrond);

  for (const knop of $('borden').children) {
    const pinnen = Number(knop.dataset.pinnen);
    knop.setAttribute('aria-pressed', pinnen === staat.breed && pinnen === staat.hoog);
  }
  for (const kant of ['breed', 'hoog']) $(`aantal-${kant}`).value = staat[kant];
  for (const knop of $('kleuren').children) knop.setAttribute('aria-pressed', staat.kleuren.has(knop.dataset.kleur));

  const aantal = [...telKralen(raster)].sort((a, b) => b[1] - a[1]);
  const totaal = aantal.reduce((som, [, n]) => som + n, 0);
  $('totaal').textContent = `Je hebt ${kralenTekst(totaal)} nodig`;
  $('nodig').replaceChildren(...aantal.map(([k, n]) => {
    const knop = kraalKnop(PALET[k], `<b>${n.toLocaleString('nl-NL')}</b>${PALET[k].naam}`);
    knop.setAttribute('aria-pressed', staat.uitgelicht === k);
    knop.onclick = () => {
      staat.uitgelicht = staat.uitgelicht === k ? null : k;
      teken();
      for (const ander of $('nodig').children) ander.setAttribute('aria-pressed', ander === knop && staat.uitgelicht === k);
    };
    return knop;
  }));
  $('strijk').querySelector('span').textContent = staat.gestreken ? 'Terug' : 'Strijken';
  for (const id of ['strijk', 'print', 'opslaan']) $(id).disabled = !totaal;

  if (heeftBeeld && !staat.kleuren.size) meld('Tik op een kleur die je hebt');
  else if ($('melding').textContent.startsWith('Tik op een kleur')) meld('');
  doek.setAttribute('aria-label', heeftBeeld
    ? `Voorbeeld van ${staat.breed} bij ${staat.hoog} pinnen met ${kralenTekst(totaal)}. Schuif met de pijltjes.`
    : `Leeg bord van ${staat.breed} bij ${staat.hoog} pinnen`);
}

function naarStap(stap) {
  if (stap === 'maken' && !staat.beeld) return;
  if (staat.uitgelicht !== null) {
    staat.uitgelicht = null;
    teken();
  }
  staat.stap = stap;
  werkPanelenBij();
  onthoud();
  $(`paneel-${stap}`).scrollTop = 0;
}

/* ---------- Knoppen ---------- */

function kraalKnop(kleur, tekst) {
  const knop = document.createElement('button');
  knop.dataset.kleur = kleur.id;
  knop.innerHTML = `<span class="kraal">${kraalSvg(kleur.hex)}</span>${tekst}`;
  return knop;
}

function maakKnoppen() {
  $('voorbeelden').append(...Object.entries(VOORBEELDEN).map(([teken, naam]) => {
    const knop = document.createElement('button');
    knop.textContent = teken;
    knop.setAttribute('aria-label', naam);
    knop.onclick = () => openVoorbeeld(teken);
    return knop;
  }));

  $('borden').append(...BORDEN.map(({ naam, pinnen, borden, maat }) => {
    const knop = document.createElement('button');
    knop.dataset.pinnen = pinnen;
    const mini = `<i style="width:${maat}px;height:${maat}px"></i>`.repeat(borden);
    knop.innerHTML = `<span class="mini ${borden > 1 ? 'vier' : ''}">${mini}</span><span>${naam}<br><small>${pinnen} × ${pinnen}</small></span>`;
    knop.onclick = () => zetBord(pinnen, pinnen);
    return knop;
  }));

  const pijl = { breed: 'M3 12h18M7 7.5 2.5 12 7 16.5M17 7.5l4.5 4.5-4.5 4.5', hoog: 'M12 3v18M7.5 7 12 2.5 16.5 7M7.5 17l4.5 4.5 4.5-4.5' };
  for (const kant of ['breed', 'hoog']) {
    const rij = document.createElement('div');
    rij.className = 'teller';
    rij.innerHTML = `
      <span><svg class="icoon" viewBox="0 0 24 24"><path d="${pijl[kant]}"/></svg>${kant === 'breed' ? 'Breed' : 'Hoog'}</span>
      <button class="knop" aria-label="${kant}: een pin minder"><svg class="icoon"><use href="#i-min"/></svg></button>
      <input id="aantal-${kant}" type="text" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Pinnen ${kant}">
      <button class="knop" aria-label="${kant}: een pin meer"><svg class="icoon"><use href="#i-plus"/></svg></button>`;
    const [min, plus] = rij.querySelectorAll('button');
    const zet = (n) => zetBord(kant === 'breed' ? n : staat.breed, kant === 'hoog' ? n : staat.hoog);
    houdVast(min, () => zet(staat[kant] - 1));
    houdVast(plus, () => zet(staat[kant] + 1));
    const veld = rij.querySelector('input');
    veld.onfocus = () => veld.select();
    veld.onchange = () => zet(heelPinnen(veld.value) ?? staat[kant]);
    veld.onkeydown = (e) => { if (e.key === 'Enter') veld.blur(); };
    $('tellers').append(rij);
  }

  $('kleuren').append(...PALET.map((kleur) => {
    const knop = kraalKnop(kleur, kleur.naam);
    knop.onclick = () => {
      if (!staat.kleuren.delete(kleur.id)) staat.kleuren.add(kleur.id);
      ververs();
    };
    return knop;
  }));
}

function zetBord(breed, hoog) {
  staat.breed = klem(breed, MIN_PINNEN, MAX_PINNEN);
  staat.hoog = klem(hoog, MIN_PINNEN, MAX_PINNEN);
  ververs();
}

// Vasthouden telt door, zodat je niet dertig keer hoeft te tikken.
function houdVast(knop, doe) {
  let wacht;
  const stop = () => clearTimeout(wacht);
  const herhaal = () => {
    doe();
    wacht = setTimeout(herhaal, 90);
  };
  knop.onpointerdown = (e) => {
    if (e.button) return;
    stop();
    doe();
    wacht = setTimeout(herhaal, 450);
  };
  knop.onpointerup = knop.onpointerleave = knop.onpointercancel = stop;
  knop.oncontextmenu = (e) => e.preventDefault();
  knop.onclick = (e) => { if (e.detail === 0) doe(); }; // toetsenbord
}

function zoom(factor) {
  if (!staat.beeld) return;
  staat.kijk = { ...staat.kijk, zoom: staat.kijk.zoom * factor };
  ververs();
}

function schuif(dx, dy) {
  if (!ligging) return;
  staat.kijk = { ...staat.kijk, midX: staat.kijk.midX - dx / ligging.breed, midY: staat.kijk.midY - dy / ligging.hoog };
  ververs();
}

/* ---------- Schuiven en knijpen op het bord ---------- */

const vingers = new Map();
let rest = { x: 0, y: 0 };

const vingerAfstand = () => {
  const [a, b] = [...vingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

doek.onpointerdown = (e) => {
  if (!staat.beeld) return;
  doek.setPointerCapture(e.pointerId);
  vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  rest = { x: 0, y: 0 };
};
doek.onpointermove = (e) => {
  const vorige = vingers.get(e.pointerId);
  if (!vorige) return;
  const nu = { x: e.clientX, y: e.clientY };
  if (vingers.size === 2) {
    const eerst = vingerAfstand();
    vingers.set(e.pointerId, nu);
    if (eerst > 0) zoom(vingerAfstand() / eerst);
    return;
  }
  vingers.set(e.pointerId, nu);
  // Per hele pin verschuiven: dan schuift het patroon mee zonder te flikkeren.
  const cel = doek.clientWidth / (staat.breed + 1);
  rest.x += (nu.x - vorige.x) / cel;
  rest.y += (nu.y - vorige.y) / cel;
  const dx = Math.trunc(rest.x), dy = Math.trunc(rest.y);
  if (dx || dy) {
    rest.x -= dx;
    rest.y -= dy;
    schuif(dx, dy);
  }
};
doek.onpointerup = doek.onpointercancel = (e) => vingers.delete(e.pointerId);
doek.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1.08 : 1 / 1.08);
}, { passive: false });
doek.onkeydown = (e) => {
  const kant = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!kant) return;
  e.preventDefault();
  schuif(...kant);
};

/* ---------- Strijken, printen, opslaan ---------- */

let strijkBeurt = 0;

function stopStrijken() {
  strijkBeurt++;
  $('strijkbout').style.visibility = 'hidden';
}

function strijk() {
  stopStrijken();
  staat.uitgelicht = null;
  werkPanelenBij();
  if (staat.gestreken || minderBeweging.matches) {
    staat.gestreken = staat.gestreken ? 0 : 1;
    teken();
    werkPanelenBij();
    return;
  }
  const beurt = strijkBeurt;
  const bout = $('strijkbout');
  const vak = $('bord').getBoundingClientRect(), plaat = doek.getBoundingClientRect();
  const boutBreed = plaat.width * 0.34;
  bout.style.width = `${boutBreed}px`;
  bout.style.visibility = 'visible';
  const begin = performance.now();
  const beeldje = (nu) => {
    if (beurt !== strijkBeurt) return;
    const t = klem((nu - begin) / 1800, 0, 1);
    staat.gestreken = Math.max(t, 0.001);
    const x = plaat.left - vak.left + t * plaat.width - boutBreed * 0.6;
    const y = Math.sin(t * Math.PI * 5) * plaat.height * 0.28 - boutBreed * 0.37;
    bout.style.transform = `translate(${x}px, ${y}px)`;
    teken();
    if (t < 1) return requestAnimationFrame(beeldje);
    stopStrijken();
    werkPanelenBij();
  };
  requestAnimationFrame(beeldje);
}

async function print() {
  const cel = Math.max(16, Math.min(40, Math.floor(3000 / (Math.max(staat.breed, staat.hoog) + 2))));
  const c = maakDoek(1, 1);
  tekenBord(c, cel, { rand: cel, plaat: null, nummers: true });
  const img = new Image();
  img.src = c.toDataURL('image/png');
  await img.decode();
  // Gewone (midi) kralen zijn 5 mm: past het op A4, dan komt het op ware grootte.
  const mm = Math.min(5, 188 / (staat.breed + 2), 205 / (staat.hoog + 2));
  img.style.width = `${(staat.breed + 2) * mm}mm`;
  const lijst = document.createElement('ul');
  for (const [k, n] of [...telKralen(raster)].sort((a, b) => b[1] - a[1])) {
    const li = document.createElement('li');
    li.innerHTML = `${kraalSvg(PALET[k].hex)}<span><b>${n}</b> ${PALET[k].naam}</span>`;
    lijst.append(li);
  }
  $('papier').replaceChildren(img, lijst);
  window.print();
}

function opslaan() {
  const c = maakDoek(1, 1);
  tekenBord(c, Math.max(20, Math.floor(1200 / Math.max(staat.breed, staat.hoog))), { gestreken: staat.gestreken });
  c.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'strijkkraal.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  }, 'image/png');
}

/* ---------- Scherm aan laten ---------- */

// Tijdens het leggen raakt niemand de tablet aan. Het scherm blijft aan zolang er een
// plaatje op het bord ligt, tot twee uur na de laatste aanraking (anders loopt een
// vergeten tablet leeg).
const TWEE_UUR = 2 * 60 * 60 * 1000;
let wakker = null;
let vraagtAan = false;
let laatsteTik = Date.now();

async function houdWakker() {
  if (!staat.beeld || document.hidden || wakker || vraagtAan || !navigator.wakeLock) return;
  vraagtAan = true;
  try {
    wakker = await navigator.wakeLock.request('screen');
    wakker.addEventListener('release', () => { wakker = null; });
  } catch { /* mag niet van het apparaat; bij de volgende tik proberen we het weer */ }
  vraagtAan = false;
}

for (const soort of ['pointerup', 'keyup']) {
  addEventListener(soort, () => {
    laatsteTik = Date.now();
    houdWakker();
  });
}
// De browser laat los als je naar een andere app gaat.
document.addEventListener('visibilitychange', houdWakker);
setInterval(() => {
  if (wakker && Date.now() - laatsteTik > TWEE_UUR) wakker.release();
}, 60_000);

/* ---------- Alles aansluiten ---------- */

$('bestand').onchange = (e) => {
  openBestand(e.target.files[0]);
  e.target.value = ''; // zelfde plaatje nog eens kiezen moet ook werken
};
$('stappen').onclick = (e) => {
  const tab = e.target.closest('[data-stap]');
  if (tab) naarStap(tab.dataset.stap);
};
$('stappen').onkeydown = (e) => {
  const kant = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!kant) return;
  const doel = STAPPEN[klem(STAPPEN.indexOf(staat.stap) + kant, 0, 3)];
  naarStap(doel);
  $(`tab-${staat.stap}`).focus();
};
$('verder').onclick = () => naarStap(STAPPEN[STAPPEN.indexOf(staat.stap) + 1]);
$('kleiner').onclick = () => zoom(1 / 1.2);
$('groter').onclick = () => zoom(1.2);
$('achtergrond').onclick = () => {
  staat.zonderAchtergrond = !staat.zonderAchtergrond;
  ververs();
};
$('alles-aan').onclick = () => {
  staat.kleuren = new Set(PALET.map((k) => k.id));
  ververs();
};
$('alles-uit').onclick = () => {
  staat.kleuren.clear();
  ververs();
};
$('strijk').onclick = strijk;
$('print').onclick = print;
$('opslaan').onclick = opslaan;

addEventListener('dragover', (e) => {
  e.preventDefault();
  $('app').classList.add('sleept');
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('app').classList.remove('sleept');
});
addEventListener('drop', (e) => {
  e.preventDefault();
  $('app').classList.remove('sleept');
  openBestand(e.dataTransfer.files[0]);
});
addEventListener('paste', (e) => {
  const bestand = [...(e.clipboardData?.files ?? [])].find((b) => b.type.startsWith('image/'));
  if (bestand) openBestand(bestand);
});

maakKnoppen();
haalTerug().then(() => {
  ververs();
  houdWakker();
  new ResizeObserver(teken).observe($('bord'));
});
