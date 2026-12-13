// Transient input state. Only the chosen input mode is persisted in Settings.
// All editing paths use the same ownership guard, including keyboard shortcuts.
export class InputController {
  constructor(game, { mode = () => 'cell', canEdit = () => true, advanced = () => false } = {}) {
    this.game = game;
    this.advanced = advanced;
    this.mode = mode;
    this.canEdit = canEdit;
    this.selected = Math.max(0, game.state.cells.findIndex(c => !c.value));
    this.reset();
  }

  reset() {
    this.layer = 'values';
    this.armedDigit = 0;
    this.highlightDigit = 0;
    this.multi = false;
    this.selection = new Set();
    this.noteAction = 'add';
    this.game.setNotesMode(false);
  }

  editable(cell) {
    const c = this.game.state.cells[cell];
    return Number.isInteger(cell) && c && !c.given && !c.value;
  }

  select(cell, { navigate = false, extend = false, toggle = false } = {}) {
    if (!this.canEdit() || !this.game.state.cells[cell]) return;
    const previous = this.selected;
    this.selected = cell;
    if (extend || toggle) {
      if (!this.multi) {
        this.multi = true;
        this.armedDigit = 0;
        this.setLayer(['corner','centre'].includes(this.layer)?this.layer:'notes');
        if (this.editable(previous)) this.selection.add(previous);
      }
    }
    if (this.multi) {
      if (this.editable(cell) && (!navigate || extend)) {
        if (!extend && this.selection.has(cell)) this.selection.delete(cell);
        else this.selection.add(cell);
      }
      return;
    }
    const value = this.game.state.cells[cell].value;
    if (this.mode() === 'digit') {
      if (!navigate && this.armedDigit) this.enter(cell, this.armedDigit, false);
      if (!this.armedDigit && value) this.highlightDigit = value;
    } else if (value) this.highlightDigit = value;
  }

  digit(digit) {
    if (!this.canEdit() || !Number.isInteger(digit) || digit < 1 || digit > this.game.geo.size) return;
    this.highlightDigit = digit;
    if (this.multi) return ['corner','centre'].includes(this.layer) ? this.game.editAnnotations(this.selection,this.layer,digit,this.noteAction) : this.game.editNotes(this.selection, digit, this.noteAction);
    if (this.mode() === 'digit') { this.armedDigit = digit; return; }
    return this.enter(this.selected, digit);
  }

  toggleNotes() {
    if (!this.canEdit() || !this.game.playing || this.multi) return;
    const armed=this.armedDigit;
    this.setLayer(this.layer === 'values' ? 'notes' : 'values');
    this.armedDigit=armed;
  }

  toggleMulti() {
    if (!this.canEdit() || !this.game.playing) return;
    this.multi = !this.multi;
    this.selection.clear();
    if (this.multi) { this.armedDigit = 0; this.setLayer(['corner','centre'].includes(this.layer)?this.layer:'notes'); }
  }

  setLayer(layer) {
    if (!this.canEdit() || !this.game.playing || !['values','notes','corner','centre'].includes(layer) || (!this.advanced() && ['corner','centre'].includes(layer))) return;
    if (this.multi && layer==='values') { this.multi=false;this.selection.clear(); }
    this.layer=layer;this.armedDigit=0;this.game.setNotesMode(layer==='notes');
  }
  enter(cell,digit,toggle=true) {
    return ['corner','centre'].includes(this.layer) ? this.game.editAnnotations([cell],this.layer,digit,'toggle') : this.game.input(cell,digit,{toggle});
  }
  mark(mark) {
    if (this.canEdit() && this.advanced()) return this.game.editAnnotations(this.multi?this.selection:[this.selected],'mark',mark,'add');
  }
  clearSelection() { this.selection.clear(); }
  setNoteAction(action) { if (['add', 'remove'].includes(action)) this.noteAction = action; }
  erase() { if (!this.canEdit()) return; if (['corner','centre'].includes(this.layer)) return this.game.editAnnotations(this.multi?this.selection:[this.selected],this.layer,0,'clear'); if (!this.multi) return this.game.erase(this.selected); }
  undo() { if (this.canEdit()) return this.game.undo(); }
  redo() { if (this.canEdit()) return this.game.redo(); }
  fill(replace = false) { if (this.canEdit()) {this.setLayer('notes');return this.game.fillCandidates({ replace });} }
}
