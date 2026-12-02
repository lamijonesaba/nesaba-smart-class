/* CBT: pengelolaan ujian oleh guru, runtime ujian murid, portal murid, monitoring kepsek. */

import * as store from './store.js?v=1.1.0';
import { SUBJECT } from './curriculum.js?v=1.1.0';
import {
  h, icon, toast, modal, confirmDialog, fmtDate, fmtDateTime, todayISO, DAYS,
  exportCSV, printHTML, kopSurat, nfmt, uid, clamp, parseNum, pct, escapeHTML,
} from './ui.js?v=1.1.0';

const subj = SUBJECT.name;
const TYPE_LABEL = { pg: 'PG biasa', pgk: 'PG kompleks', match: 'Jodohkan', tf: 'Benar/Salah', essay: 'Esai' };
const TYPE_SHORT = { pg: 'PG', pgk: 'PGK', match: 'JD', tf: 'B/S', essay: 'ES' };
const essayText = (a) => (typeof a === 'string' ? a : (a && a.text) || '');
/** Catatan jujur: data tidak berpindah antar perangkat tanpa berkas cadangan. */
const deviceNote = (text) => h('div', { class: 'callout' },
  h('b', null, 'Satu perangkat. '), text);

/* ================================================================ GURU */
export function renderUjian(ctx) {
  const host = h('div');
  const state = { tab: 'daftar', examId: store.exams()[0]?.id || null, live: false };
  let timer = null;

  function paint() {
    if (timer) { clearInterval(timer); timer = null; }
    const s = store.get();
    const tabs = [
      ['daftar', 'Daftar ujian'],
      ['monitoring', 'Monitoring'],
      ['analisis', 'Analisis butir'],
      ['kartu', 'Kartu peserta'],
    ];
    const tabBar = h('div', { class: 'tabs', role: 'tablist' },
      tabs.map(([id, label]) => h('button', {
        class: 'tab', role: 'tab', type: 'button', 'aria-selected': state.tab === id ? 'true' : 'false',
        onclick: () => { state.tab = id; paint(); },
      }, label)));

    const body = h('div');
    if (state.tab === 'daftar') body.appendChild(listView());
    if (state.tab === 'monitoring') body.appendChild(monitorView());
    if (state.tab === 'analisis') body.appendChild(analysisView());
    if (state.tab === 'kartu') body.appendChild(kartuView());

    host.replaceChildren(
      h('div', { class: 'row-between', style: 'margin-bottom:14px' },
        h('div', null,
          h('h1', { style: 'margin:0;font-family:var(--serif)' }, 'Ujian CBT'),
          h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.9rem' }, `${s.exams.length} paket ujian · ${s.submissions.length} jawaban terkumpul`)),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => openEditor(null) }, icon('plus'), 'Buat ujian'))),
      tabBar, body);

    if (state.tab === 'monitoring' && state.live) {
      timer = setInterval(() => { if (!document.hidden) paint(); }, 5000);
      // Jangan biarkan interval hidup setelah pengguna pindah halaman.
      window.addEventListener('hashchange', () => { if (timer) { clearInterval(timer); timer = null; } }, { once: true });
    }
  }

  /* ------------------------------------------------------------ daftar */
  function listView() {
    const list = store.exams();
    if (!list.length) return h('div', { class: 'card' }, emptyBox('Belum ada ujian', 'Buat paket ujian pertama Anda.'));
    return h('div', { class: 'stack', style: 'gap:12px' }, list.map((e) => {
      const subs = store.submissionsFor(e.id);
      const statusChip = e.status === 'aktif' ? h('span', { class: 'chip ok' }, 'Aktif')
        : e.status === 'selesai' ? h('span', { class: 'chip info' }, 'Selesai') : h('span', { class: 'chip warn' }, 'Draf');
      return h('section', { class: 'card' },
        h('div', { class: 'row-between' },
          h('div', null,
            h('div', { class: 'row', style: 'gap:8px;align-items:center;margin-bottom:4px' },
              h('h2', { class: 'card-title', style: 'margin:0' }, e.title), statusChip),
            h('div', { class: 'small muted' },
              `${e.questions.length} soal · ${e.duration} menit · KKM ${e.kkm} · Token `,
              h('span', { class: 'mono' }, e.token),
              ` · ${e.classIds.map((id) => store.classById(id)?.name).filter(Boolean).join(', ')}`)),
          h('div', { class: 'row', style: 'gap:6px' },
            h('button', { class: 'btn small', type: 'button', onclick: () => openEditor(e) }, icon('edit'), 'Ubah'),
            h('button', {
              class: 'btn small ghost', type: 'button', onclick: () => {
                const copy = JSON.parse(JSON.stringify(e));
                copy.id = uid('ex'); copy.title = e.title + ' (salinan)'; copy.status = 'draft';
                store.saveExam(copy); toast('Ujian disalin sebagai draf.', 'ok'); paint();
              },
            }, 'Duplikat'),
            h('button', {
              class: 'btn icon small ghost', type: 'button', title: 'Hapus ujian',
              onclick: async () => {
                const yes = await confirmDialog('Hapus ujian?', `“${e.title}” beserta ${subs.length} jawaban akan dihapus.`, 'Hapus', true);
                if (!yes) return;
                store.deleteExam(e.id); toast('Ujian dihapus.', 'ok'); paint();
              },
            }, icon('trash')))),
        h('div', { class: 'row', style: 'margin-top:10px;gap:16px' },
          h('span', { class: 'small muted' }, `Peserta mengumpulkan: ${subs.length}`),
          h('span', { class: 'small muted' }, `Rata-rata: ${subs.length ? nfmt(Math.round(subs.reduce((a, b) => a + b.score, 0) / subs.length * 10) / 10) : '—'}`),
          subs.length ? h('span', { class: 'small muted' }, `Tertinggi: ${Math.max(...subs.map((x) => x.score))}`) : null));
    }));
  }

  /* -------------------------------------------------------- editor ujian */
  function openEditor(existing) {
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : {
        id: uid('ex'), title: '', subject: subj, classIds: store.classes().map((c) => c.id),
        token: String(Math.random()).slice(2, 8).toUpperCase(), duration: 45, kkm: 75,
        maxAttempts: 1, shuffle: true, status: 'draft', createdAt: new Date().toISOString(), questions: [],
      };

    const qHost = h('div', { class: 'stack', style: 'gap:12px' });
    const title = h('input', { value: draft.title, placeholder: 'Contoh: Sumatif Akhir Semester — KIK' });
    const token = h('input', { value: draft.token, class: 'mono', style: 'text-transform:uppercase' });
    const duration = h('input', { type: 'number', min: '5', max: '180', value: draft.duration });
    const kkm = h('input', { type: 'number', min: '0', max: '100', value: draft.kkm });
    const attempts = h('input', { type: 'number', min: '1', max: '5', value: draft.maxAttempts });
    const shuffle = h('input', { type: 'checkbox', checked: draft.shuffle });
    const status = h('select', null, ['draft', 'aktif', 'selesai'].map((v) => h('option', { value: v, selected: draft.status === v }, v === 'draft' ? 'Draf (belum bisa diakses murid)' : v === 'aktif' ? 'Aktif (murid bisa masuk dengan token)' : 'Selesai (arsip)')));
    const classBoxes = store.classes().map((c) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', value: c.id, checked: draft.classIds.includes(c.id) }),
      h('span', null, c.name)));

    function paintQuestions() {
      qHost.replaceChildren(...draft.questions.map((q, idx) => questionCard(q, idx)));
      if (!draft.questions.length) qHost.appendChild(emptyBox('Belum ada soal', 'Tambahkan soal dengan tombol di atas.'));
    }

    function questionCard(q, idx) {
      const body = h('div', { class: 'stack', style: 'gap:8px' });
      const typeSel = h('select', {
        onchange: (e) => {
          q.type = e.target.value;
          if (q.type === 'pg') { q.options = q.options || ['', '', '', '']; q.answer = 0; }
          if (q.type === 'pgk') { q.options = q.options || ['', '', '', '']; q.answers = q.answers || []; }
          if (q.type === 'match') { q.lefts = q.lefts || ['', '']; q.rights = q.rights || ['', '']; q.keys = q.keys || [0, 1]; }
          if (q.type === 'tf') { q.items = q.items || [{ statement: '', answer: true }]; }
          if (q.type === 'essay') { delete q.options; delete q.answer; delete q.answers; }
          paintQuestions();
        },
      }, Object.entries(TYPE_LABEL).map(([v, l]) => h('option', { value: v, selected: q.type === v }, l)));

      const text = h('textarea', {
        placeholder: 'Tulis pertanyaan…', value: q.text || '',
        onchange: (e) => { q.text = e.target.value; },
      });
      const points = h('input', {
        type: 'number', min: '1', max: '100', value: q.points || 5,
        onchange: (e) => { q.points = clamp(parseNum(e.target.value, 5), 1, 100); },
      });

      body.append(h('div', { class: 'field' }, h('label', null, 'Pertanyaan'), text));

      if (q.type === 'pg' || q.type === 'pgk') {
        const opts = h('div', { class: 'stack', style: 'gap:6px' });
        q.options = q.options || ['', '', '', ''];
        q.options.forEach((opt, oi) => {
          const marker = q.type === 'pg'
            ? h('input', {
              type: 'radio', name: 'ans_' + q.id, checked: Number(q.answer) === oi,
              onchange: () => { q.answer = oi; paintQuestions(); },
            })
            : h('input', {
              type: 'checkbox', checked: (q.answers || []).includes(oi),
              onchange: (e) => {
                const set = new Set(q.answers || []);
                if (e.target.checked) set.add(oi); else set.delete(oi);
                q.answers = [...set].sort((a, b) => a - b);
              },
            });
          opts.appendChild(h('div', { class: 'row', style: 'gap:8px;align-items:center' },
            marker,
            h('span', { class: 'mono muted', style: 'width:18px' }, String.fromCharCode(65 + oi)),
            h('input', { value: opt, placeholder: 'Opsi jawaban', onchange: (e) => { q.options[oi] = e.target.value; } }),
            q.options.length > 2 ? h('button', {
              class: 'btn icon small ghost', type: 'button', title: 'Hapus opsi',
              onclick: () => { q.options.splice(oi, 1); if (q.answer >= q.options.length) q.answer = 0; q.answers = (q.answers || []).filter((x) => x !== oi).map((x) => (x > oi ? x - 1 : x)); paintQuestions(); },
            }, icon('trash')) : null));
        });
        body.append(h('div', { class: 'stack', style: 'gap:6px' },
          h('div', { class: 'label' }, q.type === 'pg' ? 'Opsi jawaban — pilih satu kunci' : 'Opsi jawaban — centang semua kunci'),
          opts,
          h('button', { class: 'btn small ghost', type: 'button', onclick: () => { q.options.push(''); paintQuestions(); } }, icon('plus'), 'Tambah opsi')));
      }

      if (q.type === 'match') {
        const rows = h('div', { class: 'stack', style: 'gap:6px' });
        q.lefts = q.lefts || ['', ''];
        q.rights = q.rights || ['', ''];
        q.lefts.forEach((l, i) => rows.appendChild(h('div', { class: 'row', style: 'gap:8px;align-items:center' },
          h('input', { value: l, placeholder: 'Pernyataan kiri', onchange: (e) => { q.lefts[i] = e.target.value; } }),
          h('span', { class: 'muted' }, '↔'),
          h('input', { value: q.rights[i] || '', placeholder: 'Pasangan kanan', onchange: (e) => { q.rights[i] = e.target.value; } }),
          h('button', {
            class: 'btn icon small ghost', type: 'button', title: 'Hapus pasangan',
            onclick: () => { q.lefts.splice(i, 1); q.rights.splice(i, 1); paintQuestions(); },
          }, icon('trash')))));
        body.append(h('div', { class: 'stack', style: 'gap:6px' },
          h('div', { class: 'label' }, 'Pasangan yang benar (akan diacak saat ujian)'),
          rows,
          h('button', { class: 'btn small ghost', type: 'button', onclick: () => { q.lefts.push(''); q.rights.push(''); paintQuestions(); } }, icon('plus'), 'Tambah pasangan')));
      }

      if (q.type === 'tf') {
        const items = h('div', { class: 'stack', style: 'gap:6px' });
        q.items = q.items || [{ statement: '', answer: true }];
        q.items.forEach((it, i) => items.appendChild(h('div', { class: 'row', style: 'gap:8px;align-items:center' },
          h('input', { value: it.statement, placeholder: 'Pernyataan', onchange: (e) => { it.statement = e.target.value; } }),
          h('select', { style: 'max-width:130px', onchange: (e) => { it.answer = e.target.value === 'true'; } },
            h('option', { value: 'true', selected: it.answer === true }, 'Benar'),
            h('option', { value: 'false', selected: it.answer === false }, 'Salah')),
          h('button', {
            class: 'btn icon small ghost', type: 'button', title: 'Hapus pernyataan',
            onclick: () => { q.items.splice(i, 1); paintQuestions(); },
          }, icon('trash')))));
        body.append(h('div', { class: 'stack', style: 'gap:6px' },
          h('div', { class: 'label' }, 'Daftar pernyataan'),
          items,
          h('button', { class: 'btn small ghost', type: 'button', onclick: () => { q.items.push({ statement: '', answer: true }); paintQuestions(); } }, icon('plus'), 'Tambah pernyataan')));
      }

      if (q.type === 'essay') {
        body.append(h('div', { class: 'callout' }, 'Jawaban esai dinilai manual oleh guru pada tab Monitoring.'));
      }

      return h('div', { class: 'card tight', style: 'box-shadow:none;border-color:var(--line-strong)' },
        h('div', { class: 'row-between', style: 'margin-bottom:8px' },
          h('div', { class: 'row', style: 'gap:8px;align-items:center' },
            h('span', { class: 'chip' }, 'Soal ' + (idx + 1)),
            typeSel,
            h('span', { class: 'small muted' }, 'Poin'),
            h('input', { type: 'number', min: '1', max: '100', value: q.points || 5, style: 'width:76px;min-height:36px', onchange: (e) => { q.points = clamp(parseNum(e.target.value, 5), 1, 100); } })),
          h('div', { class: 'row', style: 'gap:2px' },
            h('button', { class: 'btn icon small ghost', type: 'button', title: 'Naikkan', onclick: () => { if (idx > 0) { const [x] = draft.questions.splice(idx, 1); draft.questions.splice(idx - 1, 0, x); paintQuestions(); } } }, '↑'),
            h('button', { class: 'btn icon small ghost', type: 'button', title: 'Turunkan', onclick: () => { if (idx < draft.questions.length - 1) { const [x] = draft.questions.splice(idx, 1); draft.questions.splice(idx + 1, 0, x); paintQuestions(); } } }, '↓'),
            h('button', {
              class: 'btn icon small ghost', type: 'button', title: 'Hapus soal',
              onclick: () => { draft.questions.splice(idx, 1); paintQuestions(); },
            }, icon('trash')))),
        body);
    }

    const addQ = (type) => {
      const q = { id: uid('q'), type, points: type === 'essay' ? 10 : 5, text: '' };
      if (type === 'pg') { q.options = ['', '', '', '']; q.answer = 0; }
      if (type === 'pgk') { q.options = ['', '', '', '']; q.answers = []; }
      if (type === 'match') { q.lefts = ['', '']; q.rights = ['', '']; q.keys = [0, 1]; }
      if (type === 'tf') { q.items = [{ statement: '', answer: true }]; }
      draft.questions.push(q);
      paintQuestions();
    };

    const body = h('div', { class: 'stack', style: 'gap:14px' },
      h('div', { class: 'field' }, h('label', null, 'Judul ujian'), title),
      h('div', { class: 'grid three', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', null, 'Token'), token),
        h('div', { class: 'field' }, h('label', null, 'Durasi (menit)'), duration),
        h('div', { class: 'field' }, h('label', null, 'KKM'), kkm)),
      h('div', { class: 'grid three', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', null, 'Batas percobaan'), attempts),
        h('div', { class: 'field' }, h('label', null, 'Status'), status),
        h('label', { class: 'check', style: 'align-self:end;padding-bottom:8px' }, shuffle, h('span', null, 'Acak urutan soal'))),
      h('div', { class: 'field' }, h('label', null, 'Kelas peserta'), h('div', { class: 'row', style: 'gap:14px;flex-wrap:wrap' }, classBoxes)),
      h('hr', { class: 'hr' }),
      h('div', { class: 'row-between' },
        h('h3', { style: 'margin:0' }, `Soal (${draft.questions.length})`),
        h('div', { class: 'row', style: 'gap:4px' },
          Object.entries(TYPE_LABEL).map(([t, label]) => h('button', { class: 'btn small', type: 'button', onclick: () => addQ(t) }, '+ ' + label)))),
      qHost,
      h('p', { class: 'hint' }, 'Total poin: ' + draft.questions.reduce((n, q) => n + (Number(q.points) || 0), 0) + '. Nilai akhir dinormalkan ke skala 0–100.'));

    paintQuestions();

    modal({
      title: existing ? 'Ubah paket ujian' : 'Buat paket ujian',
      wide: true,
      body,
      actions: [
        { label: 'Batal', kind: 'ghost' },
        {
          label: 'Simpan ujian', kind: 'primary', onClick: () => {
            if (!title.value.trim()) { toast('Judul ujian belum diisi.', 'bad'); return false; }
            const chosen = [...document.querySelectorAll('dialog input[type="checkbox"][value]')].filter((x) => x.checked && x.closest('dialog')).map((x) => x.value);
            const classIds = store.classes().map((c) => c.id).filter((id) => chosen.includes(id));
            if (!classIds.length) { toast('Pilih minimal satu kelas peserta.', 'bad'); return false; }
            if (!draft.questions.length) { toast('Tambahkan minimal satu soal.', 'bad'); return false; }
            // Tolak soal yang tidak bisa dinilai: tanpa pertanyaan, tanpa kunci,
            // atau dengan opsi/pasangan kosong (opsi kosong tidak lagi dibuang diam-diam,
            // karena itu menggeser posisi kunci jawaban).
            for (let i = 0; i < draft.questions.length; i++) {
              const q = draft.questions[i];
              const n = i + 1;
              if (!String(q.text || '').trim()) { toast(`Soal ${n}: pertanyaan belum diisi.`, 'bad'); return false; }
              if (q.type === 'pg' || q.type === 'pgk') {
                const opts = (q.options || []).map((o) => String(o || '').trim());
                if (opts.length < 2) { toast(`Soal ${n}: perlu minimal 2 opsi jawaban.`, 'bad'); return false; }
                if (opts.some((o) => !o)) { toast(`Soal ${n}: masih ada opsi jawaban kosong.`, 'bad'); return false; }
                if (q.type === 'pg' && !(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < opts.length)) {
                  toast(`Soal ${n}: pilih satu kunci jawaban.`, 'bad'); return false;
                }
                if (q.type === 'pgk') {
                  const keys = Array.isArray(q.answers) ? q.answers : [];
                  if (!keys.length) { toast(`Soal ${n}: centang minimal satu kunci jawaban.`, 'bad'); return false; }
                  if (keys.some((k) => k < 0 || k >= opts.length)) { toast(`Soal ${n}: kunci jawaban menunjuk opsi yang tidak ada.`, 'bad'); return false; }
                }
              }
              if (q.type === 'match') {
                const lefts = q.lefts || [];
                const rights = q.rights || [];
                if (lefts.length < 2) { toast(`Soal ${n}: perlu minimal 2 pasangan.`, 'bad'); return false; }
                if (lefts.some((x) => !String(x || '').trim()) || rights.some((x) => !String(x || '').trim())) {
                  toast(`Soal ${n}: masih ada pasangan yang kosong.`, 'bad'); return false;
                }
                q.rights = lefts.map((_, idx) => rights[idx] || '');
                q.keys = lefts.map((_, idx) => idx);
              }
              if (q.type === 'tf') {
                const items = q.items || [];
                if (!items.length) { toast(`Soal ${n}: tambahkan minimal satu pernyataan.`, 'bad'); return false; }
                if (items.some((it) => !String(it.statement || '').trim())) { toast(`Soal ${n}: ada pernyataan yang kosong.`, 'bad'); return false; }
              }
            }
            store.saveExam({
              ...draft, title: title.value.trim(), token: token.value.trim().toUpperCase() || 'UJIAN',
              duration: clamp(parseNum(duration.value, 45), 5, 180), kkm: clamp(parseNum(kkm.value, 75), 0, 100),
              maxAttempts: clamp(parseNum(attempts.value, 1), 1, 5), shuffle: shuffle.checked,
              status: status.value, classIds,
            });
            toast('Paket ujian tersimpan.', 'ok');
            paint();
            return true;
          },
        },
      ],
    });
  }

  /* --------------------------------------------------------- monitoring */
  function monitorView() {
    const exams = store.exams();
    if (!exams.length) return h('div', { class: 'card' }, emptyBox('Belum ada ujian', 'Buat ujian untuk memantau peserta.'));
    const sel = h('select', { onchange: (e) => { state.examId = e.target.value; paint(); } },
      exams.map((e) => h('option', { value: e.id, selected: state.examId === e.id }, e.title)));
    const exam = store.examById(state.examId) || exams[0];
    const subs = store.submissionsFor(exam.id);
    const attempts = store.attemptsAll().filter((a) => a.examId === exam.id && a.status !== 'submitted' && !subs.some((x) => x.nis === a.nis));
    const rows = [
      ...attempts.map((a) => ({ type: 'live', a })),
      ...subs.map((s) => ({ type: 'sub', s })),
    ];
    const live = rows.filter((r) => r.type === 'live').length;
    const violations = rows.reduce((n, r) => n + (r.type === 'live' ? r.a.violations || 0 : r.s.violations || 0), 0);

    return h('div', { class: 'stack' },
      h('div', { class: 'grid four' },
        h('div', { class: 'card tight' }, h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, 'Sedang mengerjakan'), h('div', { class: 'stat-value' }, live))),
        h('div', { class: 'card tight' }, h('div', { class: 'stat green' }, h('div', { class: 'stat-label' }, 'Sudah mengumpulkan'), h('div', { class: 'stat-value' }, subs.length))),
        h('div', { class: 'card tight' }, h('div', { class: 'stat amber' }, h('div', { class: 'stat-label' }, 'Pelanggaran tercatat'), h('div', { class: 'stat-value' }, violations))),
        h('div', { class: 'card tight' }, h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, 'Rata-rata'), h('div', { class: 'stat-value' }, subs.length ? nfmt(Math.round(subs.reduce((a, b) => a + b.score, 0) / subs.length * 10) / 10) : '—')))),
      h('div', { class: 'card' },
        h('div', { class: 'row-between', style: 'margin-bottom:12px' },
          h('div', { class: 'row', style: 'gap:10px;align-items:end' },
            h('div', { class: 'field' }, h('label', null, 'Ujian'), sel),
            h('button', {
              class: 'btn small ' + (state.live ? 'primary' : ''), type: 'button',
              onclick: () => { state.live = !state.live; paint(); },
            }, icon('refresh'), state.live ? 'Live ON' : 'Live OFF')),
          h('div', { class: 'row', style: 'gap:6px' },
            h('button', { class: 'btn small ghost', type: 'button', onclick: paint }, 'Muat ulang'),
            h('button', { class: 'btn small', type: 'button', onclick: () => printHTML('Rekap Ujian', printHasil(exam)) }, icon('print'), 'Cetak'))),
        rows.length ? h('div', { class: 'table-wrap' },
          h('table', { class: 'data' },
            h('thead', null, h('tr', null,
              h('th', null, 'Murid'), h('th', null, 'Kelas'), h('th', { class: 'center' }, 'Progres'),
              h('th', { class: 'center' }, 'Pelanggaran'), h('th', { class: 'center' }, 'Nilai'), h('th', null, 'Status'), h('th', null, 'Aksi'))),
            h('tbody', null, rows.map((r) => {
              if (r.type === 'live') {
                const a = r.a;
                const st = store.studentByNis(a.nis);
                const total = exam.questions.length;
                const answered = Object.keys(a.answers || {}).length;
                return h('tr', null,
                  h('td', null, st?.name || a.nis), h('td', null, st?.className || '—'),
                  h('td', { class: 'center' }, h('div', { class: 'progress', style: 'width:90px;margin:auto' }, h('i', { style: `width:${pct(answered, total)}%` })),
                    h('div', { class: 'small muted' }, `${answered}/${total}`)),
                  h('td', { class: 'center' }, a.violations || 0),
                  h('td', { class: 'center' }, '—'),
                  h('td', null, h('span', { class: 'chip warn' }, 'Mengerjakan')),
                  h('td', null, h('button', {
                    class: 'btn small danger', type: 'button',
                    onclick: async () => {
                      const yes = await confirmDialog('Hentikan ujian murid?', `Pengerjaan ${st?.name || a.nis} akan dihentikan dan tidak dapat dilanjutkan.`, 'Hentikan', true);
                      if (!yes) return;
                      store.stopAttempt(exam.id, a.nis, 'Dihentikan oleh guru; jawaban yang tersimpan tetap dinilai.');
                      toast('Pengerjaan dihentikan dan jawaban tersimpan ikut dinilai.', 'ok'); paint();
                    },
                  }, 'Hentikan')));
              }
              const sb = r.s;
              const st = store.studentByNis(sb.nis);
              return h('tr', null,
                h('td', null, sb.name || st?.name), h('td', null, st?.className || '—'),
                h('td', { class: 'center' }, '100%'),
                h('td', { class: 'center' }, sb.violations || 0),
                h('td', { class: 'center' }, h('b', null, nfmt(sb.score))),
                h('td', null, h('span', { class: 'chip ' + (sb.score >= exam.kkm ? 'ok' : 'bad') }, sb.stopped ? 'Dihentikan' : sb.status === 'graded' ? 'Sudah dinilai' : 'Terkumpul')),
                h('td', null, h('div', { class: 'row', style: 'gap:4px' },
                  h('button', { class: 'btn small ghost', type: 'button', onclick: () => openGrading(sb) }, 'Periksa'),
                  sb.violations ? h('button', {
                    class: 'btn small ghost', type: 'button', title: 'Nol-kan hitungan pelanggaran murid ini',
                    onclick: () => { store.resetViolations(sb.id); toast('Hitungan pelanggaran direset.', 'ok'); paint(); },
                  }, 'Reset pelanggaran') : null)));
            }))))
          : h('div', { class: 'empty' }, h('strong', null, 'Belum ada peserta'), 'Bagikan token ', h('span', { class: 'mono' }, exam.token), ' kepada murid untuk mulai mengerjakan.')),
      h('div', { class: 'callout' },
        'Pengawasan bersifat ringan dan berjalan di browser: aplikasi mencatat perpindahan tab, kehilangan fokus, dan keluar dari layar penuh. Untuk ujian berisiko tinggi, tetap perlu pengawasan guru di ruang ujian.'));
  }

  function openGrading(sub) {
    const exam = store.examById(sub.examId);
    const essays = exam.questions.filter((q) => q.type === 'essay');
    const inputs = {};
    const body = h('div', { class: 'stack', style: 'gap:14px' },
      h('div', { class: 'row', style: 'gap:16px' },
        h('div', null, h('div', { class: 'small muted' }, 'Nilai saat ini'), h('div', { class: 'score-big' }, nfmt(sub.score))),
        h('div', null, h('div', { class: 'small muted' }, 'KKM'), h('div', { style: 'font:700 1.4rem var(--serif)' }, exam.kkm))),
      h('div', { class: 'small muted' }, `Dikumpulkan ${fmtDateTime(sub.submittedAt)} · durasi ${Math.round((sub.durationSec || 0) / 60)} menit · ${sub.violations || 0} pelanggaran`),
      h('hr', { class: 'hr' }),
      exam.questions.map((q, i) => {
        const ans = sub.answers[q.id];
        const got = sub.graded?.[q.id] ?? 0;
        if (q.type === 'essay') {
          inputs[q.id] = h('input', { type: 'number', min: '0', max: String(q.points), value: String(got || ''), style: 'width:96px' });
          return h('div', { class: 'card tight', style: 'box-shadow:none' },
            h('div', { class: 'row-between' }, h('b', null, `Soal ${i + 1} · Esai`), h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('span', { class: 'small muted' }, `dari ${q.points} poin`), inputs[q.id])),
            h('p', { style: 'margin:6px 0', fontStyle: 'italic' }, q.text),
            h('div', { class: 'answer-key' }, essayText(ans) || h('span', { class: 'muted' }, 'Tidak dijawab')));
        }
        return h('div', { class: 'card tight', style: 'box-shadow:none' },
          h('div', { class: 'row-between' }, h('b', null, `Soal ${i + 1} · ${TYPE_LABEL[q.type]}`),
            h('span', { class: 'chip ' + (got >= q.points ? 'ok' : got > 0 ? 'warn' : 'bad') }, `${nfmt(got)} / ${q.points}`)),
          h('p', { style: 'margin:6px 0' }, q.text));
      }));
    modal({
      title: 'Periksa jawaban — ' + (sub.name || sub.nis),
      wide: true,
      body,
      actions: [
        { label: 'Tutup', kind: 'ghost' },
        {
          label: 'Simpan penilaian', kind: 'primary', onClick: () => {
            const manual = {};
            essays.forEach((q) => { manual[q.id] = clamp(parseNum(inputs[q.id].value, 0), 0, q.points); });
            store.updateEssayScores(sub.id, manual);
            toast('Penilaian diperbarui.', 'ok'); paint(); return true;
          },
        },
      ],
    });
  }

  /* ----------------------------------------------------------- analisis */
  function analysisView() {
    const exams = store.exams();
    if (!exams.length) return h('div', { class: 'card' }, emptyBox('Belum ada data', 'Buat ujian dan kumpulkan jawaban.'));
    const sel = h('select', { onchange: (e) => { state.examId = e.target.value; paint(); } },
      exams.map((e) => h('option', { value: e.id, selected: state.examId === e.id }, e.title)));
    const exam = store.examById(state.examId) || exams[0];
    const data = store.analyseExam(exam.id);
    if (!data || !data.stats.n) {
      return h('div', { class: 'card' },
        h('div', { class: 'field', style: 'max-width:320px;margin-bottom:12px' }, h('label', null, 'Ujian'), sel),
        emptyBox('Belum ada jawaban', 'Analisis butir tersedia setelah murid mengumpulkan jawaban.'));
    }
    const { rows, stats } = data;
    return h('div', { class: 'stack' },
      h('div', { class: 'card' },
        h('div', { class: 'row', style: 'justify-content:space-between;align-items:end;gap:10px' },
          h('div', { class: 'field', style: 'max-width:360px' }, h('label', null, 'Ujian'), sel),
          h('div', { class: 'row', style: 'gap:16px' },
            statMini('Peserta', stats.n), statMini('Rata-rata', nfmt(stats.avg)),
            statMini('Tertinggi', stats.max), statMini('Terendah', stats.min),
            statMini('Tuntas', `${stats.lulus}/${stats.n}`)))),
      h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('div', null, h('h2', { class: 'card-title' }, 'Analisis butir soal'),
          h('p', { class: 'card-sub' }, 'Tingkat kesukaran dihitung dari rata-rata skor per butir (p-value).'))),
        h('div', { class: 'table-wrap' },
          h('table', { class: 'data' },
            h('thead', null, h('tr', null,
              h('th', { class: 'num' }, 'No'), h('th', null, 'Tipe'), h('th', { class: 'num' }, 'Poin maks'),
              h('th', { class: 'num' }, 'Rata-rata'), h('th', { class: 'num' }, 'p-value'), h('th', null, 'Kategori'), h('th', null, 'Tindak lanjut'))),
            h('tbody', null, rows.map((r) => h('tr', null,
              h('td', { class: 'num' }, r.no),
              h('td', null, h('span', { class: 'chip' }, TYPE_SHORT[r.type])),
              h('td', { class: 'num' }, r.max),
              h('td', { class: 'num' }, nfmt(r.mean)),
              h('td', { class: 'num' }, r.p + '%'),
              h('td', null, h('span', { class: 'chip ' + (r.level === 'Mudah' ? 'ok' : r.level === 'Sedang' ? 'warn' : 'bad') }, r.level)),
              h('td', { class: 'small muted' }, r.level === 'Sukar' ? 'Ulas ulang konsep prasyarat' : r.level === 'Mudah' ? 'Tingkatkan level kognitif' : 'Pertahankan')))))),
        h('p', { class: 'hint', style: 'margin-top:10px' }, 'Butir dengan p-value < 40% umumnya menandakan konsep belum dikuasai atau soal terlalu kompleks.')));
  }

  function statMini(label, value) {
    return h('div', null, h('div', { class: 'small muted' }, label), h('div', { style: 'font:700 1.15rem var(--serif)' }, String(value)));
  }

  /* -------------------------------------------------------------- kartu */
  function kartuView() {
    const exams = store.exams();
    if (!exams.length) return h('div', { class: 'card' }, emptyBox('Belum ada ujian', 'Buat ujian terlebih dahulu.'));
    const stateK = { examId: state.examId || exams[0].id, classId: store.classes()[0].id };
    const host2 = h('div');
    const paintK = () => {
      const exam = store.examById(stateK.examId);
      const students = store.students(stateK.classId);
      host2.replaceChildren(
        h('div', { class: 'card' },
          h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:12px' },
            h('div', { class: 'field' }, h('label', null, 'Ujian'), h('select', { onchange: (e) => { stateK.examId = e.target.value; paintK(); } },
              exams.map((x) => h('option', { value: x.id, selected: x.id === stateK.examId }, x.title)))),
            h('div', { class: 'field' }, h('label', null, 'Kelas'), h('select', { onchange: (e) => { stateK.classId = e.target.value; paintK(); } },
              store.classes().map((c) => h('option', { value: c.id, selected: c.id === stateK.classId }, c.name)))),
            h('button', { class: 'btn', type: 'button', onclick: () => printHTML('Kartu Peserta', printKartu(exam, stateK.classId)) }, icon('print'), 'Cetak kartu'),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => exportCSV('kartu-peserta', students.map((s) => [s.nis, s.name, store.classById(stateK.classId).name, exam.title, exam.token, exam.duration + ' menit']), ['NIS', 'Nama', 'Kelas', 'Ujian', 'Token', 'Durasi']) }, icon('download'), 'CSV')),
          h('div', { class: 'callout' }, 'Cetak kartu memuat token, jadwal, dan identitas peserta. Bagikan token hanya saat ujian dimulai.')),
        h('div', { class: 'grid three' }, students.slice(0, 9).map((st) => h('div', { class: 'card tight' },
          h('div', { class: 'small muted' }, exam.title),
          h('div', { style: 'font-weight:700;margin:4px 0' }, st.name),
          h('div', { class: 'small mono' }, st.nis),
          h('div', { class: 'row', style: 'justify-content:space-between;margin-top:8px' },
            h('span', { class: 'chip' }, store.classById(stateK.classId).name),
            h('span', { class: 'chip info mono' }, exam.token))))));
    };
    paintK();
    return host2;
  }

  paint();
  return host;
}

