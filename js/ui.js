/* UI primitives: DOM builder, ikon, toast, modal, ekspor, cetak. Tanpa dependensi. */

/** Buat elemen DOM. String anak otomatis jadi text node (aman dari XSS). */
export function h(tag, attrs = null, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class' || k === 'className') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly' || k === 'multiple') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false || c === true) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

export const frag = (...children) => { const f = document.createDocumentFragment(); append(f, children); return f; };
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/* ------------------------------- ikon ------------------------------- */
const ICONS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10.5V20h13v-9.5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5V7M16 3.5V7',
  check: 'M4 12.5 9.5 18 20 6.5',
  chart: 'M4 20V9M10 20V4M16 20v-7M22 20H2',
  laptop: 'M5 6h14v9H5zM3 18h18l-2 2H5z',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21zM4 5.5V21',
  download: 'M12 4v10m0 0 4-4m-4 4-4-4M4 19h16',
  upload: 'M12 20V10m0 0 4 4m-4-4-4 4M4 5h16',
  wand: 'M5 19 17 7M14 4l1.5 3L19 8.5 15.5 10 14 13l-1.5-3L9 8.5 12.5 7zM19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V8a1.7 1.7 0 0 0 1.5 1H22a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  users: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM17 4.2a3.5 3.5 0 0 1 0 6.6M21 20v-1.5a4 4 0 0 0-3-3.8',
  logout: 'M15 17l5-5-5-5M20 12H9M12 4H5v16h7',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2 21 21',
  print: 'M7 8V4h10v4M7 18H5v-7h14v7h-2M7 14h10v7H7z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  unlock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 5.5-2.5',
  star: 'm12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z',
  warn: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 8h.01',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  celebrate: 'm8 4 1.5 3L13 8.5 9.5 10 8 13l-1.5-3L3 8.5 6.5 7zM17 12l1.2 2.3L21 15.5l-2.8 1.2L17 19l-1.2-2.3L13 15.5l2.8-1.2z',
};

export function icon(name, cls = '') {
  const d = ICONS[name] || ICONS.info;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  svg.appendChild(p);
  return svg;
}

/* ------------------------------- toast ------------------------------ */
let toastHost = null;
export function toast(message, kind = '', ms = 3200) {
  if (!toastHost) {
    toastHost = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(toastHost);
  }
  const t = h('div', { class: 'toast ' + kind },
    h('span', { class: 'toast-ic', 'aria-hidden': 'true' }, kind === 'bad' ? '⚠' : kind === 'ok' ? '✓' : 'ℹ'),
    h('div', null, message));
  toastHost.appendChild(t);
  setTimeout(() => { t.style.opacity = '.001'; t.style.transform = 'translateY(6px)'; }, ms - 260);
  setTimeout(() => t.remove(), ms);
}

/* ------------------------------- modal ------------------------------ */
export function modal({ title, body, actions = [], wide = false, onClose = null }) {
  const dlg = h('dialog', { class: 'modal' + (wide ? ' wide' : '') });
  const close = () => { dlg.close(); dlg.remove(); if (onClose) onClose(); };
  dlg.appendChild(h('div', { class: 'modal-head' }, h('h2', { style: 'font-size:1.1rem;margin:0' }, title)));
  dlg.appendChild(h('div', { class: 'modal-body' }, body));
  const foot = h('div', { class: 'modal-foot' });
  for (const a of actions) {
    foot.appendChild(h('button', {
      class: 'btn ' + (a.kind || 'ghost'),
      onclick: () => { if (!a.onClick || a.onClick(close, dlg) !== false) close(); },
    }, a.label));
  }
  if (!actions.length) foot.appendChild(h('button', { class: 'btn primary', onclick: close }, 'Tutup'));
  dlg.appendChild(foot);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  const first = dlg.querySelector('input, select, textarea, button');
  if (first) setTimeout(() => first.focus(), 40);
  return { el: dlg, close };
}

export function confirmDialog(title, text, confirmLabel = 'Lanjutkan', danger = false) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal({
      title,
      body: h('p', null, text),
      actions: [
        { label: 'Batal', kind: 'ghost', onClick: () => { done = true; resolve(false); } },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: () => { done = true; resolve(true); } },
      ],
      onClose: () => { if (!done) resolve(false); },
    });
    return m;
  });
}

/* ------------------------------- format ----------------------------- */
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function todayISO(d = new Date()) {
  const tz = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return tz.toISOString().slice(0, 10);
}
export function fmtDate(iso, { long = false } = {}) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return long ? `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
    : `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}
