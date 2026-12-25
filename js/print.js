import { difficultyLabel as categoryLabel, difficultyOf, ratingOf } from './difficulty.js';
// Print sheet (README "Printing"): a hidden container that only @media print shows.
import { qrSvg } from './qr.js';
const SOURCE_NAMES = { pack: 'Pack', shuffled: 'Shuffled', generated: 'Generated', daily: 'Daily', link: 'From link', imported: 'Imported' };

export function sourceLabel(p) {
  return p.source === 'daily' ? `Daily · ${p.dailyDate}` : SOURCE_NAMES[p.source] ?? p.source;
}

export function difficultyLabel(p) {
  if (!difficultyOf(p)) return 'Unrated';
  return `${categoryLabel(p)} · ${p.seScore ? 'SE' : 'SE-style'} ${(ratingOf(p) / 10).toFixed(1)}`;
}

function formatLocal(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A grid as a table: values[i] is { text, cls } or null. Used by the print sheet and the Solution dialog. */
export function grid(geo, values, cls) {
  const t = document.createElement('table');
  t.className = `print-grid ${cls}`;
  for (let r = 0; r < geo.size; r++) {
    const tr = t.insertRow();
    for (let c = 0; c < geo.size; c++) {
      const td = tr.insertCell();
      const v = values[r * geo.size + c];
      if (v) { td.textContent = v.text; if (v.cls) td.className = v.cls; }
      if ((c + 1) % geo.shape.boxCols === 0 && c < geo.size - 1) td.classList.add('br');
      if ((r + 1) % geo.shape.boxRows === 0 && r < geo.size - 1) td.classList.add('bb');
    }
  }
  return t;
}

/**
 * Fill `el` with the sheet. opts: { geo, state, content: 'blank' | 'progress', includeSolution,
 * link, code, versions, now }. code is the puzzle code or null; the QR code holds the link.
 */
export function buildPrintSheet(el, { geo, state, content, includeSolution, link, code = null, versions, now = new Date() }) {
  el.classList.remove('folded-print','learning-print');
  const p = state.puzzle;
  const values = state.cells.map((c, i) => {
    if (c.given) return { text: p.givens[i], cls: 'g' };
    if (content === 'progress' && c.value) return { text: String(c.value), cls: 'e' };
    return null;
  });
  const givensCount = [...p.givens].filter((ch) => ch !== '.' && ch !== '0').length;
  const page = document.createElement('section');
  page.className = 'print-page';
  const h = document.createElement('h1');
  h.textContent = 'Sudoku';
  const sub = document.createElement('p');
  sub.className = 'print-sub';
  sub.textContent = difficultyLabel(p);
  // Two pairs per line, then the long fields on lines of their own: the sheet must fit one page
  // even when the browser scales it up (iPhone Safari prints about 18% larger).
  const rows = [
    ...(code ? [['Code', code, true]] : []),
    ...(content==='progress'?[['Progress','Entered digits only; notes and personal marks excluded',true]]:[]),
    ['Puzzle ID', p.id], ['Source', sourceLabel(p)],
    ...(p.seed != null ? [['Seed', p.seed]] : []), ['Givens', `${givensCount} givens`],
    ['Difficulty', difficultyLabel(p) + (p.challenge && p.source !== 'daily' ? ` · ${p.challenge}` : '')], ['Printed', formatLocal(now)], ['Version', versions, true], ['Link', link, true],
  ];
  const dl = document.createElement('dl');
  dl.className = 'print-details';
  for (const [k, v, wide] of rows) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    if (k === 'Link' || k === 'Seed' || k === 'Puzzle ID') dd.classList.add('mono');
    if (k === 'Code') dd.classList.add('code');
    if (wide) dd.classList.add('span-row');
    dl.append(dt, dd);
  }
  const head = document.createElement('header');
  head.className = 'print-head';
  head.append(h, sub);
  const qr = document.createElement('figure');
  qr.className = 'print-qr';
  qr.innerHTML = qrSvg(link, 'QR code: link to this puzzle');
  const cap = document.createElement('figcaption');
  cap.textContent = 'Scan to open';
  qr.append(cap);
  const foot = document.createElement('div');
  foot.className = 'print-foot';
  foot.append(dl, qr);
  page.append(head, grid(geo, values, 'main'), foot);
  el.replaceChildren(page);
  if (includeSolution) {
    const sol = document.createElement('section');
    sol.className = 'print-page';
    const sh = document.createElement('h2');
    sh.textContent = 'Solution';
    sol.append(sh, grid(geo, [...p.solution].map((ch) => ({ text: ch })), 'small'));
    el.append(sol);
  }
}

/** Two portrait panels per landscape face; a four-puzzle booklet is imposed 4|1, 2|3. */
export function buildFoldedSheet(el,{puzzles,geo,links,codes,versions,order,rotateBacks=false}){
 el.classList.remove('learning-print');el.classList.add('folded-print');el.replaceChildren();
 for(const [face,indices]of order.entries()){
  const sheet=document.createElement('section');sheet.className='fold-sheet';sheet.setAttribute('aria-label',`Sheet face ${face+1}`);
  if(rotateBacks&&face%2===1)sheet.classList.add('rotate-back');
  const fold=document.createElement('span');fold.className='fold-guide';fold.textContent='Fold';sheet.append(fold);
  for(const i of indices){
   const p=puzzles[i],panel=document.createElement('article');panel.className='fold-panel';panel.dataset.puzzleId=p.id;
   const h=document.createElement('h1');h.textContent=`Sudoku ${i+1}`;
   const label=document.createElement('p');label.textContent=difficultyLabel(p)+(p.challenge?` · ${p.challenge}`:'');
   const table=grid(geo,[...p.givens].map(ch=>/[1-9]/.test(ch)?{text:ch,cls:'g'}:null),'main');
   const code=document.createElement('p');code.className='fold-code';code.textContent=codes[i]??p.id;
   const qr=document.createElement('figure');qr.className='fold-qr';qr.innerHTML=qrSvg(links[i],'Open this puzzle');
   const note=document.createElement('p');note.className='fold-note';note.textContent=`${p.id} · ${versions}\nScan to open · ${i+1} / ${puzzles.length}`;
   const foot=document.createElement('footer');foot.className='fold-footer';foot.append(qr,note);
   panel.append(h,label,table,code,foot);sheet.append(panel);
  }
  el.append(sheet);
 }
}
