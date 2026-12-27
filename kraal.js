// Van plaatje naar kralen. Dit bestand rekent alleen, het tekent niets,
// zodat het ook zonder browser te testen is (zie kraal.test.js).

export const LEEG = -1;

// Kleuren gemeten in een echte gemengde pot strijkkralen, gecorrigeerd op de witte
// kralen. `extra` = zat niet in die pot en staat daarom niet meteen aan.
export const PALET = [
  { id: 'wit', naam: 'wit', hex: '#f5f5f2' },
  { id: 'creme', naam: 'crème', hex: '#f4e9bd' },
  { id: 'beige', naam: 'beige', hex: '#efd7b7' },
  { id: 'perzik', naam: 'perzik', hex: '#f8c4aa' },
  { id: 'zand', naam: 'zand', hex: '#edbb76' },
  { id: 'lichtgeel', naam: 'lichtgeel', hex: '#fbf08a', extra: true },
  { id: 'geel', naam: 'geel', hex: '#f8cf12' },
  { id: 'oker', naam: 'okergeel', hex: '#c98622' },
  { id: 'lichtoranje', naam: 'lichtoranje', hex: '#f6993b' },
  { id: 'oranje', naam: 'oranje', hex: '#ea6225' },
  { id: 'koraal', naam: 'koraal', hex: '#f0856d' },
  { id: 'rood', naam: 'rood', hex: '#cf3329' },
  { id: 'donkerrood', naam: 'donkerrood', hex: '#6b2226' },
  { id: 'framboos', naam: 'framboos', hex: '#a5375f' },
  { id: 'roze', naam: 'roze', hex: '#f2a1a6' },
  { id: 'lichtroze', naam: 'lichtroze', hex: '#f3cdd7' },
  { id: 'lila', naam: 'lila', hex: '#dba3d8' },
  { id: 'paars', naam: 'paars', hex: '#5f4394' },
  { id: 'donkerblauw', naam: 'donkerblauw', hex: '#24356f', extra: true },
  { id: 'blauw', naam: 'blauw', hex: '#2a6ebf' },
  { id: 'lichtblauw', naam: 'lichtblauw', hex: '#80b7dd' },
  { id: 'turquoise', naam: 'turquoise', hex: '#1f97b1' },
  { id: 'mint', naam: 'mint', hex: '#4fc39a' },
  { id: 'lichtgroen', naam: 'lichtgroen', hex: '#9bcf4a', extra: true },
  { id: 'grasgroen', naam: 'grasgroen', hex: '#3f8f22' },
  { id: 'groen', naam: 'groen', hex: '#10774a' },
  { id: 'olijf', naam: 'olijfgroen', hex: '#6f7535' },
  { id: 'goud', naam: 'goud', hex: '#ad8a44' },
  { id: 'lichtbruin', naam: 'lichtbruin', hex: '#a36e42' },
  { id: 'bruin', naam: 'bruin', hex: '#5a3523' },
  { id: 'lichtgrijs', naam: 'lichtgrijs', hex: '#c0c3c8' },
  { id: 'grijs', naam: 'grijs', hex: '#87847f' },
  { id: 'donkergrijs', naam: 'donkergrijs', hex: '#4c4f51' },
  { id: 'zwart', naam: 'zwart', hex: '#212021' },
];

const LINEAIR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

// Oklab: een kleurruimte waarin afstand lijkt op wat je oog als verschil ziet.
export function naarOklab(r, g, b) {
  const lr = LINEAIR[r], lg = LINEAIR[g], lb = LINEAIR[b];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// Geelgroen (limoen, een kikker) ligt in Oklab dicht bij geel, maar iedereen noemt
// het groen. Daarom schuift dat stukje van de kleurencirkel op richting groen.
const GEELGROEN_VAN = (102 * Math.PI) / 180;
const GEELGROEN_TOT = (152 * Math.PI) / 180;
const OPSCHUIVEN = (14 * Math.PI) / 180;

function voorVergelijken(r, g, b) {
  const [L, a, bb] = naarOklab(r, g, b);
  const fel = Math.hypot(a, bb);
  if (a < 0 && bb > 0) {
    const hoek = Math.atan2(bb, a);
    if (hoek > GEELGROEN_VAN && hoek < GEELGROEN_TOT) {
      const deel = Math.sin((Math.PI * (hoek - GEELGROEN_VAN)) / (GEELGROEN_TOT - GEELGROEN_VAN));
      const nieuw = hoek + OPSCHUIVEN * deel * deel;
      return [L, fel * Math.cos(nieuw), fel * Math.sin(nieuw), fel];
    }
  }
  return [L, a, bb, fel];
}

/**
 * Maakt een foto frisser: donkerste punt donker, lichtste punt licht, en feller.
 * Kralen zijn fel van kleur, zonder dit wordt bijna elke foto grijs en bruin.
 * Past `pixels` ter plekke aan.
 */
export function frisOp(pixels, feller = 1.35) {
  const telling = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) telling[helder(pixels, i)]++;
  const grens = (pixels.length / 4) * 0.02;
  let laag = 0, hoog = 255;
  for (let som = 0; laag < 255 && (som += telling[laag]) < grens;) laag++;
  for (let som = 0; hoog > 0 && (som += telling[hoog]) < grens;) hoog--;
  const rek = klem(255 / Math.max(1, hoog - laag), 1, 1.8);
  // Kan het niet helemaal uitrekken, houd dan het midden op zijn plek.
  const midden = (laag + hoog) / 2;
  const nul = rek < 1.8 ? laag : midden - midden / rek;
  for (let i = 0; i < pixels.length; i += 4) {
    const grijs = helder(pixels, i);
    for (let k = 0; k < 3; k++) {
      pixels[i + k] = klem((grijs + (pixels[i + k] - grijs) * feller - nul) * rek, 0, 255);
    }
  }
  return pixels;
}

