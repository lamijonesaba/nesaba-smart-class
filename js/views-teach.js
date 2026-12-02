/* Tampilan guru: dashboard, jadwal, absensi, nilai, jurnal. */

import * as store from './store.js?v=1.1.0';
import { SUBJECT } from './curriculum.js?v=1.1.0';
import {
  h, icon, toast, modal, confirmDialog, fmtDate, fmtDateTime, todayISO, DAYS,
  exportCSV, printHTML, kopSurat, nfmt, clamp, uid, parseNum, pct, escapeHTML,
} from './ui.js?v=1.1.0';

const subj = SUBJECT.name;

/* --------------------------------------------------------------- helpers */
function pageHead(title, desc, ...actions) {
  return h('div', { class: 'row-between', style: 'margin-bottom:16px' },
    h('div', null,
      h('h1', { style: 'margin:0;font-family:var(--serif)' }, title),
      desc ? h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.9rem' }, desc) : null),
    actions.length ? h('div', { class: 'row' }, actions) : null);
}

function card(title, sub, ...body) {
  return h('section', { class: 'card' },
    title ? h('div', { class: 'card-head' },
      h('div', null, h('h2', { class: 'card-title' }, title), sub ? h('p', { class: 'card-sub' }, sub) : null)) : null,
    ...body);
}

function emptyState(title, text, action) {
  return h('div', { class: 'empty' }, h('strong', null, title), h('div', null, text), action || null);
}

const classOptions = (selected, includeAll = false) => [
  includeAll ? h('option', { value: '' }, 'Semua kelas') : null,
  ...store.classes().map((c) => h('option', { value: c.id, selected: c.id === selected }, c.name)),
];

/* ------------------------------------------------------------- dashboard */
export function renderDashboard({ navigate }) {
  const s = store.get();
  const st = store.dashboardStats();
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
  const today = DAYS[now.getDay()];

  const hero = h('section', { class: 'hero' },
    h('div', { class: 'eyebrow' }, `${fmtDate(todayISO(), { long: true })} · Semester ${s.school.semester} ${s.school.year}`),
    h('h1', { style: 'margin-top:8px' }, `${greet}, ${s.teacher.name.split(' ')[0]}.`),
    h('p', null, `${st.todays.length ? `${st.todays.length} kelas menanti hari ini.` : 'Tidak ada jadwal mengajar hari ini.'} ${st.activeExams.length ? `${st.activeExams.length} ujian berstatus aktif.` : ''}`),
    h('div', { class: 'row', style: 'margin-top:6px' },
      h('a', { class: 'btn amber', href: '#/absensi' }, icon('check'), 'Isi absensi'),
      h('a', { class: 'btn ghost', style: 'color:#fff;border-color:rgba(255,255,255,.35)', href: '#/ujian' }, icon('laptop'), 'Kelola CBT')));

  const stats = h('div', { class: 'grid four' },
    card(null, null, h('div', { class: 'stat green' },
      h('div', { class: 'stat-label' }, 'Murid diajar'),
      h('div', { class: 'stat-value' }, st.studentCount),
      h('div', { class: 'stat-foot' }, `${st.classCount} rombel · mapel ${SUBJECT.short}`))),
    card(null, null, h('div', { class: 'stat' },
      h('div', { class: 'stat-label' }, 'Kehadiran hari ini'),
      h('div', { class: 'stat-value' }, st.recorded ? pct(st.present, st.recorded) + '%' : '—'),
      h('div', { class: 'stat-foot' }, st.recorded ? `${st.present} dari ${st.recorded} catatan` : 'Belum ada absensi hari ini'))),
    card(null, null, h('div', { class: 'stat amber' },
      h('div', { class: 'stat-label' }, 'Ujian aktif'),
      h('div', { class: 'stat-value' }, st.activeExams.length),
      h('div', { class: 'stat-foot' }, `${st.subs} jawaban terkumpul`))),
    card(null, null, h('div', { class: 'stat' },
      h('div', { class: 'stat-label' }, 'Rata-rata nilai ujian'),
      h('div', { class: 'stat-value' }, st.subs ? nfmt(st.avg) : '—'),
      h('div', { class: 'stat-foot' }, `KKM mapel ${s.exams[0]?.kkm || 75}`))));

  const todayList = st.todays.length
    ? h('div', { class: 'stack', style: 'gap:8px' }, st.todays.map((slot) => {
      const cls = store.classById(slot.classId);
      return h('div', { class: 'row-between', style: 'padding:10px 12px;border:1px solid var(--line);border-radius:10px' },
        h('div', null,
          h('div', { style: 'font:600 .8rem var(--mono);color:var(--green-700)' }, `${slot.start}–${slot.end}`),
          h('div', { style: 'font-weight:600' }, cls?.name || slot.classId),
          h('div', { class: 'muted small' }, `${slot.room || '—'} · ${SUBJECT.short}`)),
        h('a', { class: 'btn small', href: '#/absensi' }, 'Absensi'));
    }))
    : emptyState('Tidak ada jadwal hari ini', `${today} kosong. Anda bisa menyiapkan ujian atau menulis jurnal.`,
      h('a', { class: 'btn small', href: '#/jadwal', style: 'margin-top:10px;display:inline-flex' }, 'Atur jadwal'));

  const bars = h('div', { class: 'row', style: 'gap:8px;align-items:flex-end;height:110px' },
    st.week.map((d) => h('div', { style: 'flex:1;text-align:center' },
      h('div', { style: `height:${d.value === null ? 6 : Math.max(6, d.value)}px;background:${d.value === null ? 'var(--line)' : 'var(--green-700)'};border-radius:6px 6px 0 0;opacity:${d.value === null ? 1 : .85}`, title: d.value === null ? 'tidak ada data' : d.value + '%' }),
      h('div', { class: 'small muted', style: 'margin-top:4px' }, d.label))));

  const journal = store.journalList().slice(0, 3);
  const jList = journal.length ? h('div', { class: 'stack', style: 'gap:10px' }, journal.map((j) => h('div', null,
    h('div', { class: 'row', style: 'gap:8px;align-items:center' },
      h('span', { class: 'chip' }, fmtDate(j.date)),
      h('span', { class: 'small muted' }, store.classById(j.classId)?.name || '')),
    h('div', { style: 'font-weight:600;margin-top:4px' }, j.topic),
    h('div', { class: 'small muted' }, j.activity)))) : emptyState('Belum ada jurnal', 'Mulai catat pelaksanaan pembelajaran.');

  return h('div', { class: 'stack' },
    hero,
    s.settings.showDemoBanner ? h('div', { class: 'callout green' },
      h('b', null, 'Data contoh aktif. '), `Aplikasi memuat ${st.studentCount} murid, ${s.journal.length} jurnal, dan ${s.submissions.length} jawaban ujian agar semua fitur bisa dicoba. `,
      h('a', { href: '#/setting' }, 'Kelola data di Pengaturan')) : null,
    stats,
    h('div', { class: 'grid split' },
      card('Jadwal hari ini', `${today} · ${SUBJECT.short}`, todayList),
      card('Kehadiran 7 hari', 'Persentase hadir dari catatan yang tersimpan', bars,
        h('a', { class: 'btn small ghost', href: '#/absensi', style: 'margin-top:10px' }, 'Buka absensi', icon('arrow')))),
    h('div', { class: 'grid split' },
      card('Jurnal terakhir', 'Tiga catatan terbaru', jList, h('a', { class: 'btn small ghost', href: '#/jurnal', style: 'margin-top:10px' }, 'Semua jurnal')),
      card('Akses cepat', 'Pekerjaan yang sering dibuka',
        h('div', { class: 'stack', style: 'gap:8px' },
          quick('#/nilai', 'chart', 'Input nilai', 'Sumatif, STS, SAS + deskripsi otomatis'),
          quick('#/dokumen', 'wand', 'Buat perangkat ajar', 'Modul ajar, ATP, PROTA, LKPD'),
          quick('#/laporan', 'download', 'Unduh laporan', 'Excel/CSV, PDF, dan cadangan data')))));
}

function quick(href, ic, title, sub) {
  return h('a', { href, style: 'display:flex;gap:11px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:10px;text-decoration:none;color:inherit' },
    h('span', { style: 'width:34px;height:34px;border-radius:9px;background:var(--green-100);color:var(--green-700);display:grid;place-items:center;flex:none' }, icon(ic)),
    h('span', null, h('span', { style: 'display:block;font-weight:600' }, title), h('span', { class: 'small muted' }, sub)));
}

/* --------------------------------------------------------------- jadwal */
export function renderJadwal({ rerender }) {
  const slots = store.get().schedule;
  const days = [1, 2, 3, 4, 5, 6];

  function openEditor(existing = null) {
    const draft = existing ? { ...existing } : { day: 1, start: '07:30', end: '09:30', classId: store.classes()[0].id, room: '' };
    const day = h('select', null, DAYS.map((d, i) => h('option', { value: i, selected: Number(draft.day) === i, disabled: i === 0 }, d)));
    const start = h('input', { type: 'time', value: draft.start });
    const end = h('input', { type: 'time', value: draft.end });
    const cls = h('select', null, classOptions(draft.classId));
    const room = h('input', { value: draft.room || '', placeholder: 'Contoh: Lab KIK' });
    const warn = h('div', { class: 'callout', style: 'display:none' });

    const body = h('div', { class: 'stack', style: 'gap:12px' },
      h('div', { class: 'grid two', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', null, 'Hari'), day),
        h('div', { class: 'field' }, h('label', null, 'Kelas'), cls)),
      h('div', { class: 'grid two', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', null, 'Mulai'), start),
        h('div', { class: 'field' }, h('label', null, 'Selesai'), end)),
      h('div', { class: 'field' }, h('label', null, 'Ruang'), room),
      warn,
      h('p', { class: 'hint' }, `Mata pelajaran: ${SUBJECT.name} · ${SUBJECT.jpPerWeek} JP per minggu.`));

    const save = () => {
      const d = Number(day.value);
      const st = start.value, en = end.value;
      if (!st || !en || st >= en) { toast('Jam mulai harus lebih awal daripada jam selesai.', 'bad'); return false; }
      const clash = slots.find((x) => x.id !== draft.id && Number(x.day) === d && x.classId === cls.value
        && !(en <= x.start || st >= x.end));
      if (clash) { warn.style.display = 'block'; warn.textContent = `Bentrok dengan jadwal ${clash.start}–${clash.end} (${store.classById(clash.classId)?.name}).`; return false; }
      const next = { id: draft.id || uid('sch'), subject: SUBJECT.name, day: d, start: st, end: en, classId: cls.value, room: room.value };
      const s = store.get();
      const idx = s.schedule.findIndex((x) => x.id === next.id);
      if (idx >= 0) s.schedule[idx] = next; else s.schedule.push(next);
      store.save();
      toast(existing ? 'Jadwal diperbarui.' : 'Jadwal ditambahkan.', 'ok');
      rerender();
      return true;
    };

    modal({
      title: existing ? 'Ubah jadwal' : 'Tambah jadwal rutin',
      body,
      actions: [
        existing ? {
          label: 'Hapus', kind: 'danger', onClick: async () => {
            const yes = await confirmDialog('Hapus jadwal?', 'Jadwal ini akan dihapus dari jadwal mingguan.', 'Hapus', true);
            if (!yes) return false;
            const s = store.get();
            s.schedule = s.schedule.filter((x) => x.id !== existing.id);
            store.save(); toast('Jadwal dihapus.', 'ok'); rerender(); return true;
          },
        } : null,
        { label: 'Batal', kind: 'ghost' },
        { label: 'Simpan', kind: 'primary', onClick: () => save() },
      ].filter(Boolean),
    });
  }

  const week = h('div', { class: 'week' }, days.map((d) => {
    const list = slots.filter((x) => Number(x.day) === d).sort((a, b) => a.start.localeCompare(b.start));
    const jp = list.reduce((n, x) => n + Math.max(1, Math.round((toMin(x.end) - toMin(x.start)) / 45)), 0);
    return h('div', { class: 'day-col' },
      h('div', { class: 'day-head' }, h('span', null, DAYS[d]), h('span', null, jp + ' JP')),
      list.length ? list.map((slot) => h('button', {
        class: 'slot', type: 'button', onclick: () => openEditor(slot),
      },
        h('div', { class: 'slot-time' }, `${slot.start}–${slot.end}`),
        h('div', { class: 'slot-sub' }, store.classById(slot.classId)?.name || '—'),
        h('div', { class: 'slot-meta' }, slot.room || SUBJECT.short))) : h('div', { class: 'small muted', style: 'padding:6px 2px' }, 'Kosong'));
  }));

  const totalJP = slots.reduce((n, x) => n + Math.max(1, Math.round((toMin(x.end) - toMin(x.start)) / 45)), 0);

  return h('div', null,
    pageHead('Jadwal mengajar', `${slots.length} slot · ±${totalJP} JP per minggu · klik kartu untuk mengubah`,
      h('button', { class: 'btn', type: 'button', onclick: () => printHTML('Jadwal Mingguan', printJadwal()) }, icon('print'), 'Cetak'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => openEditor() }, icon('plus'), 'Tambah jadwal')),
    card(null, null, week),
    h('div', { class: 'callout', style: 'margin-top:14px' },
      'Jadwal ini menjadi acuan pengisian absensi dan jurnal. Sistem memberi peringatan bila ada bentrok jam pada kelas yang sama.'));
}

const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };

function printJadwal() {
  const s = store.get();
  const rows = [1, 2, 3, 4, 5, 6].map((d) => {
    const list = s.schedule.filter((x) => x.day === d).sort((a, b) => a.start.localeCompare(b.start));
    return `<tr><td>${DAYS[d]}</td><td>${list.length ? list.map((x) => `${escapeHTML(x.start)}–${escapeHTML(x.end)} · ${escapeHTML(store.classById(x.classId)?.name || '')} · ${escapeHTML(x.room || '')}`).join('<br>') : '—'}</td></tr>`;
  }).join('');
  return `${kopSurat(s.school)}
    <h1>Jadwal Mengajar Mingguan</h1>
    <div class="meta"><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span><b>Mata pelajaran</b><span>${escapeHTML(SUBJECT.name)}</span><b>Semester</b><span>${escapeHTML(s.school.semester)} ${escapeHTML(s.school.year)}</span></div>
    <table><thead><tr><th style="width:110px">Hari</th><th>Jadwal</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sig"><div>Mengetahui,<br>Kepala Sekolah<div class="name">${escapeHTML(s.school.principal)}</div></div><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}

/* -------------------------------------------------------------- absensi */
export function renderAbsensi({ rerender }) {
  const s = store.get();
  const state = { date: todayISO(), classId: s.classes[0].id, subject: subj };
  const host = h('div');

  function paint() {
    const cls = store.classById(state.classId);
    const existing = store.attendanceGet(state.date, state.classId, state.subject);
    const records = existing ? { ...existing.records } : {};
    const roster = store.students(state.classId);
    if (!existing) roster.forEach((st) => { records[st.nis] = 'H'; });

    const dateInput = h('input', { type: 'date', value: state.date, max: todayISO(), onchange: (e) => { if (e.target.value) { state.date = e.target.value; paint(); } } });
    const clsSel = h('select', { onchange: (e) => { state.classId = e.target.value; paint(); } }, classOptions(state.classId));

    const counts = { H: 0, S: 0, I: 0, A: 0 };
    Object.values(records).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });

    const rows = roster.map((st, i) => {
      const group = h('div', { class: 'att-grid', role: 'radiogroup', 'aria-label': `Kehadiran ${st.name}` },
        [['H', 'Hadir'], ['S', 'Sakit'], ['I', 'Izin'], ['A', 'Alpa']].map(([val, label]) => h('label', { class: 'att-opt', title: label },
          h('input', {
            type: 'radio', name: 'att_' + st.nis, value: val, checked: records[st.nis] === val,
            onchange: () => { records[st.nis] = val; paintCounts(); },
          }),
          h('span', null, val === 'H' ? 'H' : val))));
      return h('tr', null,
        h('td', { class: 'num', style: 'width:44px' }, i + 1),
        h('td', null, h('div', { style: 'font-weight:600' }, st.name), h('div', { class: 'small muted mono' }, st.nis)),
        h('td', null, group));
    });

    const countHost = h('div', { class: 'row', style: 'gap:8px' },
      h('span', { class: 'chip ok' }, `Hadir ${counts.H}`),
      h('span', { class: 'chip warn' }, `Sakit ${counts.S}`),
      h('span', { class: 'chip info' }, `Izin ${counts.I}`),
      h('span', { class: 'chip bad' }, `Alpa ${counts.A}`));

    function paintCounts() {
      const c = { H: 0, S: 0, I: 0, A: 0 };
      Object.values(records).forEach((v) => { c[v] = (c[v] || 0) + 1; });
      countHost.replaceChildren(
        h('span', { class: 'chip ok' }, `Hadir ${c.H}`),
        h('span', { class: 'chip warn' }, `Sakit ${c.S}`),
        h('span', { class: 'chip info' }, `Izin ${c.I}`),
        h('span', { class: 'chip bad' }, `Alpa ${c.A}`));
    }

    const save = () => {
      const missing = roster.filter((st) => !records[st.nis]);
      if (missing.length) { toast('Masih ada murid tanpa status kehadiran.', 'warn'); return; }
      store.attendanceSet(state.date, state.classId, state.subject, records);
      toast(`Absensi ${cls.name} tersimpan (${counts.H} hadir).`, 'ok');
      rerender();
    };

    host.replaceChildren(
      pageHead('Absensi kelas', `${cls.name} · ${fmtDate(state.date, { long: true })}`,
        h('button', { class: 'btn', type: 'button', onclick: () => printHTML('Rekap Absensi', printRekapAbsensi(state.classId, state.subject)) }, icon('print'), 'Cetak rekap'),
        h('button', { class: 'btn', type: 'button', onclick: () => exportCSV(`absensi-${cls.name}-${state.date}`, rekapRows(state.classId, state.subject), ['NIS', 'Nama', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Persentase']) }, icon('download'), 'Excel/CSV')),
      card(null, null,
        h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:14px' },
          h('div', { class: 'field' }, h('label', null, 'Tanggal'), dateInput),
          h('div', { class: 'field' }, h('label', null, 'Kelas'), clsSel),
          h('div', { class: 'field' }, h('label', null, 'Mata pelajaran'), h('input', { value: state.subject, readOnly: true })),
          h('button', {
            class: 'btn small', type: 'button', onclick: () => { roster.forEach((st) => { records[st.nis] = 'H'; }); paint(); },
          }, 'Tandai semua hadir')),
        existing ? h('div', { class: 'callout green', style: 'margin-bottom:12px' }, `Tersimpan ${fmtDateTime(existing.savedAt)}. Mengubah lalu menyimpan akan memperbarui data.`) : null,
        h('div', { class: 'table-wrap' },
          h('table', { class: 'data' },
            h('thead', null, h('tr', null, h('th', { class: 'num' }, '#'), h('th', null, 'Murid'), h('th', null, 'Kehadiran'))),
            h('tbody', null, rows))),
        h('div', { class: 'row-between', style: 'margin-top:14px' },
          countHost,
          h('button', { class: 'btn primary', type: 'button', onclick: save }, icon('check'), 'Simpan absensi'))));

    // rekap di bawah
    const rekap = rekapRows(state.classId, state.subject);
    host.appendChild(card('Rekap kehadiran', `Akumulasi seluruh pertemuan ${cls.name}`,
      h('div', { class: 'table-wrap' },
        h('table', { class: 'data' },
          h('thead', null, h('tr', null,
            h('th', null, 'Murid'), h('th', { class: 'center' }, 'H'), h('th', { class: 'center' }, 'S'),
            h('th', { class: 'center' }, 'I'), h('th', { class: 'center' }, 'A'), h('th', { class: 'num' }, 'Hadir'))),
          h('tbody', null, rekap.map((r) => h('tr', null,
            h('td', null, r[1]),
            h('td', { class: 'center' }, r[2]), h('td', { class: 'center' }, r[3]),
            h('td', { class: 'center' }, r[4]), h('td', { class: 'center' }, r[5]),
            h('td', { class: 'num' }, r[6] + '%'))))))));
  }

  paint();
  return host;
}

function rekapRows(classId, subject) {
  const sum = store.attendanceSummary(classId, subject);
  return store.students(classId).map((st) => {
    const r = sum[st.nis] || { H: 0, S: 0, I: 0, A: 0, total: 0 };
    return [st.nis, st.name, r.H, r.S, r.I, r.A, r.total ? Math.round((r.H / r.total) * 100) : 0];
  });
}

function printRekapAbsensi(classId, subject) {
  const s = store.get();
  const rows = rekapRows(classId, subject)
    .map((r) => `<tr><td>${escapeHTML(r[0])}</td><td>${escapeHTML(r[1])}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}%</td></tr>`).join('');
  return `${kopSurat(s.school)}
    <h1>Rekap Kehadiran Murid</h1>
    <div class="meta"><b>Kelas</b><span>${escapeHTML(store.classById(classId)?.name || '')}</span><b>Mata pelajaran</b><span>${escapeHTML(subject)}</span><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span></div>
    <table><thead><tr><th>NIS</th><th>Nama</th><th>H</th><th>S</th><th>I</th><th>A</th><th>Hadir</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">Keterangan: H = hadir, S = sakit, I = izin, A = alpa.</p>
    <div class="sig"><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}