export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}
export function nfmt(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  return Number.isInteger(v) ? String(v) : v.toFixed(digits).replace(/\.0$/, '');
}
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const escapeHTML = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const parseNum = (v, fallback = null) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : fallback; };

/* ------------------------------- export ----------------------------- */
export function download(filename, content, mime = 'text/plain;charset=utf-8') {
  // BOM hanya diperlukan Excel saat membuka CSV; pada JSON justru merusak parse.
  const prefix = mime.startsWith('text/csv') ? '\uFEFF' : '';
  const blob = content instanceof Blob ? content : new Blob([prefix + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function toCSV(rows, header) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [];
  if (header) lines.push(header.map(esc).join(';'));
  for (const r of rows) lines.push(r.map(esc).join(';'));
  return lines.join('\r\n');
}

export function exportCSV(filename, rows, header) {
  download(filename.endsWith('.csv') ? filename : filename + '.csv', toCSV(rows, header), 'text/csv;charset=utf-8');
  toast('Berkas ' + filename + ' diunduh.', 'ok');
}

export function exportJSON(filename, obj) {
  download(filename, JSON.stringify(obj, null, 2), 'application/json;charset=utf-8');
  toast('Cadangan ' + filename + ' diunduh.', 'ok');
}

/* ------------------------------- print ------------------------------ */
const PRINT_CSS = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Georgia, "Times New Roman", serif; color: #111; margin: 0; font-size: 11.5pt; line-height: 1.55; }
  h1 { font-size: 15pt; text-align: center; margin: 0 0 2px; }
  h2 { font-size: 12pt; margin: 16px 0 5px; }
  h3 { font-size: 11pt; margin: 12px 0 4px; }
  .kop { text-align: center; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 14px; }
  .kop .school { font-size: 14pt; font-weight: 700; letter-spacing: .02em; }
  .kop .addr { font-size: 9pt; }
  .meta { display: grid; grid-template-columns: 155px 1fr; gap: 2px 10px; margin: 10px 0 14px; font-size: 10.5pt; }
  .meta b { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 10pt; }
  th, td { border: 1px solid #777; padding: 5px 7px; vertical-align: top; text-align: left; }
  th { background: #eee; }
  ul, ol { margin: 4px 0 10px 18px; padding: 0; }
  li { margin-bottom: 3px; }
  .sig { display: flex; justify-content: space-between; gap: 30px; margin-top: 34px; text-align: center; font-size: 10.5pt; }
  .sig div { flex: 1; }
  .sig .name { margin-top: 54px; font-weight: 600; text-decoration: underline; }
  .note { font-size: 9pt; color: #444; }
  .avoid { break-inside: avoid; }
  p { margin: 0 0 8px; }
`;

/** Bungkus isi dokumen menjadi HTML utuh (dipakai cetak dan unduhan .doc). */
export function documentHTML(title, bodyHTML) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escapeHTML(title)}</title><style>${PRINT_CSS}</style></head><body>${bodyHTML}</body></html>`;
}

export function printHTML(title, bodyHTML) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(documentHTML(title, bodyHTML));
  doc.close();
  const run = () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    finally { setTimeout(() => frame.remove(), 60000); }
  };
  if (doc.readyState === 'complete') setTimeout(run, 120);
  else frame.onload = () => setTimeout(run, 120);
}

/** Kop dokumen resmi sekolah (untuk cetak). */
export function kopSurat(school) {
  return `<div class="kop">
    <div class="school">${escapeHTML(school.name || 'SMK NESABA')}</div>
    <div class="addr">${escapeHTML(school.address || '')}${school.npsn ? ' · NPSN ' + escapeHTML(school.npsn) : ''}</div>
    <div class="addr">${escapeHTML(school.email || '')}${school.phone ? ' · ' + escapeHTML(school.phone) : ''}</div>
  </div>`;
}

/* ------------------------------- misc ------------------------------- */
export function debounce(fn, ms = 260) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function downloadFile(input, accept = '.json') {
  return new Promise((resolve, reject) => {
    const inp = h('input', { type: 'file', accept, style: 'display:none' });
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) return reject(new Error('Tidak ada berkas dipilih.'));
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, text: String(r.result) });
      r.onerror = () => reject(new Error('Gagal membaca berkas.'));
      r.readAsText(f);
    });
    document.body.appendChild(inp); inp.click();
    setTimeout(() => inp.remove(), 60000);
  });
}

export function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}
