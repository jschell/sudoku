// Personal annotations are never solver premises. Versioned independently of legacy notes.
export const NOTATION_VERSION = 1;
export const MARKS = Object.freeze([
  { symbol: '', label: 'No mark' },
  { symbol: '○', label: 'Circle' },
  { symbol: '△', label: 'Triangle' },
  { symbol: '◇', label: 'Diamond' },
]);
export const digitsOf = mask => Array.from({length:9}, (_,i) => mask & (1 << i) ? String(i+1) : '').filter(Boolean).join('');
const mask = v => Number.isInteger(v) && v >= 0 && v <= 511 ? v : 0;
export const emptyAnnotation = () => ({corner:0, centre:0, mark:0});
export function normaliseNotation(raw, cells) {
  if (raw != null && raw.version !== NOTATION_VERSION) throw new RangeError('This saved game uses a newer annotation format. Update Sudoku to open it.');
  const entries = {};
  for (let i=0; i<cells.length; i++) {
    const c=cells[i], a=raw?.cells?.[i];
    if (c.given || !a) continue;
    const next={corner:c.value?0:mask(a.corner),centre:c.value?0:mask(a.centre),mark:Number.isInteger(a.mark)&&a.mark>=1&&a.mark<MARKS.length?a.mark:0};
    if (next.corner || next.centre || next.mark) entries[i]=next;
  }
  return {version:NOTATION_VERSION,cells:entries};
}
export function annotationAt(state, cell) { return state.annotations?.cells?.[cell] ?? emptyAnnotation(); }
export function annotationLabel(a) {
  return [a.corner ? `corner ${digitsOf(a.corner).split('').join(', ')}` : '',a.centre ? `centre ${digitsOf(a.centre).split('').join(', ')}` : '',a.mark ? `${MARKS[a.mark].label.toLowerCase()} mark` : ''].filter(Boolean).join('; ');
}
export function setAnnotation(notation, cell, value) {
  if(value.corner || value.centre || value.mark) notation.cells[cell]={...value};
  else delete notation.cells[cell];
}
