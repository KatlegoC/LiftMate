// Precomputes the dotted South Africa map used in the hero, so the browser
// doesn't have to load dotted-map's country shapes or the proj4 projection code.
// Run: node scripts/build-sa-map.mjs
import { writeFileSync } from 'node:fs';
import DottedMap from 'dotted-map';

const CITIES = {
  capeTown: { lat: -33.9249, lng: 18.4241 },
  johannesburg: { lat: -26.2041, lng: 28.0473 },
  pretoria: { lat: -25.7479, lng: 28.2293 },
  durban: { lat: -29.8587, lng: 31.0218 },
  pietermaritzburg: { lat: -29.6006, lng: 30.3794 },
  polokwane: { lat: -23.9045, lng: 29.4689 },
  bloemfontein: { lat: -29.0852, lng: 26.1596 },
  george: { lat: -33.963, lng: 22.4617 },
};

const map = new DottedMap({ height: 54, grid: 'diagonal', countries: ['ZAF', 'LSO', 'SWZ'] });
const round = (value) => Math.round(value * 100) / 100;

const cities = {};
for (const [key, coords] of Object.entries(CITIES)) {
  const pin = map.getPin(coords);
  if (!pin) throw new Error(`Could not place ${key}`);
  cities[key] = { x: round(pin.x), y: round(pin.y) };
}

const output = {
  width: round(map.image.width),
  height: round(map.image.height),
  points: map.getPoints().map((point) => [round(point.x), round(point.y)]),
  cities,
};

writeFileSync(new URL('../src/assets/sa-dotted-map.json', import.meta.url), JSON.stringify(output));
console.log(`${output.points.length} dots, ${output.width}×${output.height}`, cities);
