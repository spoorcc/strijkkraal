import test from 'node:test';
import assert from 'node:assert/strict';
import { LEEG, PALET, frisOp, hexNaarRgb, kiesKralen, legPlaatje, telKralen, zonderAchtergrond } from './kraal.js';

const STAP = 4;
const rond = (n) => Math.round(n * 1e6) / 1e6 + 0;

// Maakt pixels van een raster hexkleuren (of null voor doorzichtig).
function pixels(rijen) {
  const breed = rijen[0].length;
  const uit = new Uint8ClampedArray(breed * rijen.length * STAP * STAP * 4);
  for (let y = 0; y < rijen.length * STAP; y++) {
    for (let x = 0; x < breed * STAP; x++) {
      const hex = rijen[Math.floor(y / STAP)][Math.floor(x / STAP)];
      if (hex) uit.set([...hexNaarRgb(hex), 255], (y * breed * STAP + x) * 4);
    }
  }
  return uit;
}

test('elke kraalkleur wordt als zichzelf herkend', () => {
  const kleuren = PALET.map((k) => k.hex);
  const raster = kiesKralen(pixels([kleuren]), kleuren.length, 1, STAP, kleuren);
  assert.deepEqual([...raster], kleuren.map((_, i) => i));
});

test('namen en kleuren komen maar één keer voor', () => {
  for (const veld of ['id', 'naam', 'hex']) {
    assert.equal(new Set(PALET.map((k) => k[veld])).size, PALET.length);
  }
});

test('alleen kleuren die je hebt worden gebruikt', () => {
  const raster = kiesKralen(pixels([['#ff3030', '#3030ff']]), 2, 1, STAP, ['#cb1f2e', '#232326']);
  assert.deepEqual([...raster], [0, 1]);
});

test('een lichtgroene kikker blijft groen als lichtgroen op is', () => {
  const pot = PALET.filter((k) => !k.extra);
  for (const groen of ['#b0d018', '#9ccc3c', '#7cb342']) {
    const [k] = kiesKralen(pixels([[groen]]), 1, 1, STAP, pot.map((p) => p.hex));
    assert.match(pot[k].naam, /groen/, groen);
  }
});

test('zonder kleuren of zonder plaatje blijft het bord leeg', () => {
  assert.deepEqual([...kiesKralen(pixels([['#ff0000']]), 1, 1, STAP, [])], [LEEG]);
  assert.deepEqual([...kiesKralen(pixels([[null]]), 1, 1, STAP, ['#ffffff'])], [LEEG]);
});

test('half zwart, half wit wordt geen grijs', () => {
  const p = pixels([['#ffffff']]);
  for (let i = 0; i < p.length / 2; i += 4) p.set([0, 0, 0], i);
  const [k] = kiesKralen(p, 1, 1, STAP, ['#f6f6f3', '#8f9497', '#232326']);
  assert.notEqual(k, 1);
});

test('achtergrond weg laat ingesloten stukken staan', () => {
  const raster = Int16Array.from([
    0, 0, 0, 0, 0,
    0, 1, 1, 1, 0,
    0, 1, 0, 1, 0,
    0, 1, 1, 1, 0,
    0, 0, 0, 0, 0,
  ]);
  const uit = zonderAchtergrond(raster, 5, 5);
  assert.equal(uit[0], LEEG);
  assert.equal(uit[12], 0);
  assert.deepEqual(telKralen(uit), new Map([[1, 8], [0, 1]]));
  assert.equal(raster[0], 0, 'het origineel blijft heel');
});

test('achtergrond weg werkt op een leeg bord en op één pin', () => {
  assert.deepEqual([...zonderAchtergrond(Int16Array.from([LEEG]), 1, 1)], [LEEG]);
  assert.deepEqual([...zonderAchtergrond(Int16Array.from([0]), 1, 1)], [LEEG]);
});

test('het plaatje vult het bord en kan er niet vanaf schuiven', () => {
  const plaatje = { breed: 200, hoog: 100 };
  const bord = { breed: 29, hoog: 29 };
  const vol = legPlaatje(plaatje, bord, { zoom: 1, midX: 0.5, midY: 0.5 });
  assert.deepEqual([vol.breed, vol.hoog, vol.x, vol.y].map(rond), [58, 29, -14.5, 0]);
  assert.equal(rond(legPlaatje(plaatje, bord, { zoom: 1, midX: 9, midY: 0.5 }).x), -29);
  assert.equal(rond(legPlaatje(plaatje, bord, { zoom: 1, midX: -9, midY: 0.5 }).x), 0);
  const klein = legPlaatje(plaatje, bord, { zoom: 0.01, midX: 0.5, midY: 0.5 });
  assert.deepEqual([klein.breed, klein.hoog, klein.y].map(rond), [29, 14.5, 7.25]);
  assert.equal(klein.kleinst, true);
});

test('opfrissen rekt een fletse foto uit en laat grijs grijs', () => {
  const flets = Uint8ClampedArray.from([100, 100, 100, 255, 160, 160, 160, 255]);
  const [r1, g1, b1, , r2] = frisOp(flets);
  assert.ok(r1 < 90 && r2 > 170, `${r1} ${r2}`);
  assert.ok(r1 === g1 && g1 === b1);
});

test('opfrissen laat een plaatje met zwart en wit even licht', () => {
  const p = Uint8ClampedArray.from([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
  assert.deepEqual([...frisOp(p.slice())], [...p]);
});

test('opfrissen overleeft een egaal vlak', () => {
  for (const v of [0, 90, 255]) {
    const [r] = frisOp(Uint8ClampedArray.from([v, v, v, 255]));
    assert.ok(Math.abs(r - v) <= 1, `${v} werd ${r}`);
  }
});
