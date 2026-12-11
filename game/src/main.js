// main.js — the game's front door. One job: start a run, listen to the keyboard,
// and repaint after every turn. No game logic lives here; it calls game.js and
// render.js. URL: ?seed=STRING starts that seed, ?shot=cover|encounter|return|end
// stages a screenshot state. Default seed 20261211.

import { newGame, movePlayer, resolveOpenEncounter, waitTurn } from './game.js';
import { renderGame } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed') || '20261211';
const shotParam = params.get('shot');

let game = shotParam ? stageShot(shotParam, seedParam) : newGame(seedParam);
window.__game = game;

function repaint() {
  renderGame(document, game);
  window.__game = game;
}

function restart(seed) {
  game = newGame(seed);
  repaint();
}

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
    event.preventDefault();
  }
  if (game.encounter) {
    if (['1', '2', '3', '4'].includes(key)) {
      resolveOpenEncounter(game, ['fight', 'gear', 'lure', 'retreat'][Number(key) - 1]);
      repaint();
    }
    return;
  }
  if (key === 'r' || key === 'R') {
    restart(game.seed);
    return;
  }
  if (key === 'n' || key === 'N') {
    restart(`run-${Math.floor(Math.random() * 1000000)}`);
    return;
  }
  if (key === '.' || key === ' ') {
    waitTurn(game);
    repaint();
    return;
  }
  const move = MOVES[key];
  if (move) {
    movePlayer(game, move[0], move[1]);
    repaint();
  }
});

repaint();