function printKartu(exam, classId) {
  const s = store.get();
  const students = store.students(classId);
  const cards = students.map((st) => `
    <div style="border:1px solid #444;border-radius:6px;padding:10px 12px;width:48%;display:inline-block;vertical-align:top;margin:0 1% 10px 0;box-sizing:border-box">
      <div style="font-size:8pt">${escapeHTML(s.school.name)} · ${exam.title}</div>
      <div style="font-weight:700;font-size:11pt;margin:4px 0">${escapeHTML(st.name)}</div>
      <div style="font-size:9pt">NIS ${escapeHTML(st.nis)} · ${escapeHTML(store.classById(classId)?.name || '')}</div>
      <div style="font-size:9pt;margin-top:4px">Token: <b>${escapeHTML(exam.token)}</b> · ${exam.duration} menit · KKM ${exam.kkm}</div>
    </div>`).join('');
  return `${kopSurat(s.school)}<h1>Kartu Peserta Ujian</h1><div style="margin-bottom:10px">${cards}</div>`;
}

function printHasil(exam) {
  const s = store.get();
  const subs = store.submissionsFor(exam.id);
  const rows = subs.map((x) => `<tr><td>${escapeHTML(x.name)}</td><td>${escapeHTML(store.studentByNis(x.nis)?.className || '')}</td><td>${x.score}</td><td>${x.score >= exam.kkm ? 'Tuntas' : 'Belum tuntas'}</td><td>${x.violations || 0}</td></tr>`).join('') ||
    '<tr><td colspan="5">Belum ada jawaban.</td></tr>';
  return `${kopSurat(s.school)}<h1>Rekap Hasil Ujian</h1>
    <div class="meta"><b>Ujian</b><span>${escapeHTML(exam.title)}</span><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span><b>KKM</b><span>${exam.kkm}</span></div>
    <table><thead><tr><th>Nama</th><th>Kelas</th><th>Nilai</th><th>Status</th><th>Pelanggaran</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sig"><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}

function emptyBox(title, text) {
  return h('div', { class: 'empty' }, h('strong', null, title), h('div', null, text));
}

/* ============================================================ MURID: CBT */
export function renderExam({ examId, session, navigate }) {
  const exam = store.examById(examId);
  const student = store.studentByNis(session.nis);

  if (!exam || !student) {
    return centeredCard('Ujian tidak ditemukan', 'Tautan ujian tidak valid atau sudah dihapus.',
      h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal'));
  }
  if (exam.status !== 'aktif') {
    return centeredCard('Ujian belum dibuka', 'Guru belum mengaktifkan ujian ini. Coba lagi nanti.',
      h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal'));
  }
  if (!exam.classIds.includes(session.classId)) {
    return centeredCard('Bukan peserta ujian', 'Ujian ini diperuntukkan bagi kelas lain.',
      h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal'));
  }
  const prevSub = store.submissionOf(exam.id, session.nis);
  const used = store.attemptsUsed(exam.id, session.nis);
  if (prevSub && used >= (exam.maxAttempts || 1)) {
    return centeredCard('Batas percobaan tercapai',
      `Nilai terakhir Anda ${nfmt(prevSub.score)}. Ujian ini boleh dikerjakan ${exam.maxAttempts || 1} kali.`,
      h('a', { class: 'btn primary', href: '#/hasil/' + prevSub.id }, 'Lihat hasil'));
  }

  let existingAttempt = store.attemptGet(exam.id, session.nis);
  // Sisa attempt yang tersimpan saat menutup tab setelah submit tidak boleh
  // membuat murid tampak "sedang mengerjakan" di monitoring guru.
  if (prevSub && existingAttempt) { store.attemptClear(exam.id, session.nis); existingAttempt = null; }
  if (existingAttempt?.status === 'stopped') {
    return centeredCard('Pengerjaan dihentikan', existingAttempt.message || 'Guru menghentikan pengerjaan ujian Anda.',
      h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal'));
  }

  /* --- layar kunci --- */
  const lockHost = h('div', { class: 'lock-screen' });
  const TOKEN_KEY = 'nsb.tok.' + exam.id;
  const tokenOk = () => sessionStorage.getItem(TOKEN_KEY) === String(exam.token);
  let started = false;

  function lockScreen() {
    const needToken = !tokenOk();
    lockHost.replaceChildren(h('div', { class: 'lock-card' },
      h('div', { class: 'row', style: 'gap:10px;align-items:center;margin-bottom:8px' },
        icon('lock'), h('h1', { style: 'margin:0;font-size:1.3rem' }, 'Sebelum mulai')),
      h('p', { class: 'muted' }, `${exam.title} · ${exam.duration} menit · ${exam.questions.length} soal · KKM ${exam.kkm}`),
      needToken ? h('div', { class: 'field', style: 'margin-bottom:6px' },
        h('label', { for: 'exam-token' }, 'Token ujian'),
        h('input', { id: 'exam-token', class: 'mono', placeholder: 'Masukkan token dari guru', style: 'text-transform:uppercase' }),
        h('div', { class: 'hint' }, 'Token diberikan guru saat ujian dimulai.')) : null,
      h('ul', { class: 'rule-list' },
        rule('Kerjakan sendiri. Aplikasi mencatat perpindahan tab dan kehilangan fokus.'),
        rule('Jawaban tersimpan otomatis setiap kali diubah.'),
        rule('Waktu berjalan terus meski halaman ditutup; sisa waktu mengikuti waktu mulai.'),
        rule('Jika keluar dari halaman, buka kembali tautan yang sama untuk melanjutkan.')),
      h('div', { class: 'callout' },
        'Jawaban disimpan di perangkat ini saja. Guru harus memeriksa hasil pada perangkat yang sama, atau gunakan satu perangkat bergiliran (mode kios). Aplikasi juga mencoba masuk mode layar penuh; bila browser menolak, ujian tetap dapat dikerjakan dengan pengawasan guru.'),
      h('div', { class: 'row', style: 'margin-top:14px' },
        h('button', { class: 'btn primary', type: 'button', onclick: startExam }, icon('unlock'), 'Mulai ujian'),
        h('a', { class: 'btn ghost', href: '#/siswa' }, 'Batal'))));
  }

  async function startExam() {
    if (started) return;
    if (!tokenOk()) {
      const input = lockHost.querySelector('#exam-token');
      const value = String(input?.value || '').trim().toUpperCase();
      if (!value) { toast('Token ujian belum diisi.', 'warn'); input?.focus(); return; }
      if (value !== String(exam.token)) { toast('Token ujian tidak sesuai.', 'bad'); input?.focus(); return; }
      sessionStorage.setItem(TOKEN_KEY, value);
    }
    try {
      if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch { toast('Layar penuh tidak tersedia; ujian tetap berjalan.', 'warn'); }
    started = true;
    startRuntime();
  }

  /* --- runtime --- */
  function startRuntime() {
    const attempt = existingAttempt || {
      examId: exam.id, nis: session.nis, answers: {}, flags: {}, violations: 0,
      startedAt: new Date().toISOString(), status: 'running', shuffles: {},
    };
    attempt.status = 'running';
    if (!Array.isArray(attempt.order) || attempt.order.length !== exam.questions.length) {
      const order = exam.questions.map((_, i) => i);
      if (exam.shuffle) {
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
      }
      attempt.order = order;
    }
    store.attemptSave(attempt);
    const qAt = (i) => exam.questions[attempt.order[i]];

    const totalMs = exam.duration * 60000;
    const endAt = new Date(attempt.startedAt).getTime() + totalMs;
    let current = 0;
    let submitted = false;

    const shell = h('div', { class: 'exam-shell' });
    const timerEl = h('span', { class: 'timer mono' }, '--:--');
    const head = h('div', { class: 'exam-top' },
      h('div', null,
        h('div', { style: 'font-weight:700' }, exam.title),
        h('div', { style: 'font-size:.78rem;opacity:.85' }, `${student.name} · ${session.className}`)),
      h('div', { style: 'margin-left:auto;display:flex;gap:10px;align-items:center' },
        h('span', { style: 'font-size:.78rem;opacity:.9' }, `Soal ${current + 1}/${exam.questions.length}`),
        timerEl,
        h('button', { class: 'btn small', type: 'button', style: 'background:rgba(255,255,255,.16);color:#fff;border-color:transparent', onclick: () => askSubmit() }, 'Kumpulkan')));

    const bodyHost = h('div', { class: 'exam-body' });
    const paletteHost = h('div', { class: 'palette card tight' });
    bodyHost.append(h('div', { class: 'stack', style: 'gap:12px' }, h('div', { id: 'qhost' }), h('div', { class: 'row-between' },
      h('button', { class: 'btn', type: 'button', onclick: () => go(current - 1) }, '← Sebelumnya'),
      h('button', { class: 'btn', type: 'button', onclick: () => toggleFlag() }, icon('star'), 'Ragu-ragu'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => go(current + 1) }, 'Berikutnya →'))), paletteHost);
    shell.append(head, bodyHost);

    function shuffleFor(qid) {
      const n = exam.questions.find((q) => q.id === qid)?.rights?.length || 0;
      // Tanpa pengacakan, pilihan kanan tetap berurutan 0..n-1 (bukan daftar soal).
      if (exam.shuffle === false) return Array.from({ length: n }, (_, i) => i);
      if (!attempt.shuffles[qid]) {
        const arr = [];
        for (let i = 0; i < n; i++) arr.push(i);
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        attempt.shuffles[qid] = arr;
        store.attemptSave(attempt);
      }
      return attempt.shuffles[qid];
    }

    function renderQ() {
      const q = qAt(current);
      const host = shell.querySelector('#qhost');
      const wrap = h('div', { class: 'q-card' });
      wrap.append(
        h('div', { class: 'q-num' }, `Soal ${current + 1} dari ${exam.questions.length} · ${TYPE_LABEL[q.type]} · ${q.points} poin`),
        h('div', { class: 'q-text' }, q.text));

      const ans = attempt.answers[q.id];

      if (q.type === 'pg' || q.type === 'pgk') {
        const multi = q.type === 'pgk';
        const selected = multi ? (Array.isArray(ans) ? ans : []) : Number(ans);
        const opts = h('div');
        q.options.forEach((opt, oi) => {
          const input = h('input', {
            type: multi ? 'checkbox' : 'radio', name: 'q_' + q.id, checked: multi ? selected.includes(oi) : selected === oi,
            onchange: () => {
              if (multi) {
                const set = new Set(Array.isArray(attempt.answers[q.id]) ? attempt.answers[q.id] : []);
                if (input.checked) set.add(oi); else set.delete(oi);
                attempt.answers[q.id] = [...set].sort((a, b) => a - b);
              } else attempt.answers[q.id] = oi;
              persist(); paintPalette(); markSel();
            },
          });
          const row = h('label', { class: 'opt' + ((multi ? selected.includes(oi) : selected === oi) ? ' sel' : '') },
            input, h('span', { class: 'opt-key' }, String.fromCharCode(65 + oi)), h('span', null, opt));
          opts.appendChild(row);
        });
        wrap.append(opts);
        function markSel() {
          [...opts.children].forEach((row, i) => {
            const sel = multi ? (attempt.answers[q.id] || []).includes(i) : attempt.answers[q.id] === i;
            row.classList.toggle('sel', sel);
          });
        }
      }

      if (q.type === 'match') {
        const order = shuffleFor(q.id);
        const map = attempt.answers[q.id] || {};
        q.lefts.forEach((left, li) => {
          const sel = h('select', {
            onchange: (e) => {
              const map = { ...(attempt.answers[q.id] || {}) };
              if (e.target.value === '') delete map[li]; else map[li] = Number(e.target.value);
              attempt.answers[q.id] = map;
              persist(); paintPalette();
            },
          }, h('option', { value: '' }, '— pilih pasangan —'),
            order.map((rightIdx) => h('option', { value: rightIdx, selected: map[li] === rightIdx }, q.rights[rightIdx])));
          wrap.append(h('div', { class: 'match-row' }, h('div', null, h('b', { class: 'small' }, `${li + 1}. `), left), sel));
        });
      }

      if (q.type === 'tf') {
        const arr = Array.isArray(attempt.answers[q.id]) ? [...attempt.answers[q.id]] : q.items.map(() => null);
        q.items.forEach((it, i) => {
          const choose = (val) => {
            arr[i] = val; attempt.answers[q.id] = arr; persist(); paintPalette();
            paintTF();
          };
          wrap.append(h('div', { class: 'tf-row', 'data-i': i },
            h('span', null, h('b', null, `${i + 1}. `), it.statement),
            h('div', { class: 'row', style: 'gap:6px' },
              h('button', { class: 'btn small' + (arr[i] === true ? ' primary' : ''), type: 'button', 'data-v': 'true', onclick: () => choose(true) }, 'Benar'),
              h('button', { class: 'btn small' + (arr[i] === false ? ' danger' : ''), type: 'button', 'data-v': 'false', onclick: () => choose(false) }, 'Salah'))));
        });
        function paintTF() {
          [...wrap.querySelectorAll('.tf-row')].forEach((row) => {
            const i = Number(row.dataset.i);
            const [b, s] = row.querySelectorAll('button');
            b.className = 'btn small' + (arr[i] === true ? ' primary' : '');
            s.className = 'btn small' + (arr[i] === false ? ' danger' : '');
          });
        }
      }

      if (q.type === 'essay') {
        wrap.append(h('textarea', {
          placeholder: 'Tulis jawaban uraian Anda…', value: attempt.answers[q.id] || '', style: 'min-height:180px',
          oninput: (e) => { attempt.answers[q.id] = e.target.value; persist(); paintPalette(); },
        }));
      }

      host.replaceChildren(wrap);
    }

    function persist() {
      attempt.answers = attempt.answers || {};
      store.attemptSave({ ...attempt, current });
      checkStop();
    }

    function go(i) {
      if (i < 0 || i >= exam.questions.length) { if (i >= exam.questions.length) askSubmit(); return; }
      current = i; renderQ(); paintPalette();
      shell.querySelector('.exam-top span').textContent = `Soal ${current + 1}/${exam.questions.length}`;
      store.attemptSave({ ...attempt, current });
    }

    function toggleFlag() {
      const q = qAt(current);
      attempt.flags = attempt.flags || {};
      attempt.flags[q.id] = !attempt.flags[q.id];
      store.attemptSave({ ...attempt, current });
      paintPalette();
    }

    function answered(q) {
      const a = attempt.answers[q.id];
      if (a === undefined || a === null) return false;
      if (q.type === 'essay') return String(a).trim().length > 2;
      if (q.type === 'pgk') return Array.isArray(a) && a.length > 0;
      if (q.type === 'match') return a && Object.keys(a).length > 0;
      if (q.type === 'tf') return Array.isArray(a) && a.some((v) => v !== null && v !== undefined);
      return a !== null && a !== '';
    }

    function paintPalette() {
      const grid = h('div', { class: 'palette-grid' }, exam.questions.map((_, i) => {
        const q = qAt(i);
        const state = attempt.flags?.[q.id] ? 'flag' : answered(q) ? 'answered' : 'empty';
        return h('button', {
          class: 'pal-btn' + (i === current ? ' current' : ''), type: 'button', 'data-state': state,
          'aria-current': i === current ? 'true' : null,
          onclick: () => go(i),
        }, i + 1);
      }));
      const totalAnswered = exam.questions.filter(answered).length;
      paletteHost.replaceChildren(
        h('div', { class: 'row-between' }, h('b', null, 'Daftar soal'), h('span', { class: 'small muted' }, `${totalAnswered}/${exam.questions.length}`)),
        grid,
        h('div', { class: 'pal-legend' },
          legend('var(--green)', 'Terjawab'), legend('var(--amber)', 'Ragu'), legend('var(--line-strong)', 'Kosong')),
        h('hr', { class: 'hr' }),
        h('div', { class: 'small muted' }, `Pelanggaran: ${attempt.violations || 0}`),
        h('div', { class: 'small muted' }, `Sisa waktu ${exam.duration} menit sejak mulai.`),
        h('button', { class: 'btn primary block', type: 'button', style: 'margin-top:8px', onclick: () => askSubmit() }, 'Kumpulkan jawaban'));
    }

    function legend(color, label) {
      return h('span', null, h('i', { style: `background:${color}` }), label);
    }

    /* timer */
    const tick = () => {
      const left = Math.max(0, endAt - Date.now());
      const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
      timerEl.textContent = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
      timerEl.classList.toggle('low', left < 60000);
      if (left <= 0 && !submitted) { toast('Waktu habis. Jawaban dikumpulkan otomatis.', 'warn'); doSubmit(true); }
    };
    const timerId = setInterval(tick, 1000);

    /* pengawasan ringan */
    let lastViolation = 0;
    const violation = (reason) => {
      if (submitted || Date.now() - lastViolation < 1500) return;
      lastViolation = Date.now();
      attempt.violations = (attempt.violations || 0) + 1;
      attempt.lastViolation = reason;
      store.attemptSave({ ...attempt, current });
      paintPalette();
      if (attempt.violations === 3 || attempt.violations === 6) {
        modal({
          title: 'Peringatan pengawasan',
          body: h('div', null,
            h('p', null, `Anda terdeteksi keluar dari halaman ujian (${attempt.violations}×). Kejadian ini dicatat dan dapat dilihat guru.`),
            h('p', { class: 'muted' }, 'Tetap fokus pada ujian. Bila perlu bantuan, angkat tangan dan panggil pengawas.')),
          actions: [{ label: 'Mengerti', kind: 'primary' }],
        });
      }
    };
    const onVis = () => { if (document.hidden) violation('TAB_SWITCH'); };
    const onBlur = () => violation('WINDOW_BLUR');
    // Meninggalkan halaman (tombol Back / ganti hash) harus menghentikan timer,
    // supaya tidak ada salinan kedua yang mengirim jawaban lama saat waktu habis.
    const onLeave = () => { if (!submitted) cleanup(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    window.addEventListener('hashchange', onLeave, { once: true });

    function checkStop() {
      const fresh = store.attemptGet(exam.id, session.nis);
      if (fresh?.status === 'stopped' && !submitted) {
        submitted = true;
        cleanup();
        shell.replaceChildren(centeredCard('Pengerjaan dihentikan', fresh.message || 'Guru menghentikan pengerjaan Anda.',
          h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal')));
      }
    }

    const saveOnExit = () => { if (!submitted) store.attemptSave({ ...attempt, current }); };

    function cleanup() {
      clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('beforeunload', saveOnExit);
      window.removeEventListener('hashchange', onLeave);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }

    function askSubmit() {
      const total = exam.questions.length;
      const answeredCount = exam.questions.filter(answered).length;
      const flagged = exam.questions.filter((q) => attempt.flags?.[q.id]).length;
      modal({
        title: 'Kumpulkan jawaban?',
        body: h('div', null,
          h('p', null, 'Setelah dikumpulkan, jawaban tidak dapat diubah.'),
          h('div', { class: 'row', style: 'gap:8px' },
            h('span', { class: 'chip ok' }, `Terjawab ${answeredCount}`),
            h('span', { class: 'chip warn' }, `Ragu ${flagged}`),
            h('span', { class: 'chip bad' }, `Kosong ${total - answeredCount}`))),
        actions: [
          { label: 'Periksa lagi', kind: 'ghost' },
          { label: 'Ya, kumpulkan', kind: 'primary', onClick: () => { doSubmit(false); } },
        ],
      });
    }

    function doSubmit(auto) {
      if (submitted) return;
      submitted = true;
      const sub = store.submitExam({ exam, student: { ...student, classId: session.classId }, answers: attempt.answers, startedAt: attempt.startedAt, violations: attempt.violations || 0, auto });
      store.attemptClear(exam.id, session.nis);
      sessionStorage.removeItem(TOKEN_KEY);
      cleanup();
      navigate('#/hasil/' + sub.id);
    }

    renderQ();
    paintPalette();
    tick();
    window.addEventListener('beforeunload', saveOnExit);
    show(shell);
  }

  function show(node) {
    lockHost.replaceWith(node);
    document.getElementById('app').replaceChildren(node);
  }

  // Jika ada pengerjaan yang belum selesai (mis. tab tertutup lalu dibuka lagi),
  // lanjutkan otomatis: attempt yang tersimpan membuktikan token sudah dimasukkan.
  if (existingAttempt?.status === 'running') {
    started = true;
    // Router masih akan memasang node ini; jalankan runtime setelah pemasangan
    // selesai agar konten ujian tidak tertimpa kembali.
    lockHost.replaceChildren(centeredCard('Melanjutkan pengerjaan…', 'Sisa waktu berjalan sejak Anda mulai.', null));
    setTimeout(() => startRuntime(), 0);
    return lockHost;
  }

  lockScreen();
  return lockHost;
}

function rule(text) {
  return h('li', null, icon('warn'), h('span', null, text));
}

function centeredCard(title, text, action) {
  return h('div', { class: 'lock-screen' },
    h('div', { class: 'lock-card', style: 'text-align:center' },
      h('h1', { style: 'font-size:1.3rem' }, title),
      h('p', { class: 'muted' }, text),
      h('div', { style: 'margin-top:12px' }, action)));
}

/* ------------------------------------------------------------- hasil */
export function renderHasil({ subId, session }) {
  const s = store.get();
  const sub = s.submissions.find((x) => x.id === subId) || null;
  const notOwner = sub && session?.role === 'siswa' && String(sub.nis) !== String(session.nis);
  if (!sub || notOwner) return centeredCard('Hasil tidak ditemukan', 'Tautan hasil tidak valid atau bukan milik akun ini.', h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali ke portal'));

  const exam = store.examById(sub.examId);
  if (!exam) return centeredCard('Ujian tidak ditemukan', 'Data ujian sudah dihapus.', h('a', { class: 'btn primary', href: '#/siswa' }, 'Kembali'));

  const lulus = sub.score >= exam.kkm;
  const essays = exam.questions.filter((q) => q.type === 'essay');
  // Esai dianggap menunggu penilaian bila submission belum dinilai guru dan
  // memang ada jawaban esai yang perlu diperiksa (nilai 0 bukan berarti belum dinilai).
  const pending = sub.status !== 'graded' && essays.some((q) => essayText(sub.answers[q.id]).trim());

  return h('div', { class: 'shell' },
    h('aside', { class: 'side' }, h('div', { class: 'brand' },
      h('div', { class: 'brand-mark' }, 'N'), h('div', null, h('div', { class: 'brand-name' }, 'Nesaba Smart Class'), h('div', { class: 'brand-sub' }, s.school.name)))),
    h('main', { class: 'main', id: 'main' },
      h('header', { class: 'topbar' }, h('div', null, h('div', { class: 'topbar-title' }, 'Hasil ujian'), h('div', { class: 'topbar-sub' }, exam.title)),
        h('div', { class: 'topbar-actions' }, h('a', { class: 'btn small', href: '#/siswa' }, 'Kembali ke portal'))),
      h('div', { class: 'content' },
        h('div', { class: 'grid split' },
          h('section', { class: 'card', style: 'text-align:center' },
            h('div', { class: 'small muted' }, 'Nilai akhir'),
            h('div', { class: 'score-big' }, nfmt(sub.score)),
            h('div', { class: 'row', style: 'justify-content:center;margin-top:8px' },
              h('span', { class: 'chip ' + (lulus ? 'ok' : 'bad') }, lulus ? 'Tuntas' : 'Belum tuntas'),
              h('span', { class: 'chip' }, `KKM ${exam.kkm}`)),
            pending ? h('p', { class: 'small muted', style: 'margin-top:10px' }, 'Sebagian jawaban esai menunggu penilaian guru.') : null,
            h('hr', { class: 'hr' }),
            h('div', { class: 'kv', style: 'text-align:left' },
              h('dt', null, 'Murid'), h('dd', null, sub.name),
              h('dt', null, 'Kelas'), h('dd', null, store.studentByNis(sub.nis)?.className || '—'),
              h('dt', null, 'Dikumpulkan'), h('dd', null, fmtDateTime(sub.submittedAt)),
              h('dt', null, 'Durasi'), h('dd', null, Math.round((sub.durationSec || 0) / 60) + ' menit'),
              h('dt', null, 'Pelanggaran'), h('dd', null, String(sub.violations || 0))),
            h('button', { class: 'btn primary block', type: 'button', style: 'margin-top:14px', onclick: () => printHTML('Hasil Ujian', printHasilSiswa(sub, exam)) }, icon('print'), 'Cetak hasil')),
          h('section', { class: 'card' },
            h('div', { class: 'card-head' }, h('div', null, h('h2', { class: 'card-title' }, 'Rincian jawaban'), h('p', { class: 'card-sub' }, 'Hijau = benar, merah = perlu perbaikan'))),
            h('div', { class: 'stack', style: 'gap:10px' }, exam.questions.map((q, i) => {
              const got = sub.graded?.[q.id] ?? 0;
              const ok = got >= q.points;
              return h('div', { style: 'border:1px solid var(--line);border-radius:10px;padding:10px 12px' },
                h('div', { class: 'row-between' },
                  h('div', { class: 'small muted' }, `Soal ${i + 1} · ${TYPE_LABEL[q.type]}`),
                  h('span', { class: 'chip ' + (ok ? 'ok' : got > 0 ? 'warn' : 'bad') }, `${nfmt(got)}/${q.points}`)),
                h('div', { style: 'font-weight:600;margin:4px 0;font-size:.9rem' }, q.text),
                q.type === 'essay'
                  ? h('div', { class: 'small muted', style: 'font-style:italic' }, essayText(sub.answers[q.id]) || 'Tidak dijawab')
                  : h('div', { class: 'small muted' }, 'Jawaban: ' + summarizeAnswer(q, sub.answers[q.id])));
            })))))));
}

function summarizeAnswer(q, ans) {
  if (ans === undefined || ans === null) return '—';
  if (q.type === 'pg') return String.fromCharCode(65 + Number(ans)) + '. ' + (q.options[Number(ans)] || '');
  if (q.type === 'pgk') return (ans || []).map((i) => String.fromCharCode(65 + i) + '. ' + q.options[i]).join('; ') || '—';
  if (q.type === 'match') return Object.entries(ans || {}).map(([l, r]) => `${q.lefts[l]} → ${q.rights[r]}`).join('; ') || '—';
  if (q.type === 'tf') return (ans || []).map((v, i) => `${i + 1}. ${v === true ? 'Benar' : v === false ? 'Salah' : '—'}`).join('; ');
  return essayText(ans) || '—';
}

function printHasilSiswa(sub, exam) {
  const s = store.get();
  const rows = exam.questions.map((q, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(q.text)}</td><td>${sub.graded?.[q.id] ?? 0}</td><td>${q.points}</td></tr>`).join('');
  return `${kopSurat(s.school)}<h1>Hasil Ujian</h1>
    <div class="meta"><b>Nama</b><span>${escapeHTML(sub.name)}</span><b>Kelas</b><span>${escapeHTML(store.studentByNis(sub.nis)?.className || '')}</span><b>Ujian</b><span>${escapeHTML(exam.title)}</span><b>Nilai</b><span>${sub.score} (KKM ${exam.kkm})</span></div>
    <table><thead><tr><th>No</th><th>Butir</th><th>Skor</th><th>Maks</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* ============================================================ PORTAL MURID */
export function renderPortalSiswa({ navigate, session }) {
  const s = store.get();
  const st = store.studentByNis(session.nis);
  if (!st) return centeredCard('Sesi tidak valid', 'Silakan masuk kembali.', h('a', { class: 'btn primary', href: '#/login' }, 'Masuk'));

  const grades = store.gradesFor(st.classId, SUBJECT.name)[st.nis] || {};
  const fin = store.finalScore(grades);
  const att = store.attendanceSummary(st.classId, SUBJECT.name)[st.nis] || { H: 0, S: 0, I: 0, A: 0, total: 0 };
  const exams = s.exams.filter((e) => e.status === 'aktif' && e.classIds.includes(st.classId));
  const mySubs = s.submissions.filter((x) => x.nis === st.nis);
  const logout = () => { store.clearSession(); sessionStorage.clear(); navigate('#/login'); };

  const statRow = h('div', { class: 'grid four' },
    statCard('Nilai KIK', fin === null ? '—' : nfmt(fin), store.predikat(fin).label, fin !== null && fin >= 75 ? 'green' : 'amber'),
    statCard('Kehadiran', `${att.H}/${att.total}`, att.total ? `${pct(att.H, att.total)}% hadir` : 'belum ada data', 'green'),
    statCard('Ujian tersedia', String(exams.length), exams.length ? 'masukkan token untuk mulai' : 'tidak ada ujian aktif', 'amber'),
    statCard('Ujian selesai', String(mySubs.length), mySubs.length ? `rata-rata ${nfmt(Math.round((mySubs.reduce((a, b) => a + b.score, 0) / mySubs.length) * 10) / 10)}` : 'belum ada', ''));

  const gradeLine = (label, val, w) => h('tr', null,
    h('td', null, label), h('td', { class: 'num' }, val ?? '—'), h('td', { class: 'num' }, w + '%'));

  const gradeCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', null,
      h('h2', { class: 'card-title' }, 'Nilai saya'),
      h('p', { class: 'card-sub' }, SUBJECT.name))),
    h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, h('th', null, 'Komponen'), h('th', { class: 'num' }, 'Nilai'), h('th', { class: 'num' }, 'Bobot'))),
      h('tbody', null,
        gradeLine('Sumatif 1', grades.s1, s.settings.weights.s1),
        gradeLine('Sumatif 2', grades.s2, s.settings.weights.s2),
        gradeLine('Sumatif Tengah Semester', grades.sts, s.settings.weights.sts),
        gradeLine('Sumatif Akhir Semester', grades.sas, s.settings.weights.sas)))),
    fin !== null ? h('div', { class: 'callout green', style: 'margin-top:12px' },
      h('b', null, 'Deskripsi: '), store.deskripsi(grades, fin)) : null);

  const examItem = (e) => {
    const done = store.submissionOf(e.id, st.nis);
    const used = store.attemptsUsed(e.id, st.nis);
    const max = e.maxAttempts || 1;
    const remaining = Math.max(0, max - used);
    const token = h('input', { placeholder: 'Token dari guru', class: 'mono', style: 'text-transform:uppercase', maxlength: '12' });
    const startBtn = (label) => h('button', {
      class: 'btn small primary', type: 'button',
      onclick: () => {
        const val = token.value.trim().toUpperCase();
        if (val !== e.token) { toast('Token ujian tidak sesuai.', 'bad'); return; }
        sessionStorage.setItem('nsb.tok.' + e.id, val);
        navigate('#/ujian/' + e.id);
      },
    }, label);

    const action = remaining > 0
      ? h('div', { style: 'margin-top:8px' },
        done ? h('div', { class: 'small muted', style: 'margin-bottom:6px' },
          `Nilai terakhir ${nfmt(done.score)} · sisa percobaan ${remaining} dari ${max}`) : null,
        h('div', { class: 'row', style: 'gap:6px' }, token, startBtn(done ? `Coba lagi (${used + 1}/${max})` : 'Mulai')))
      : h('div', { style: 'margin-top:8px' },
        h('span', { class: 'chip ok' }, `Selesai · nilai ${nfmt(done?.score)}`),
        h('a', { class: 'btn small ghost', href: '#/hasil/' + (done?.id || ''), style: 'margin-left:6px' }, 'Lihat'));
    return h('div', { style: 'border:1px solid var(--line);border-radius:10px;padding:10px 12px' },
      h('div', { style: 'font-weight:600' }, e.title),
      h('div', { class: 'small muted' }, `${e.questions.length} soal · ${e.duration} menit · KKM ${e.kkm}`),
      action);
  };

  const examCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', null, h('h2', { class: 'card-title' }, 'Ujian aktif'))),
    exams.length
      ? h('div', { class: 'stack', style: 'gap:10px' }, exams.map(examItem))
      : h('div', { class: 'empty' }, h('strong', null, 'Tidak ada ujian aktif'), 'Ujian muncul di sini setelah guru mengaktifkannya.'),
    h('p', { class: 'hint', style: 'margin-top:10px' }, 'Token hanya berlaku untuk ujian yang sedang aktif dan diberikan guru di ruang ujian.'));

  const histRow = (x) => {
    const ex = store.examById(x.examId);
    const kkm = ex?.kkm || 75;
    return h('tr', null,
      h('td', null, ex?.title || x.examId),
      h('td', { class: 'num' }, nfmt(x.score)),
      h('td', null, h('span', { class: 'chip ' + (x.score >= kkm ? 'ok' : 'bad') }, x.score >= kkm ? 'Tuntas' : 'Belum')),
      h('td', { class: 'small muted' }, fmtDateTime(x.submittedAt)),
      h('td', null, h('a', { class: 'btn small ghost', href: '#/hasil/' + x.id }, 'Rincian')));
  };

  const histCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', null, h('h2', { class: 'card-title' }, 'Riwayat ujian'))),
    mySubs.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
        h('thead', null, h('tr', null,
          h('th', null, 'Ujian'), h('th', { class: 'num' }, 'Nilai'), h('th', null, 'Status'),
          h('th', null, 'Dikumpulkan'), h('th', null, ''))),
        h('tbody', null, mySubs.map(histRow))))
      : h('div', { class: 'empty' }, h('strong', null, 'Belum ada riwayat'), 'Hasil ujian tampil setelah Anda mengumpulkan jawaban.'));

  const aside = h('aside', { class: 'side' },
    h('div', { class: 'brand' },
      h('div', { class: 'brand-mark' }, 'N'),
      h('div', null,
        h('div', { class: 'brand-name' }, 'Nesaba Smart Class'),
        h('div', { class: 'brand-sub' }, s.school.name))),
    h('nav', { class: 'nav' },
      h('a', { class: 'nav-item', href: '#/siswa', 'aria-current': 'page' }, icon('home'), h('span', null, 'Portal saya'))),
    h('div', { class: 'side-foot' },
      h('div', { class: 'who' },
        h('div', { class: 'avatar' }, st.name.split(' ').map((w) => w[0]).slice(0, 2).join('')),
        h('div', null, h('div', { class: 'who-name' }, st.name), h('div', { class: 'who-role' }, st.className))),
      h('button', { class: 'btn small ghost', type: 'button', style: 'color:#cfded5', onclick: logout }, icon('logout'), 'Keluar')));

  const main = h('main', { class: 'main', id: 'main' },
    h('header', { class: 'topbar' },
      h('div', null,
        h('div', { class: 'topbar-title' }, 'Portal murid'),
        h('div', { class: 'topbar-sub' }, `${st.name} · ${st.className}`)),
      h('div', { class: 'topbar-actions' },
        h('button', { class: 'btn small ghost', type: 'button', onclick: logout }, icon('logout'), 'Keluar'))),
    h('div', { class: 'content' },
      h('div', { class: 'stack' },
        deviceNote('Nilai, absensi, dan ujian pada portal ini dibaca dari data di perangkat ini. Ujian kelas sebaiknya dikerjakan bergiliran di perangkat guru.'),
        statRow,
        h('div', { class: 'grid split' }, gradeCard, examCard),
        histCard)));

  return h('div', { class: 'shell' }, aside, main);
}

function statCard(label, value, foot, tone) {
  return h('section', { class: 'card tight' },
    h('div', { class: 'stat ' + (tone || '') },
      h('div', { class: 'stat-label' }, label),
      h('div', { class: 'stat-value' }, value),
      h('div', { class: 'stat-foot' }, foot)));
}

/* ============================================================== KEPSEK */
export function renderKepsek({ navigate }) {
  const s = store.get();
  const journal = store.journalList();
  const subs = s.submissions;
  const avg = subs.length ? Math.round((subs.reduce((a, b) => a + b.score, 0) / subs.length) * 10) / 10 : 0;
  let hCount = 0, tCount = 0;
  for (const rec of Object.values(s.attendance)) {
    for (const v of Object.values(rec.records || {})) { tCount++; if (v === 'H') hCount++; }
  }
  const perClass = s.classes.map((c) => {
    const values = c.students.map((st) => store.finalScore(store.gradesFor(c.id, subj)[st.nis])).filter((v) => v !== null);
    const mean = values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0;
    return { name: c.name, n: c.students.length, mean, jurnal: journal.filter((j) => j.classId === c.id).length };
  });
  const logout = () => { store.clearSession(); sessionStorage.clear(); navigate('#/login'); };

  const journalCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', null,
      h('h2', { class: 'card-title' }, 'Jurnal terbaru'),
      h('p', { class: 'card-sub' }, 'Diisi guru mata pelajaran KIK'))),
    journal.length
      ? h('div', { class: 'stack', style: 'gap:10px' }, journal.slice(0, 6).map((j) => h('div', null,
        h('div', { class: 'row', style: 'gap:8px' },
          h('span', { class: 'chip' }, fmtDate(j.date)),
          h('span', { class: 'small muted' }, store.classById(j.classId)?.name)),
        h('div', { style: 'font-weight:600;margin-top:4px' }, j.topic),
        h('div', { class: 'small muted' }, j.activity))))
      : h('div', { class: 'empty' }, 'Belum ada jurnal.'));

  const classRow = (c) => h('tr', null,
    h('td', null, c.name), h('td', { class: 'num' }, c.n),
    h('td', { class: 'num' }, nfmt(c.mean)), h('td', { class: 'num' }, c.jurnal));

  const classCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', null, h('h2', { class: 'card-title' }, 'Ringkasan per kelas'))),
    h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null,
        h('th', null, 'Kelas'), h('th', { class: 'num' }, 'Murid'),
        h('th', { class: 'num' }, 'Rata-rata'), h('th', { class: 'num' }, 'Jurnal'))),
      h('tbody', null, perClass.map(classRow)))));

  const subRow = (x) => {
    const ex = store.examById(x.examId);
    const kkm = ex?.kkm || 75;
    return h('tr', null,
      h('td', null, x.name),
      h('td', null, store.studentByNis(x.nis)?.className || '—'),
      h('td', null, ex?.title || '—'),
      h('td', { class: 'num' }, nfmt(x.score)),
      h('td', null, h('span', { class: 'chip ' + (x.score >= kkm ? 'ok' : 'bad') }, x.score >= kkm ? 'Tuntas' : 'Belum')));
  };

  const resultCard = h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('div', null, h('h2', { class: 'card-title' }, 'Hasil ujian')),
      h('span', { class: 'chip' }, 'hanya baca')),
    subs.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
        h('thead', null, h('tr', null,
          h('th', null, 'Murid'), h('th', null, 'Kelas'), h('th', null, 'Ujian'),
          h('th', { class: 'num' }, 'Nilai'), h('th', null, 'Status'))),
        h('tbody', null, subs.map(subRow))))
      : h('div', { class: 'empty' }, 'Belum ada hasil ujian.'));

  const aside = h('aside', { class: 'side' },
    h('div', { class: 'brand' },
      h('div', { class: 'brand-mark' }, 'N'),
      h('div', null,
        h('div', { class: 'brand-name' }, 'Nesaba Smart Class'),
        h('div', { class: 'brand-sub' }, s.school.name))),
    h('nav', { class: 'nav' },
      h('a', { class: 'nav-item', href: '#/kepsek', 'aria-current': 'page' }, icon('chart'), h('span', null, 'Monitoring guru'))),
    h('div', { class: 'side-foot' },
      h('div', { class: 'who' },
        h('div', { class: 'avatar' }, 'KS'),
        h('div', null,
          h('div', { class: 'who-name' }, s.school.principal),
          h('div', { class: 'who-role' }, 'Kepala Sekolah'))),
      h('button', { class: 'btn small ghost', type: 'button', style: 'color:#cfded5', onclick: logout }, icon('logout'), 'Keluar')));

  const main = h('main', { class: 'main', id: 'main' },
    h('header', { class: 'topbar' },
      h('div', null,
        h('div', { class: 'topbar-title' }, 'Monitoring kepala sekolah'),
        h('div', { class: 'topbar-sub' }, 'Akses hanya-baca terhadap jurnal dan capaian murid')),
      h('div', { class: 'topbar-actions' },
        h('button', { class: 'btn small', type: 'button', onclick: () => printHTML('Laporan Monitoring', printKepsek()) }, icon('print'), 'Cetak laporan'))),
    h('div', { class: 'content' },
      h('div', { class: 'stack' },
        deviceNote('Halaman ini menampilkan salinan data yang tersimpan di perangkat ini; perubahan dari perangkat guru baru terlihat setelah data diimpor.'),
        h('section', { class: 'hero' },
          h('div', { class: 'eyebrow' }, `${s.school.name} · ${s.school.year}`),
          h('h1', { style: 'font-size:1.5rem;margin-top:6px' }, 'Ringkasan pembelajaran'),
          h('p', null, `${journal.length} jurnal tercatat · kehadiran ${tCount ? pct(hCount, tCount) : 0}% · rata-rata nilai ujian ${avg}`)),
        h('div', { class: 'grid four' },
          statCard('Guru dimonitor', '1', s.teacher.name, 'green'),
          statCard('Jurnal mengajar', String(journal.length), 'bukti pelaksanaan', ''),
          statCard('Kehadiran', tCount ? pct(hCount, tCount) + '%' : '—', `${hCount}/${tCount} catatan`, 'green'),
          statCard('Rata-rata ujian', subs.length ? String(avg) : '—', `${subs.length} jawaban`, 'amber')),
        h('div', { class: 'grid split' }, journalCard, classCard),
        resultCard,
        h('div', { class: 'callout' }, 'Akses ini hanya-baca. Kepala sekolah tidak dapat mengubah nilai, absensi, maupun jurnal guru.'))));

  return h('div', { class: 'shell' }, aside, main);
}

function printKepsek() {
  const s = store.get();
  const journal = store.journalList();
  const rows = journal.map((j) => `<tr><td>${fmtDate(j.date)}</td><td>${escapeHTML(store.classById(j.classId)?.name || '')}</td><td>${escapeHTML(j.topic)}</td><td>${escapeHTML(j.activity)}</td></tr>`).join('');
  return `${kopSurat(s.school)}<h1>Laporan Monitoring Pembelajaran</h1>
    <div class="meta"><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span><b>Mata pelajaran</b><span>${escapeHTML(SUBJECT.name)}</span><b>Periode</b><span>${s.school.semester} ${s.school.year}</span></div>
    <table><thead><tr><th>Tanggal</th><th>Kelas</th><th>Topik</th><th>Aktivitas</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sig"><div>Kepala Sekolah<div class="name">${escapeHTML(s.school.principal)}</div></div></div>`;
}
