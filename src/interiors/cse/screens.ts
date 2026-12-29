/** What is written on the machines, the whiteboards and the walls. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, plain, poster } from '../finishes';

type Ink = CanvasRenderingContext2D;
const SANS = '"Helvetica Neue", Arial, sans-serif', MONO = 'Menlo, Consolas, monospace', HAND = '"Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive';
const text = (ink: Ink, what: string, x: number, y: number, font: string, color: string): void => { ink.font = font; ink.fillStyle = color; ink.fillText(what, x, y); };

const CODE = ['#include <stdlib.h>', '#include "list.h"', '', '// Frees every node of the list.', 'void list_free(node_t *head) {', '    node_t *p = head;', '    while (p != NULL) {', '        node_t *next = p->next;', '        free(p->key);', '        free(p);', '        p = next;', '    }', '}', '', 'int list_len(const node_t *p) {', '    int n = 0;', '    for (; p; p = p->next) n++;', '    return n;', '}'];
const SHELL = ['$ make', 'gcc -Wall -g -c list.c', 'gcc -Wall -g -o pa4 main.o list.o', '$ ./pa4 < tests/3.txt', 'Segmentation fault (core dumped)', '$ gdb ./pa4 core', 'Program terminated with signal SIGSEGV', '#0  list_len (p=0x3a) at list.c:17', '#1  main () at main.c:42', '(gdb) print p', '$1 = (const node_t *) 0x3a', '(gdb) █'];
const CHECKS = ['pa4 autograder', '', '  build ............... ok', '  test 1  empty ....... ok', '  test 2  one node .... ok', '  test 3  many ........ FAIL', '  test 4  no leaks .... ok', '  style ............... ok', '', '  5 of 6 passed', '', '  due tonight 23:59'];
/** Pictures for the monitors. */
export const desktops = (): readonly THREE.MeshStandardMaterial[] => [CODE, SHELL, CHECKS].map((lines, kind) => plain(0x000000, 0.4, { emissive: 0xffffff, emissiveIntensity: 0.8, emissiveMap: canvas(512, 300, (ink, w, h) => {
  ink.fillStyle = ['#1c2430', '#101312', '#f1f0ea'][kind]; ink.fillRect(0, 0, w, h); ink.fillStyle = ['#2b3646', '#2a2d2b', '#cfd5da'][kind]; ink.fillRect(0, 0, w, 16);
  lines.forEach((line, i) => {
    const color = kind === 0 ? line.startsWith('//') ? '#7d9a7a' : line.startsWith('#') ? '#c79a6b' : '#d5dbe2' : kind === 1 ? line.startsWith('$ ') ? '#8fd6a0' : line.includes('fault') || line.includes('SIGSEGV') ? '#ef8a7c' : '#c8cfca' : line.includes('FAIL') ? '#b3372b' : line.endsWith('ok') ? '#2f6b45' : '#24303c';
    text(ink, line, kind === 0 ? 40 : 14, 36 + i * (kind === 0 ? 14 : 21), `${kind === 0 ? 12 : 17}px ${MONO}`, color);
    if (kind === 0) text(ink, String(i + 1).padStart(2), 12, 36 + i * 14, `12px ${MONO}`, '#5d6b7c');
  });
}) }));

