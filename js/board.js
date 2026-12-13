import {annotationAt, annotationLabel, MARKS, digitsOf} from './notation.js';
// Board rendering and input (README "Board presentation", "Input", "Highlighting").
// One <button> per cell; sizes and box borders come from the geometry.

export class Board {
  /** el: board element; pad: number-pad element; handlers: { select(cell), digit(d), erase(), toggleNotes(), undo(), redo() } */
  constructor(el, pad, geo, handlers) {
    this.el = el;
    this.pad = pad;
    this.geo = geo;
    this.h = handlers;
    this.selected = 0;
    this.flash = new Set();
    const { size, shape } = geo;
    const boxW = shape.boxCols, boxH = shape.boxRows;
    el.style.setProperty('--n', size);
    el.style.setProperty('--box-w', boxW);
    el.style.setProperty('--box-h', boxH);
    el.replaceChildren();
    this.cells = [];
    for (let i = 0; i < geo.cellCount; i++) {
      const r = Math.floor(i / size), c = i % size;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cell';
      if ((c + 1) % boxW === 0) b.classList.add(c === size - 1 ? 'last-c' : 'box-r');
      if ((r + 1) % boxH === 0) b.classList.add(r === size - 1 ? 'last-r' : 'box-b');
      b.setAttribute('role', 'gridcell');
      b.tabIndex = -1;
      const v = document.createElement('span');
      v.className = 'v';
      const notes = document.createElement('span');
      notes.className = 'notes';
      for (let d = 1; d <= size; d++) notes.append(document.createElement('span'));
      const corner=document.createElement('span');corner.className='corner-notes';
      const centre=document.createElement('span');centre.className='centre-notes';
      const mark=document.createElement('span');mark.className='personal-mark';
      const other=document.createElement('span');other.className='other-notes';other.textContent='•';
      b.append(v, notes, corner, centre, mark, other);
      b.addEventListener('click', e => this.h.select(i, { toggle: e.ctrlKey || e.metaKey || e.shiftKey }));
      el.append(b);
      this.cells.push({ b, v, notes, corner, centre, mark, other });
    }
    pad.replaceChildren();
    this.padButtons = [];
    for (let d = 1; d <= size; d++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span>${d}</span><span class="left"></span>`;
      b.addEventListener('click', () => this.h.digit(d));
      pad.append(b);
      this.padButtons.push(b);
    }
    this.notesBtn = document.createElement('button');
    this.notesBtn.type = 'button';
    this.notesBtn.className = 'notes-toggle';
    this.notesBtn.addEventListener('click', () => this.h.toggleNotes());
    pad.append(this.notesBtn);
  }

  /** Map a key event to a game action. Returns true if handled (caller then prevents default). */
  key(e) {
    const { size } = this.geo;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod && (k === 'z' || k === 'Z')) { (e.shiftKey ? this.h.redo : this.h.undo)(); return true; }
    if (mod && (k === 'y' || k === 'Y')) { this.h.redo(); return true; }
    if (mod || e.altKey) return false;
    if (/^[1-9]$/.test(k) && Number(k) <= size) { this.h.digit(Number(k)); return true; }
    if (k === '0' || k === 'Backspace' || k === 'Delete') { this.h.erase(); return true; }
    if (k === 'c' || k === 'C') { this.h.layer?.('corner'); return true; }
    if (k === 'm' || k === 'M') { this.h.layer?.('centre'); return true; }
    if (k === 'n' || k === 'N') { this.h.toggleNotes(); return true; }
    if (k === 'Escape') { this.h.cancel(); return true; }
    const r = Math.floor(this.selected / size), c = this.selected % size;
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[k]) {
      const [dr, dc] = moves[k];
      const nr = (r + dr + size) % size, nc = (c + dc + size) % size;
      this.h.select(nr * size + nc, { focus: true, navigate: true, extend: e.shiftKey });
      return true;
    }
    return false;
  }

  /** Outline the cells a move changed (after undo/redo). */
  flashCells(cells) {
    this.flash = new Set(cells);
  }

  render(game, settings, { focus = false, input, editable = true, wrong = new Set(), hintCells = new Set(), hintTargets = new Set() } = {}) {
    const { cells: state } = game.state;
    const { geo } = this;
    const sel = this.selected;
    const selValue = state[sel].value;
    const unitCells = new Set();
    if (settings.highlightUnits) for (const u of geo.CELL_UNITS[sel]) for (const c of geo.UNITS[u]) unitCells.add(c);
    const sameDigit = settings.highlightSameDigit ? (input?.highlightDigit || selValue) : 0;
    this.el.setAttribute('aria-multiselectable', String(Boolean(input?.multi)));
    const clashes = settings.showClashes ? game.clashes() : new Set();
    state.forEach((cs, i) => {
      const { b, v, notes, corner, centre, mark, other } = this.cells[i];
      const a=annotationAt(game.state,i), advanced=['corner','centre'].includes(input?.layer);
      b.dataset.mark=String(a.mark);
      mark.hidden=!a.mark;mark.textContent=MARKS[a.mark].symbol;
      other.hidden=cs.value!==0 || !(input?.layer==='corner'?cs.notes||a.centre:input?.layer==='centre'?cs.notes||a.corner:a.corner||a.centre);
      corner.hidden=input?.layer!=='corner'||cs.value!==0||!a.corner;
      centre.hidden=input?.layer!=='centre'||cs.value!==0||!a.centre;
      corner.replaceChildren(...[...digitsOf(a.corner)].map(d=>{const s=document.createElement('span');s.textContent=d;s.classList.toggle('em',Number(d)===sameDigit);return s;}));
      centre.replaceChildren(...[...digitsOf(a.centre)].map(d=>{const s=document.createElement('span');s.textContent=d;s.classList.toggle('em',Number(d)===sameDigit);return s;}));

      centre.style.setProperty('--rows',Math.max(1,Math.ceil(digitsOf(a.centre).length/geo.shape.boxCols)));
      b.classList.toggle('given', cs.given);
      b.classList.toggle('incorrect', wrong.has(i));
      b.classList.toggle('hint-area', hintCells.has(i));
      b.classList.toggle('hint-target', hintTargets.has(i));
      const selected = input?.multi ? input.selection.has(i) : i === sel;
      b.classList.toggle('sel', selected);
      b.classList.toggle('selection-cursor', Boolean(input?.multi) && i === sel && !selected);
      b.classList.toggle('same', sameDigit !== 0 && cs.value === sameDigit && i !== sel);
      b.classList.toggle('unit', unitCells.has(i) && i !== sel);
      b.classList.toggle('clash', clashes.has(i));
      b.classList.remove('changed');
      b.tabIndex = i === sel ? 0 : -1;
      v.textContent = cs.value ? String(cs.value) : '';
      notes.hidden = advanced || cs.value !== 0 || cs.notes === 0;
      if (!notes.hidden) {
        [...notes.children].forEach((s, k) => {
          const on = (cs.notes >> k) & 1;
          s.textContent = on ? String(k + 1) : '';
          s.classList.toggle('em', on === 1 && sameDigit === k + 1);
        });
      }
      const r = Math.floor(i / geo.size) + 1, c = (i % geo.size) + 1;
      b.setAttribute('aria-label', `Row ${r}, column ${c}${cs.value ? `, ${cs.value}${cs.given ? ' (given)' : ''}${clashes.has(i) ? ', clashes' : ''}${wrong.has(i) ? ', incorrect entry' : ''}` : `, empty${cs.notes ? ', notes ' + digitsOf(cs.notes).split('').join(', ') : ''}`}${annotationLabel(a)?', '+annotationLabel(a):''}${!other.hidden?', other-view notes available':''}`);
      b.setAttribute('aria-selected', String(selected));
    });
    if (this.flash.size) {
      for (const i of this.flash) {
        const b = this.cells[i].b;
        void b.offsetWidth; // restart the animation
        b.classList.add('changed');
      }
      this.flash = new Set();
    }
    const counts = game.digitCounts();
    this.padButtons.forEach((b, k) => {
      const left = geo.size - counts[k + 1];
      b.querySelector('.left').textContent = left > 0 ? String(left) : '✓';
      b.classList.toggle('done', left <= 0);
      b.disabled = !editable || !game.playing;
      b.setAttribute('aria-pressed', String(settings.inputMode === 'digit' && !input?.multi && input?.armedDigit === k + 1));
      b.setAttribute('aria-label', `${k + 1}, ${Math.max(left, 0)} left`);
    });
    this.notesBtn.textContent = ['corner','centre'].includes(input?.layer) ? `${input.layer==='corner'?'Corner':'Centre'} on` : game.notesMode ? 'Notes on' : 'Notes off';
    this.notesBtn.setAttribute('aria-pressed', String(game.notesMode || ['corner','centre'].includes(input?.layer)));
    this.notesBtn.disabled = !editable || !game.playing || Boolean(input?.multi);
    if (focus) this.cells[sel].b.focus();
  }
}
