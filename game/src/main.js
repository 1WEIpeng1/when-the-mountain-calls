// main.js — boot: read the seed, build the pass, wire keys to turns.

import { newGame, act } from './engine.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const els = {
  title: document.getElementById('title'),
  subtitle: document.getElementById('subtitle'),
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  choices: document.getElementById('choices'),
  log: document.getElementById('log'),
  overlay: document.getElementById('overlay'),
};

const params = new URLSearchParams(location.search);
let state = newGame(params.get('seed') || '7');
if (params.get('shot')) stageShot(state, params.get('shot'));

function redraw() { render(state, els); }
function restart(seed) {
  state = newGame(seed);
  history.replaceState(null, '', `?seed=${encodeURIComponent(seed)}`);
  bind();
  redraw();
}
restart.act = action => { act(state, action); redraw(); };

let bound = false;
function bind() {
  if (bound) return;
  bound = true;
  // The handler reads the live `state` through a proxy so R/N restarts work.
  bindInput(new Proxy({}, {
    get: (_, prop) => state[prop],
    set: (_, prop, value) => { state[prop] = value; return true; },
  }), redraw, restart);
}

bind();
redraw();