/** One whiteboard wall, 3 by 1. */
export const whiteboard = (which: 'trees' | 'memory' | 'hours'): THREE.MeshStandardMaterial => poster(1800, 600, (ink, w, h) => {
  const random = seededRandom(which), BLUE = '#1f4a86', RED = '#b3372b', GREEN = '#2f6b45', BLACK = '#22262b';
  const say = (what: string, x: number, y: number, color = BLACK, size = 34): void => text(ink, what, x, y, `${size}px ${HAND}`, color);
  const line = (x0: number, y0: number, x1: number, y1: number, color = BLACK, head = false): void => { ink.strokeStyle = color; ink.lineWidth = 4; ink.beginPath(); ink.moveTo(x0, y0); ink.lineTo(x1, y1); if (head) { const a = Math.atan2(y1 - y0, x1 - x0); for (const k of [2.6, -2.6]) { ink.moveTo(x1, y1); ink.lineTo(x1 + Math.cos(a + k) * 16, y1 + Math.sin(a + k) * 16); } } ink.stroke(); };
  const node = (label: string, x: number, y: number, color = BLUE): void => { ink.beginPath(); ink.arc(x, y, 27, 0, 7); ink.fillStyle = '#f4f5f3'; ink.fill(); ink.strokeStyle = color; ink.lineWidth = 4; ink.stroke(); ink.textAlign = 'center'; say(label, x, y + 11, color, 30); ink.textAlign = 'left'; };
  ink.fillStyle = '#f4f5f3'; ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { ink.fillStyle = `rgba(80,100,130,${0.01 + random() * 0.03})`; ink.fillRect(random() * w, random() * h, 80 + random() * 200, 14 + random() * 30); }
  if (which === 'trees') {
    say('Binary search tree', 40, 60, RED, 40);
    const at: Record<string, readonly [number, number]> = { 8: [330, 130], 3: [190, 240], 10: [470, 240], 1: [100, 350], 6: [270, 350], 14: [570, 350], 4: [215, 460], 7: [335, 460], 13: [510, 460] };
    for (const [a, b] of [[8, 3], [8, 10], [3, 1], [3, 6], [10, 14], [6, 4], [6, 7], [14, 13]]) line(...at[a], ...at[b]);
    for (const [k, [x, y]] of Object.entries(at)) node(k, x, y, k === '13' ? RED : BLUE);
    say('in order: 1 3 4 6 7 8 10 13 14', 60, 560, GREEN);
    say('Shortest paths from S', 760, 60, RED, 40);
    const g: Record<string, readonly [number, number]> = { S: [800, 280], A: [1030, 160], B: [1030, 420], C: [1270, 290] };
    for (const [a, b, n, dx, dy] of [['S', 'A', '4', -30, -14], ['S', 'B', '1', -30, 34], ['B', 'A', '2', 14, 0], ['A', 'C', '1', 0, -16], ['B', 'C', '5', 8, 36]] as const) { line(...g[a], ...g[b]); say(n, (g[a][0] + g[b][0]) / 2 + dx, (g[a][1] + g[b][1]) / 2 + dy, GREEN, 36); }
    for (const [k, [x, y]] of Object.entries(g)) node(k, x, y);
    ['     S  B  A  C', 'd =  0  1  3  4', '', 'S→B→A→C  costs 4', 'O((V+E) log V)', 'with a heap'].forEach((row, i) => say(row, 1400, 170 + i * 58, i === 1 ? RED : BLACK, 34));
  } else if (which === 'memory') {
    say('Virtual address, 32 bits, 4 KB pages', 40, 60, RED, 38);
    ink.strokeStyle = BLACK; ink.lineWidth = 4; ink.strokeRect(50, 95, 430, 70); ink.strokeRect(480, 95, 240, 70); say('page number: 20', 100, 142, BLUE); say('offset: 12', 520, 142, GREEN);
    line(250, 165, 250, 250, BLUE, true); ink.strokeRect(150, 255, 210, 270); for (let i = 1; i < 5; i++) line(150, 255 + i * 54, 360, 255 + i * 54); say('page table', 160, 560, BLACK, 32); say('frame 7', 175, 400, RED, 32);
    line(360, 390, 520, 390, RED, true); line(620, 165, 620, 350, GREEN, true); ink.strokeRect(525, 355, 230, 70); say('7 | offset', 555, 402); say('TLB first!', 560, 510, RED);
    say('What is wrong here?', 860, 60, RED, 40);
    ['while (p != NULL) {', '    free(p);', '    p = p->next;', '}'].forEach((row, i) => text(ink, row, 870, 140 + i * 48, `34px ${MONO}`, BLUE)); line(1140, 210, 1220, 238, RED); say('p is gone', 1230, 250, RED);
    say('Save next first, then free.', 870, 350, GREEN);
    say('Stack', 1530, 60, RED, 40); ['arguments', 'return address', 'saved fp', 'locals', 'sp →'].forEach((row, i) => { if (i < 4) ink.strokeRect(1500, 90 + i * 70, 260, 70); say(row, i < 4 ? 1518 : 1420, 136 + i * 70, i < 4 ? BLACK : BLUE, 32); }); line(1780, 100, 1780, 360, GREEN, true); say('grows down', 1560, 470, GREEN, 30);
    say('n log n ≪ n²  :)', 900, 520, BLUE, 44);
  } else {
    say('PA4 due TONIGHT 11:59 pm', 40, 90, RED, 66); say('Tutors here until midnight', 40, 170, BLUE, 46);
    ['1. Read the spec again', '2. Run it under valgrind', '3. Draw the list on paper', '4. Then ask'].forEach((row, i) => say(row, 60, 260 + i * 66, BLACK, 44));
    say('Push early!', 1000, 170, GREEN, 60); say('git commit  ≠  git push', 1000, 260, BLACK, 48); say('Please do not wipe the', 1000, 420, BLACK, 40); say('board next door. Thanks!', 1000, 474, BLACK, 40);
  }
});

