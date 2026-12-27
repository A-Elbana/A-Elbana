// Draws a year of GitHub contributions, then lets them play Conway's Game of Life, as an animated SVG without any script in it.
// node life.mjs <user> <folder>  writes life-dark.svg and life-light.svg. Run every day by .github/workflows/life.yml.
import { mkdirSync, writeFileSync } from 'node:fs';

const COLS = 53, ROWS = 21, TOP = 7, CELL = 16, SIDE = 12.5; // the graph's seven rows start at TOP, with room to grow around them
const SHOW = 3, FADE = 0.7, STEP = 0.14, REST = 1.6, MOST = 170; // seconds, and the most generations

export function read(html) {
  const days = [...html.matchAll(/id="contribution-day-component-(\d)-(\d+)" data-level="(\d)"/g)].map(([, row, col, level]) => ({ row: +row, col: +col, level: +level }));
  if (days.length < 300) throw Error(`Only ${days.length} days found: GitHub's page may have changed`);
  return days;
}

// The world wraps round at its edges.
export function next(alive) {
  const near = new Map();
  for (const i of alive) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) if (dx || dy) { const j = ((Math.floor(i / COLS) + dy + ROWS) % ROWS) * COLS + (((i % COLS) + dx + COLS) % COLS); near.set(j, (near.get(j) ?? 0) + 1); }
  return [...near].filter(([i, n]) => n === 3 || (n === 2 && alive.has(i))).map(([i]) => i).sort((a, b) => a - b);
}
export function play(first) {
  const all = [[...first].sort((a, b) => a - b)], seen = new Set([all[0].join()]);
  while (all.length < MOST) { const now = next(new Set(all.at(-1))), key = now.join(); all.push(now); if (!now.length || seen.has(key)) break; seen.add(key); } // empty, or going round in circles
  return all;
}

const squares = (cells) => cells.map(([x, y]) => `M${x * CELL + 2} ${y * CELL + 2}h${SIDE}v${SIDE}h-${SIDE}z`).join('');
export function draw(days, colour) {
  const at = (d) => [d.col, d.row + TOP], games = play(days.filter((d) => d.level).map((d) => (d.row + TOP) * COLS + d.col));
  const start = SHOW + FADE, end = start + games.length * STEP + REST, total = end + FADE, pc = (t) => `${+((100 * t) / total).toFixed(3)}%`;
  const graph = [0, 1, 2, 3, 4].map((l) => `<path opacity="${[0.13, 0.4, 0.6, 0.8, 1][l]}" d="${squares(days.filter((d) => d.level === l).map(at))}"/>`).join('');
  const frames = games.map((g, i) => {
    const last = i === games.length - 1;
    return `<path class="${last ? 'l' : 'f'}" style="animation-delay:${(start + i * STEP).toFixed(2)}s" d="${squares(g.map((c) => [c % COLS, Math.floor(c / COLS)]))}"/>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLS * CELL} ${ROWS * CELL}" fill="${colour}">
<title>A year of GitHub contributions playing Conway's Game of Life</title>
<style>
.f,.l{opacity:0;animation:f ${total.toFixed(2)}s step-end infinite}.l{animation-name:l;animation-timing-function:linear}
.g{animation:g ${total.toFixed(2)}s linear infinite}.w{opacity:0;animation:w ${total.toFixed(2)}s linear infinite}
@keyframes f{0%{opacity:1}${pc(STEP)},100%{opacity:0}}
@keyframes l{0%,${pc(REST)}{opacity:1}${pc(REST + FADE)},100%{opacity:0}}
@keyframes g{0%,${pc(SHOW)}{opacity:1}${pc(start)},${pc(end)}{opacity:0}100%{opacity:1}}
@keyframes w{0%,${pc(SHOW)}{opacity:0}${pc(start)}{opacity:1}${pc(start + 0.01)},100%{opacity:0}}
@media(prefers-reduced-motion:reduce){.f,.l,.g,.w{animation:none}}
</style>
<g class="g">${graph}</g>
<path class="w" d="${squares(days.filter((d) => d.level).map(at))}"/>
${frames}
</svg>
`;
}

if (process.argv[2]) {
  const [, , user, folder = '.'] = process.argv, answer = await fetch(`https://github.com/users/${user}/contributions`);
  if (!answer.ok) throw Error(`GitHub answered ${answer.status}`);
  const days = read(await answer.text());
  mkdirSync(folder, { recursive: true });
  for (const [theme, colour] of [['dark', '#fff'], ['light', '#000']]) writeFileSync(`${folder}/life-${theme}.svg`, draw(days, colour));
  console.log(days.length, 'days,', days.filter((d) => d.level).length, 'with contributions,', play(days.filter((d) => d.level).map((d) => (d.row + TOP) * COLS + d.col)).length, 'generations');
}
