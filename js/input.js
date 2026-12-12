// Transient input state. Only the chosen input mode is persisted in Settings.
// All editing paths use the same ownership guard, including keyboard shortcuts.
export class InputController {
  constructor(game, { mode = () => 'cell', canEdit = () => true } = {}) {
    this.game = game;
    this.mode = mode;
    this.canEdit = canEdit;
    this.selected = Math.max(0, game.state.cells.findIndex(c => !c.value));
    this.reset();
  }

  reset() {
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
        this.game.setNotesMode(true);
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
      if (!navigate && this.armedDigit) this.game.input(cell, this.armedDigit, { toggle: false });
      if (!this.armedDigit && value) this.highlightDigit = value;
    } else if (value) this.highlightDigit = value;
  }

  digit(digit) {
    if (!this.canEdit() || !Number.isInteger(digit) || digit < 1 || digit > this.game.geo.size) return;
    this.highlightDigit = digit;
    if (this.multi) return this.game.editNotes(this.selection, digit, this.noteAction);
    if (this.mode() === 'digit') { this.armedDigit = digit; return; }
    return this.game.input(this.selected, digit);
  }

  toggleNotes() {
    if (!this.canEdit() || !this.game.playing || this.multi) return;
    this.game.setNotesMode(!this.game.notesMode);
  }

  toggleMulti() {
    if (!this.canEdit() || !this.game.playing) return;
    this.multi = !this.multi;
    this.selection.clear();
    if (this.multi) { this.armedDigit = 0; this.game.setNotesMode(true); }
  }

  clearSelection() { this.selection.clear(); }
  setNoteAction(action) { if (['add', 'remove'].includes(action)) this.noteAction = action; }
  erase() { if (this.canEdit() && !this.multi) return this.game.erase(this.selected); }
  undo() { if (this.canEdit()) return this.game.undo(); }
  redo() { if (this.canEdit()) return this.game.redo(); }
  fill(replace = false) { if (this.canEdit()) return this.game.fillCandidates({ replace }); }
}