/** Wide wall screen in the atrium. */
export const today = (): THREE.MeshStandardMaterial => poster(1024, 576, (ink, w, h) => {
  ink.fillStyle = '#17303a'; ink.fillRect(0, 0, w, h); text(ink, 'Today in the building', 50, 86, `700 54px ${SANS}`, '#f0ece0');
  [['10:00', 'Prospective students’ tour', 'Lobby'], ['11:00', 'Systems seminar', '1202'], ['14:00', 'Robotics club build', 'B220'], ['17:00', 'Tutor hours, CSE 30', 'B250'], ['23:59', 'PA4 due', 'Everywhere']].forEach(([when, what, where], i) => { const y = 180 + i * 78; text(ink, when, 50, y, `700 36px ${MONO}`, '#e8b06a'); text(ink, what, 210, y, `38px ${SANS}`, '#f0ece0'); text(ink, where, 790, y, `36px ${SANS}`, '#9fc4bd'); });
}, 0.8);
export const queue = (): THREE.MeshStandardMaterial => poster(1024, 576, (ink, w, h) => {
  ink.fillStyle = '#20242c'; ink.fillRect(0, 0, w, h); text(ink, 'Help queue   B250', 50, 86, `700 54px ${SANS}`, '#f0ece0'); text(ink, '14 waiting', 740, 86, `700 40px ${SANS}`, '#ef9a7c');
  ['#214   seat 32   “works on my laptop”', '#215   seat 07   segfault in test 3', '#216   seat 18   git merge gone wrong', '#217   seat 41   off by one', '#218   seat 12   off by one'].forEach((row, i) => text(ink, row, 50, 190 + i * 74, `34px ${MONO}`, i ? '#c5ccd6' : '#8fd6a0'));
}, 0.8);
/** Research posters, side by side. */
export const research = (): THREE.MeshStandardMaterial => poster(1500, 700, (ink, _, h) => {
  const random = seededRandom('research');
  [['Seeing in the dark', 'Vision for small robots', '#24405f'], ['Fewer trips to memory', 'Caches that guess well', '#33584a'], ['Reading old genomes', 'Assembly from short pieces', '#6a3a2f']].forEach(([title, sub, color], i) => {
    const x = i * 500 + 12, pw = 476; ink.fillStyle = '#f2f0e9'; ink.fillRect(x, 0, pw, h); ink.fillStyle = color; ink.fillRect(x, 0, pw, 130); text(ink, title, x + 24, 62, `700 40px ${SANS}`, '#ffffff'); text(ink, sub, x + 24, 106, `28px ${SANS}`, '#e5e2d8');
    for (const [cx, cy] of [[24, 160], [250, 160], [24, 440], [250, 440]]) { ink.fillStyle = '#ffffff'; ink.fillRect(x + cx, cy, 204, 150); ink.strokeStyle = color; ink.lineWidth = 4; ink.beginPath(); for (let k = 0; k <= 12; k++) ink.lineTo(x + cx + 12 + k * 15, cy + 130 - (1 - Math.exp(-k / (2 + random() * 3))) * 100 - random() * 10); ink.stroke(); ink.fillStyle = 'rgba(40,46,54,.45)'; for (let k = 0; k < 6; k++) ink.fillRect(x + cx, cy + 168 + k * 15, 120 + random() * 80, 5); }
  });
});
/** Door numbers of one level on a small plate. */
export const plate = (number: string, name: string): THREE.MeshStandardMaterial => poster(256, 200, (ink, w, h) => { ink.fillStyle = '#25414a'; ink.fillRect(0, 0, w, h); ink.textAlign = 'center'; text(ink, number, w / 2, 100, `700 78px ${SANS}`, '#f0ece0'); text(ink, name, w / 2, 160, `32px ${SANS}`, '#b7cdc9'); });