/* ---------------------------------------------------------------- nilai */
export function renderNilai({ rerender }) {
  const s = store.get();
  const w = s.settings.weights;
  const state = { classId: s.classes[0].id, subject: subj };
  const host = h('div');
  let dirty = false;

  function paint() {
    const cls = store.classById(state.classId);
    const grades = store.gradesFor(state.classId, state.subject);
    const roster = store.students(state.classId);
    const avg = roster.map((st) => store.finalScore(grades[st.nis])).filter((v) => v !== null);
    const mean = avg.length ? Math.round((avg.reduce((a, b) => a + b, 0) / avg.length) * 10) / 10 : 0;

    const inputFor = (st, field) => h('input', {
      type: 'number', min: '0', max: '100', step: '1', inputmode: 'numeric',
      value: grades[st.nis]?.[field] ?? '',
      onchange: (e) => {
        const raw = String(e.target.value).trim();
        if (raw === '') {
          // Mengosongkan kolom berarti "belum dinilai", bukan nol.
          store.setGrade(state.classId, state.subject, st.nis, field, '');
          e.target.value = '';
        } else {
          const val = clamp(parseNum(raw, 0), 0, 100);
          e.target.value = val;
          store.setGrade(state.classId, state.subject, st.nis, field, val);
        }
        dirty = true;
        store.save();
        refreshRow(st.nis);
      },
    });

    const rowFor = (st) => {
      const g = grades[st.nis] || {};
      const fin = store.finalScore(g);
      const p = store.predikat(fin);
      return h('tr', { 'data-nis': st.nis },
        h('td', null, h('div', { style: 'font-weight:600' }, st.name), h('div', { class: 'small mono muted' }, st.nis)),
        h('td', { class: 'center' }, inputFor(st, 's1')),
        h('td', { class: 'center' }, inputFor(st, 's2')),
        h('td', { class: 'center' }, inputFor(st, 'sts')),
        h('td', { class: 'center' }, inputFor(st, 'sas')),
        h('td', { class: 'center', 'data-final': st.nis }, fin === null ? '—' : nfmt(fin)),
        h('td', { class: 'center', 'data-pred': st.nis }, h('span', { class: 'chip ' + p.tone }, p.label.split(' · ')[0])),
        h('td', null, h('div', { class: 'small muted', style: 'max-width:240px' }, store.deskripsi(g, fin))));
    };

    function refreshRow(nis) {
      const g = grades[nis] || {};
      const fin = store.finalScore(g);
      const row = host.querySelector(`tr[data-nis="${nis}"]`);
      if (!row) return;
      row.querySelector('[data-final]').textContent = fin === null ? '—' : nfmt(fin);
      row.querySelector('[data-pred]').firstChild.className = 'chip ' + store.predikat(fin).tone;
      row.querySelector('[data-pred]').firstChild.textContent = store.predikat(fin).label.split(' · ')[0];
      const last = row.lastElementChild.firstChild;
      last.textContent = store.deskripsi(g, fin);
    }

    const fillSTS = async () => {
      const exams = s.exams.filter((e) => e.classIds.includes(state.classId));
      const allSubs = s.submissions.filter((x) => exams.some((e) => e.id === x.examId) && x.classId === state.classId);
      // Lewati jawaban yang esainya belum dinilai: rata-ratanya belum final.
      const usable = allSubs.filter((x) => {
        const ex = s.exams.find((e) => e.id === x.examId);
        const hasEssay = (ex?.questions || []).some((q) => q.type === 'essay');
        return !hasEssay || x.status === 'graded';
      });
      const skipped = allSubs.length - usable.length;
      if (!usable.length) {
        toast(skipped ? 'Semua jawaban masih menunggu penilaian esai.' : 'Belum ada jawaban ujian pada kelas ini.', 'warn');
        return;
      }
      const affected = roster.filter((st) => usable.some((x) => x.nis === st.nis)).length;
      const yes = await confirmDialog(
        'Isi nilai STS dari rata-rata ujian?',
        `${affected} nilai STS akan ditimpa dengan rata-rata nilai ujian.` +
        (skipped ? ` ${skipped} jawaban dilewati karena esainya belum dinilai.` : '') +
        ' Nilai STS yang sudah diketik akan hilang.',
        'Timpa nilai', true,
      );
      if (!yes) return;
      let n = 0;
      for (const st of roster) {
        const own = usable.filter((x) => x.nis === st.nis);
        if (!own.length) continue;
        const val = Math.round(own.reduce((a, b) => a + b.score, 0) / own.length);
        store.setGrade(state.classId, state.subject, st.nis, 'sts', val);
        n++;
      }
      store.save();
      toast(`Nilai STS diisi untuk ${n} murid${skipped ? `, ${skipped} jawaban dilewati` : ''}.`, 'ok');
      paint();
    };

    host.replaceChildren(
      pageHead('Buku nilai', `${cls.name} · ${SUBJECT.name} · Kurikulum Merdeka`,
        h('button', { class: 'btn', type: 'button', onclick: fillSTS }, icon('refresh'), 'Isi STS dari ujian'),
        h('button', { class: 'btn', type: 'button', onclick: () => printHTML('Buku Nilai', printNilai(state.classId, state.subject)) }, icon('print'), 'Cetak'),
        h('button', { class: 'btn', type: 'button', onclick: exportNilai }, icon('download'), 'Excel/CSV')),
      card(null, null,
        h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:12px' },
          h('div', { class: 'field' }, h('label', null, 'Kelas'), h('select', { onchange: (e) => { state.classId = e.target.value; paint(); } }, classOptions(state.classId))),
          h('div', { class: 'field' }, h('label', null, 'Mata pelajaran'), h('input', { value: state.subject, readOnly: true })),
          h('span', { class: 'chip' }, `Rata-rata ${nfmt(mean)}`),
          h('span', { class: 'chip info' }, `Bobot ${w.s1}/${w.s2}/${w.sts}/${w.sas}`)),
        h('div', { class: 'table-wrap' },
          h('table', { class: 'data' },
            h('thead', null, h('tr', null,
              h('th', null, 'Murid'),
              h('th', { class: 'center' }, `Sumatif 1 · ${w.s1}%`),
              h('th', { class: 'center' }, `Sumatif 2 · ${w.s2}%`),
              h('th', { class: 'center' }, `STS · ${w.sts}%`),
              h('th', { class: 'center' }, `SAS · ${w.sas}%`),
              h('th', { class: 'center' }, 'Nilai akhir'),
              h('th', { class: 'center' }, 'Predikat'),
              h('th', null, 'Deskripsi capaian'))),
            h('tbody', null, roster.map(rowFor)))),
        h('div', { class: 'row-between', style: 'margin-top:12px' },
          h('span', { class: 'hint' }, 'Nilai tersimpan otomatis setiap kali kolom diubah.'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { store.save(); dirty = false; toast('Nilai tersimpan.', 'ok'); } }, icon('check'), 'Simpan'))));
  }

  function exportNilai() {
    const grades = store.gradesFor(state.classId, state.subject);
    const rows = store.students(state.classId).map((st) => {
      const g = grades[st.nis] || {};
      const fin = store.finalScore(g);
      return [st.nis, st.name, g.s1 ?? '', g.s2 ?? '', g.sts ?? '', g.sas ?? '', fin ?? '', store.predikat(fin).label, store.deskripsi(g, fin)];
    });
    exportCSV(`nilai-${store.classById(state.classId).name}`, rows,
      ['NIS', 'Nama', 'Sumatif 1', 'Sumatif 2', 'STS', 'SAS', 'Nilai Akhir', 'Predikat', 'Deskripsi']);
  }

  paint();
  return host;
}