const helder = (p, i) => Math.round(0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]);

export function hexNaarRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// Hoe zwaar elk verschil telt. Tint het zwaarst: een groene kikker moet groen
// blijven, ook als de enige groene kraal veel donkerder is dan het plaatje.
const LICHT = 0.6;
const FELHEID = 2.5;
const TINT = 6;
const DREMPEL = 0.1;

/**
 * Kiest per pin één kraal.
 * @param pixels RGBA-waarden van een plaatje van (breed * stap) bij (hoog * stap)
 * @param kleuren lijst hexkleuren waaruit gekozen mag worden
 * @returns per pin de plek in `kleuren`, of LEEG
 */
export function kiesKralen(pixels, breed, hoog, stap, kleuren) {
  const raster = new Int16Array(breed * hoog).fill(LEEG);
  if (!kleuren.length) return raster;
  const labs = kleuren.map((hex) => voorVergelijken(...hexNaarRgb(hex)));
  const kosten = new Float64Array(kleuren.length);

  for (let y = 0; y < hoog; y++) {
    for (let x = 0; x < breed; x++) {
      kosten.fill(0);
      let dekking = 0;
      for (let sy = 0; sy < stap; sy++) {
        let p = ((y * stap + sy) * breed * stap + x * stap) * 4;
        for (let sx = 0; sx < stap; sx++, p += 4) {
          const alfa = pixels[p + 3] / 255;
          if (alfa < 0.1) continue;
          dekking += alfa;
          const [L, a, b, fel] = voorVergelijken(pixels[p], pixels[p + 1], pixels[p + 2]);
          for (let k = 0; k < labs.length; k++) {
            const dL = L - labs[k][0], da = a - labs[k][1], db = b - labs[k][2];
            const dFel = fel - labs[k][3];
            const dTint = Math.max(0, da * da + db * db - dFel * dFel);
            const d = Math.sqrt(LICHT * dL * dL + FELHEID * dFel * dFel + TINT * dTint);
            // Verder weg dan de drempel telt nauwelijks zwaarder. Zo wint de kleur
            // die het meest voorkomt, en niet een mengkleur die nergens in zit.
            kosten[k] += alfa * (d / (d + DREMPEL));
          }
        }
      }
      if (dekking < (stap * stap) / 2) continue;
      let beste = 0;
      for (let k = 1; k < kosten.length; k++) if (kosten[k] < kosten[beste]) beste = k;
      raster[y * breed + x] = beste;
    }
  }
  return raster;
}

/** Haalt de kleur weg die het meest langs de rand ligt, vanaf de rand naar binnen. */
export function zonderAchtergrond(raster, breed, hoog) {
  const rand = [];
  for (let x = 0; x < breed; x++) rand.push(x, (hoog - 1) * breed + x);
  for (let y = 1; y < hoog - 1; y++) rand.push(y * breed, y * breed + breed - 1);

  const aantal = telKralen(rand.map((i) => raster[i]));
  if (!aantal.size) return raster;
  const kleur = [...aantal].sort((a, b) => b[1] - a[1])[0][0];

  const uit = raster.slice();
  const teDoen = rand.filter((i) => uit[i] === kleur);
  while (teDoen.length) {
    const i = teDoen.pop();
    if (uit[i] !== kleur) continue;
    uit[i] = LEEG;
    const x = i % breed;
    if (x > 0) teDoen.push(i - 1);
    if (x < breed - 1) teDoen.push(i + 1);
    if (i >= breed) teDoen.push(i - breed);
    if (i < breed * (hoog - 1)) teDoen.push(i + breed);
  }
  return uit;
}

/** Aantal kralen per kleur; lege pinnen tellen niet mee. */
export function telKralen(raster) {
  const aantal = new Map();
  for (const k of raster) if (k !== LEEG) aantal.set(k, (aantal.get(k) ?? 0) + 1);
  return aantal;
}

/**
 * Waar het plaatje op het bord ligt, gemeten in pinnen.
 * `midX`/`midY`: welk punt van het plaatje (0 tot 1) midden op het bord ligt.
 * `zoom` 1 = het bord is precies vol.
 */
export function legPlaatje(plaatje, bord, kijk) {
  const vol = Math.max(bord.breed / plaatje.breed, bord.hoog / plaatje.hoog);
  const heel = Math.min(bord.breed / plaatje.breed, bord.hoog / plaatje.hoog);
  const zoom = klem(kijk.zoom, heel / vol, 8);
  const breed = plaatje.breed * vol * zoom;
  const hoog = plaatje.hoog * vol * zoom;
  const x = klem(bord.breed / 2 - kijk.midX * breed, Math.min(0, bord.breed - breed), Math.max(0, bord.breed - breed));
  const y = klem(bord.hoog / 2 - kijk.midY * hoog, Math.min(0, bord.hoog - hoog), Math.max(0, bord.hoog - hoog));
  return {
    x, y, breed, hoog,
    kijk: { zoom, midX: (bord.breed / 2 - x) / breed, midY: (bord.hoog / 2 - y) / hoog },
    kleinst: zoom <= (heel / vol) * 1.001,
    grootst: zoom >= 7.99,
  };
}

export function klem(waarde, laagst, hoogst) {
  return Math.min(hoogst, Math.max(laagst, waarde));
}
