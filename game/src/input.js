// input.js — keyboard turns. One key, one turn; F and T arm a direction.

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};

export function bindInput(state, redraw, restart) {
  window.addEventListener('keydown', ev => {
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
    if (key === 'r' && state.over) { restart(state.seed); return; }
    if (key === 'n' && state.over) { restart(String(Math.floor(Math.random() * 900000) + 1000)); return; }
    if (key === 'h' && !state.levelChoices) { state.help = !state.help; redraw(); return; }
    if (state.help) { state.help = false; redraw(); return; }
    if (key === 'escape') { state.mode = null; redraw(); return; }

    const dir = MOVE_KEYS[key] || MOVE_KEYS[ev.key];
    // E is interact, so it never doubles as the northeast diagonal here.
    if (state.mode && dir && key !== 'e') {
      const mode = state.mode; state.mode = null;
      restart.act({ type: mode, dx: dir[0], dy: dir[1] });
      return;
    }
    if (dir && key !== 'e' && key !== 'b') { restart.act({ type: 'move', dx: dir[0], dy: dir[1] }); return; }
    switch (key) {
      case '.': case ' ': restart.act({ type: 'wait' }); break;
      case 'b': restart.act({ type: 'brace' }); break;
      case 'f': state.mode = 'shove'; redraw(); break;
      case 't': state.mode = 'throw'; redraw(); break;
      case 'g': restart.act({ type: 'gear' }); break;
      case 'e': restart.act({ type: 'interact' }); break;
      case '1': state.levelChoices ? restart.act({ type: 'perk', index: 0 }) : restart.act({ type: 'eat' }); break;
      case '2': state.levelChoices ? restart.act({ type: 'perk', index: 1 }) : restart.act({ type: 'tonic' }); break;
      case '3': if (state.levelChoices) restart.act({ type: 'perk', index: 2 }); break;
      case 'r': restart(state.seed); break;
    }
  });
}