function printNilai(classId, subject) {
  const s = store.get();
  const grades = store.gradesFor(classId, subject);
  const rows = store.students(classId).map((st) => {
    const g = grades[st.nis] || {};
    const fin = store.finalScore(g);
    return `<tr><td>${escapeHTML(st.nis)}</td><td>${escapeHTML(st.name)}</td><td>${g.s1 ?? ''}</td><td>${g.s2 ?? ''}</td><td>${g.sts ?? ''}</td><td>${g.sas ?? ''}</td><td>${fin ?? ''}</td><td>${escapeHTML(store.predikat(fin).label)}</td></tr>`;
  }).join('');
  return `${kopSurat(s.school)}
    <h1>Daftar Nilai Sumatif</h1>
    <div class="meta"><b>Kelas</b><span>${escapeHTML(store.classById(classId)?.name || '')}</span><b>Mata pelajaran</b><span>${escapeHTML(subject)}</span><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span><b>Semester</b><span>${escapeHTML(s.school.semester)} ${escapeHTML(s.school.year)}</span></div>
    <table><thead><tr><th>NIS</th><th>Nama</th><th>S1</th><th>S2</th><th>STS</th><th>SAS</th><th>Akhir</th><th>Predikat</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">Bobot: Sumatif 1 ${s.settings.weights.s1}% · Sumatif 2 ${s.settings.weights.s2}% · STS ${s.settings.weights.sts}% · SAS ${s.settings.weights.sas}%.</p>
    <div class="sig"><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}

/* --------------------------------------------------------------- jurnal */
export function renderJurnal({ rerender }) {
  const s = store.get();
  const state = { classId: '', from: '', to: '' };
  const host = h('div');

  function openForm(existing = null) {
    const d = existing || { date: todayISO(), jam: '07:30–09:30', classId: s.classes[0].id, topic: '', activity: '', reflection: '' };
    const date = h('input', { type: 'date', value: d.date });
    const jam = h('input', { value: d.jam, placeholder: '07:30–09:30' });
    const cls = h('select', null, classOptions(d.classId));
    const topic = h('input', { value: d.topic, placeholder: 'Contoh: Pemetaan masalah di sekitar sekolah' });
    const activity = h('textarea', { placeholder: 'Apa yang dilakukan murid dan guru?' }, d.activity);
    const reflect = h('textarea', { placeholder: 'Apa yang berhasil, apa yang perlu diperbaiki?' }, d.reflection);

    modal({
      title: existing ? 'Ubah jurnal' : 'Tulis jurnal mengajar',
      wide: true,
      body: h('div', { class: 'stack', style: 'gap:12px' },
        h('div', { class: 'grid three', style: 'gap:10px' },
          h('div', { class: 'field' }, h('label', null, 'Tanggal'), date),
          h('div', { class: 'field' }, h('label', null, 'Jam ke'), jam),
          h('div', { class: 'field' }, h('label', null, 'Kelas'), cls)),
        h('div', { class: 'field' }, h('label', null, 'Materi / topik'), topic),
        h('div', { class: 'field' }, h('label', null, 'Aktivitas pembelajaran'), activity),
        h('div', { class: 'field' }, h('label', null, 'Refleksi'), reflect)),
      actions: [
        { label: 'Batal', kind: 'ghost' },
        {
          label: 'Simpan', kind: 'primary', onClick: () => {
            if (!topic.value.trim()) { toast('Topik jurnal belum diisi.', 'bad'); return false; }
            store.journalSave({
              id: existing?.id || uid('jr'), date: date.value, jam: jam.value, classId: cls.value,
              subject: subj, topic: topic.value.trim(), activity: activity.value.trim(),
              reflection: reflect.value.trim(), createdAt: existing?.createdAt || new Date().toISOString(),
            });
            toast('Jurnal tersimpan.', 'ok'); rerender(); return true;
          },
        },
      ],
    });
  }

  function paint() {
    const list = store.journalList(state);
    host.replaceChildren(
      pageHead('Jurnal mengajar', `${list.length} catatan · menjadi bukti pelaksanaan pembelajaran`,
        h('button', { class: 'btn', type: 'button', onclick: () => printHTML('Jurnal Mengajar', printJurnal(list)) }, icon('print'), 'Cetak'),
        h('button', { class: 'btn', type: 'button', onclick: () => exportCSV('jurnal-mengajar', list.map((j) => [j.date, j.jam, store.classById(j.classId)?.name || '', j.topic, j.activity, j.reflection]), ['Tanggal', 'Jam', 'Kelas', 'Topik', 'Aktivitas', 'Refleksi']) }, icon('download'), 'Excel/CSV'),
        h('button', { class: 'btn primary', type: 'button', onclick: () => openForm() }, icon('plus'), 'Tulis jurnal')),
      card(null, null,
        h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:12px' },
          h('div', { class: 'field' }, h('label', null, 'Kelas'), h('select', { onchange: (e) => { state.classId = e.target.value; paint(); } }, classOptions(state.classId, true))),
          h('div', { class: 'field' }, h('label', null, 'Dari'), h('input', { type: 'date', value: state.from, onchange: (e) => { state.from = e.target.value; paint(); } })),
          h('div', { class: 'field' }, h('label', null, 'Sampai'), h('input', { type: 'date', value: state.to, onchange: (e) => { state.to = e.target.value; paint(); } }))),
        list.length ? h('div', { class: 'stack', style: 'gap:10px' }, list.map((j) => h('article', { class: 'card tight', style: 'box-shadow:none' },
          h('div', { class: 'row-between' },
            h('div', { class: 'row', style: 'gap:8px;align-items:center' },
              h('span', { class: 'chip' }, fmtDate(j.date)),
              h('span', { class: 'chip info' }, store.classById(j.classId)?.name || '—'),
              h('span', { class: 'small muted' }, j.jam)),
            h('div', { class: 'row', style: 'gap:4px' },
              h('button', { class: 'btn icon small ghost', type: 'button', title: 'Ubah', onclick: () => openForm(j) }, icon('edit')),
              h('button', {
                class: 'btn icon small ghost', type: 'button', title: 'Hapus',
                onclick: async () => {
                  const yes = await confirmDialog('Hapus jurnal?', 'Catatan ini akan dihapus permanen.', 'Hapus', true);
                  if (!yes) return;
                  store.journalDelete(j.id); toast('Jurnal dihapus.', 'ok'); rerender();
                },
              }, icon('trash')))),
          h('h3', { style: 'margin:8px 0 4px' }, j.topic),
          j.activity ? h('p', { style: 'margin:0 0 4px;font-size:.9rem' }, j.activity) : null,
          j.reflection ? h('p', { class: 'muted', style: 'margin:0;font-size:.88rem' }, h('b', null, 'Refleksi: '), j.reflection) : null)))
          : emptyState('Belum ada jurnal pada filter ini', 'Tulis jurnal setelah pembelajaran selesai agar tercatat sebagai bukti pelaksanaan.')));
  }

  paint();
  return host;
}

function printJurnal(list) {
  const s = store.get();
  const rows = list.map((j) => `<tr><td>${fmtDate(j.date)}</td><td>${escapeHTML(j.jam)}</td><td>${escapeHTML(store.classById(j.classId)?.name || '')}</td><td>${escapeHTML(j.topic)}</td><td>${escapeHTML(j.activity)}</td><td>${escapeHTML(j.reflection)}</td></tr>`).join('');
  return `${kopSurat(s.school)}
    <h1>Jurnal Mengajar Guru</h1>
    <div class="meta"><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span><b>Mata pelajaran</b><span>${escapeHTML(SUBJECT.name)}</span><b>Jumlah catatan</b><span>${list.length}</span></div>
    <table><thead><tr><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Topik</th><th>Aktivitas</th><th>Refleksi</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sig"><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}
