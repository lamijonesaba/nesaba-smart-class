/* Laporan, generator dokumen, dan pengaturan. */

import * as store from './store.js?v=1.1.0';
import { SUBJECT, ELEMENTS, CP, DIMENSI, allTP, distribution, RUBRIK_LEVELS, ASESMEN, TOPIK_CONTOH } from './curriculum.js?v=1.1.0';
import {
  h, icon, toast, modal, confirmDialog, fmtDate, todayISO, exportCSV, exportJSON,
  printHTML, documentHTML, download, kopSurat, nfmt, parseNum, clamp, escapeHTML, downloadFile, pct,
} from './ui.js?v=1.1.0';

const subj = SUBJECT.name;

/** Satu jalur pemulihan cadangan untuk semua layar. */
async function restoreBackup(rerender) {
  try {
    const file = await downloadFile(null, '.json');
    const parsed = JSON.parse(String(file.text).replace(/^\uFEFF/, ''));
    store.validateBackup(parsed); // tolak berkas rusak sebelum meminta konfirmasi
    const yes = await confirmDialog('Pulihkan data?', 'Seluruh data saat ini akan diganti dengan isi berkas cadangan.', 'Pulihkan', true);
    if (!yes) return;
    store.replaceState(parsed);
    toast('Data dipulihkan dari cadangan.', 'ok');
    rerender();
  } catch (err) {
    toast(err.message || 'Berkas cadangan tidak valid.', 'bad');
  }
}

/* ================================================================ LAPORAN */
export function renderLaporan({ rerender }) {
  const s = store.get();
  const state = { type: 'absensi', classId: s.classes[0].id, from: firstOfMonth(), to: todayISO() };
  const host = h('div');

  function rows() {
    const cls = store.classById(state.classId);
    if (state.type === 'absensi') {
      const data = Object.entries(s.attendance)
        .filter(([k]) => k.split('|')[1] === state.classId && k.split('|')[0] >= state.from && k.split('|')[0] <= state.to)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([k, v]) => {
          const counts = { H: 0, S: 0, I: 0, A: 0 };
          Object.values(v.records || {}).forEach((x) => { counts[x] = (counts[x] || 0) + 1; });
          const total = Object.values(counts).reduce((a, b) => a + b, 0);
          return [k.split('|')[0], cls.name, v.subject || subj, counts.H, counts.S, counts.I, counts.A, total ? Math.round((counts.H / total) * 100) + '%' : '0%'];
        });
      return { header: ['Tanggal', 'Kelas', 'Mapel', 'Hadir', 'Sakit', 'Izin', 'Alpa', '% Hadir'], data };
    }
    if (state.type === 'nilai') {
      const grades = store.gradesFor(state.classId, subj);
      const data = store.students(state.classId).map((st) => {
        const g = grades[st.nis] || {};
        const fin = store.finalScore(g);
        return [st.nis, st.name, g.s1 ?? '', g.s2 ?? '', g.sts ?? '', g.sas ?? '', fin ?? '', store.predikat(fin).label];
      });
      return { header: ['NIS', 'Nama', 'Sumatif 1', 'Sumatif 2', 'STS', 'SAS', 'Akhir', 'Predikat'], data };
    }
    if (state.type === 'jurnal') {
      const list = store.journalList({ classId: state.classId, from: state.from, to: state.to });
      return { header: ['Tanggal', 'Jam', 'Topik', 'Aktivitas', 'Refleksi'], data: list.map((j) => [j.date, j.jam, j.topic, j.activity, j.reflection]) };
    }
    const exams = s.exams.filter((e) => e.classIds.includes(state.classId));
    const subs = s.submissions.filter((x) => exams.some((e) => e.id === x.examId)
      && store.studentByNis(x.nis)?.classId === state.classId
      && (!state.from || String(x.submittedAt).slice(0, 10) >= state.from)
      && (!state.to || String(x.submittedAt).slice(0, 10) <= state.to));
    const data = subs.map((x) => {
      const ex = store.examById(x.examId);
      const kkm = ex?.kkm || 0;
      return [x.name, ex?.title || '', x.score, kkm, x.score >= kkm ? 'Tuntas' : 'Belum tuntas', fmtDate(String(x.submittedAt).slice(0, 10))];
    });
    return { header: ['Nama', 'Ujian', 'Nilai', 'KKM', 'Status', 'Dikumpulkan'], data };
  }

  function paint() {
    const { header, data } = rows();
    const noData = data.length === 0;
    const typeSel = h('select', { onchange: (e) => { state.type = e.target.value; paint(); } },
      [['absensi', 'Rekap absensi'], ['nilai', 'Buku nilai'], ['jurnal', 'Jurnal mengajar'], ['ujian', 'Hasil ujian']]
        .map(([v, l]) => h('option', { value: v, selected: state.type === v }, l)));
    const clsSel = h('select', { onchange: (e) => { state.classId = e.target.value; paint(); } },
      store.classes().map((c) => h('option', { value: c.id, selected: c.id === state.classId }, c.name)));
    const fromIn = h('input', { type: 'date', value: state.from, onchange: (e) => { state.from = e.target.value; paint(); } });
    const toIn = h('input', { type: 'date', value: state.to, onchange: (e) => { state.to = e.target.value; paint(); } });

    const filters = h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:14px' },
      h('div', { class: 'field' }, h('label', null, 'Jenis data'), typeSel),
      h('div', { class: 'field' }, h('label', null, 'Kelas'), clsSel),
      state.type !== 'nilai' ? h('div', { class: 'field' }, h('label', null, 'Dari'), fromIn) : null,
      state.type !== 'nilai' ? h('div', { class: 'field' }, h('label', null, 'Sampai'), toIn) : null,
      h('span', { class: 'chip' }, `${data.length} baris`));

    const table = noData
      ? h('div', { class: 'empty' }, h('strong', null, 'Tidak ada data pada filter ini'), 'Ubah rentang tanggal atau pilih kelas lain.')
      : h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
        h('thead', null, h('tr', null, header.map((x, i) => h('th', { class: i > 1 ? 'num' : null }, x)))),
        h('tbody', null, data.slice(0, 60).map((r) => h('tr', null, r.map((c, i) => h('td', { class: i > 1 ? 'num' : null }, String(c ?? '—')))))),
        data.length > 60
          ? h('tfoot', null, h('tr', null, h('td', { colspan: String(header.length), class: 'small muted' }, `Menampilkan 60 dari ${data.length} baris. Ekspor untuk melihat seluruhnya.`)))
          : null));

    const head = h('div', { class: 'row-between', style: 'margin-bottom:16px' },
      h('div', null,
        h('h1', { style: 'margin:0;font-family:var(--serif)' }, 'Pusat laporan'),
        h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.9rem' }, 'Pilih jenis data, saring, lalu unduh atau cetak.')),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn', type: 'button', disabled: noData,
          onclick: () => exportCSV(`laporan-${state.type}`, data, header),
        }, icon('download'), 'Excel/CSV'),
        h('button', {
          class: 'btn primary', type: 'button', disabled: noData,
          onclick: () => printHTML('Laporan ' + state.type, printLaporan(state, { header, data })),
        }, icon('print'), 'Cetak / PDF')));

    const backupCard = card('Cadangan data', 'Unduh seluruh data sebagai satu berkas JSON',
      h('p', { class: 'small muted' }, `Mencakup ${s.classes.length} kelas, ${store.allStudents().length} murid, absensi, nilai, jurnal, ujian, dan jawaban.`),
      h('div', { class: 'row', style: 'margin-top:10px' },
        h('button', { class: 'btn', type: 'button', onclick: () => exportJSON(`nesaba-backup-${todayISO()}.json`, store.get()) }, icon('download'), 'Unduh cadangan'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => restoreBackup(rerender) }, icon('upload'), 'Pulihkan')));

    const keyCard = card('Keterangan perhitungan', 'Dasar angka pada laporan',
      h('ul', { style: 'margin:0;padding-left:18px;font-size:.88rem' },
        h('li', null, 'Nilai akhir = Σ(komponen × bobot) ÷ Σbobot terisi.'),
        h('li', null, 'Persentase hadir = hadir ÷ total catatan kehadiran.'),
        h('li', null, 'Status tuntas bila nilai ≥ KKM paket ujian.')));

    host.replaceChildren(head, card(null, null, filters, table),
      h('div', { class: 'grid two', style: 'margin-top:16px' }, backupCard, keyCard));
  }

  paint();
  return host;
}

const firstOfMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };

function printLaporan(state, { header, data }) {
  const s = store.get();
  const rows = data.map((r) => `<tr>${r.map((c) => `<td>${escapeHTML(String(c ?? ''))}</td>`).join('')}</tr>`).join('');
  return `${kopSurat(s.school)}
    <h1>Laporan ${state.type === 'absensi' ? 'Rekap Absensi' : state.type === 'nilai' ? 'Buku Nilai' : state.type === 'jurnal' ? 'Jurnal Mengajar' : 'Hasil Ujian'}</h1>
    <div class="meta"><b>Kelas</b><span>${escapeHTML(store.classById(state.classId)?.name || '')}</span><b>Periode</b><span>${fmtDate(state.from)} – ${fmtDate(state.to)}</span><b>Guru</b><span>${escapeHTML(s.teacher.name)}</span></div>
    <table><thead><tr>${header.map((x) => `<th>${escapeHTML(x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <div class="sig"><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
}

/* ============================================================== DOKUMEN */
const DOCS = [
  { id: 'modul', title: 'Modul Ajar', desc: 'Tujuan, langkah pembelajaran, asesmen, dan diferensiasi.', icon: 'book' },
  { id: 'atp', title: 'ATP', desc: 'Alur tujuan pembelajaran per elemen dan alokasi JP.', icon: 'chart' },
  { id: 'prota', title: 'PROTA', desc: 'Program tahunan: distribusi materi dua semester.', icon: 'calendar' },
  { id: 'promes', title: 'PROMES', desc: 'Program semester dengan sebaran pekan efektif.', icon: 'calendar' },
  { id: 'kktp', title: 'KKTP', desc: 'Kriteria ketercapaian dengan interval nilai.', icon: 'check' },
  { id: 'rubrik', title: 'Rubrik Penilaian', desc: 'Empat level capaian dan deskriptor.', icon: 'star' },
  { id: 'lkpd', title: 'LKPD', desc: 'Lembar kerja dengan aktivitas bertahap.', icon: 'edit' },
  { id: 'diagnostik', title: 'Asesmen Diagnostik', desc: 'Tes awal kognitif dan non-kognitif.', icon: 'search' },
  { id: 'kisi', title: 'Kisi-kisi & Kartu Soal', desc: 'Diambil dari bank soal ujian yang tersimpan.', icon: 'laptop' },
  { id: 'refleksi', title: 'Jurnal Refleksi Guru', desc: 'Model Gibbs enam tahap.', icon: 'refresh' },
];

export function renderDokumen({ rerender }) {
  const host = h('div');
  const formHost = h('div');
  let active = null;

  function paintList() {
    formHost.replaceChildren();
    host.replaceChildren(
      h('div', { class: 'row-between', style: 'margin-bottom:16px' },
        h('div', null,
          h('h1', { style: 'margin:0;font-family:var(--serif)' }, 'Generator dokumen'),
          h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.9rem' }, `Perangkat pembelajaran ${SUBJECT.short} siap cetak — dibuat dari data kelas dan kurikulum yang tersimpan.`)),
        h('span', { class: 'chip info' }, 'Tanpa koneksi internet')),
      h('div', { class: 'grid three' }, DOCS.map((d) => h('button', {
        class: 'card', type: 'button', style: 'text-align:left;cursor:pointer',
        onclick: () => openDoc(d),
      },
        h('div', { class: 'row', style: 'gap:10px;align-items:center;margin-bottom:6px' },
          h('span', { style: 'width:34px;height:34px;border-radius:9px;background:var(--green-100);color:var(--green-700);display:grid;place-items:center' }, icon(d.icon)),
          h('b', null, d.title)),
        h('div', { class: 'small muted' }, d.desc)))),
      h('div', { class: 'callout', style: 'margin-top:16px' },
        'Dokumen dibuat dari capaian pembelajaran fase E/F mapel KIK dan data kelas Anda. Periksa kembali sebelum digunakan resmi.'));
  }

  function openDoc(doc) {
    active = doc;
    const cls = store.classes()[0];
    const state = { classId: cls.id, topik: TOPIK_CONTOH[0], jp: 4, semester: 'Ganjil' };
    const classSel = h('select', { onchange: (e) => { state.classId = e.target.value; } },
      store.classes().map((c) => h('option', { value: c.id, selected: c.id === state.classId }, c.name)));
    const topik = h('input', { value: state.topik, onchange: (e) => { state.topik = e.target.value; } });
    const jp = h('input', { type: 'number', min: '2', max: '24', value: state.jp, onchange: (e) => { state.jp = clamp(parseNum(e.target.value, 4), 2, 24); } });
    const semester = h('select', { onchange: (e) => { state.semester = e.target.value; } },
      ['Ganjil', 'Genap'].map((x) => h('option', { value: x, selected: state.semester === x }, x)));
    const examSel = doc.id === 'kisi'
      ? h('select', { onchange: (e) => { state.examId = e.target.value; } },
        store.exams().map((x) => h('option', { value: x.id }, x.title)))
      : null;

    const preview = h('div', { class: 'doc-paper' });
    const render = () => {
      const html = buildDoc(doc.id, {
        classId: state.classId, topik: state.topik, jp: state.jp, semester: state.semester,
        examId: examSel ? examSel.value : null,
      });
      preview.innerHTML = html;
    };

    formHost.replaceChildren(
      h('div', { class: 'row-between', style: 'margin-bottom:12px' },
        h('button', { class: 'btn small ghost', type: 'button', onclick: paintList }, '← Semua dokumen'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', onclick: () => printHTML(doc.title, preview.innerHTML) }, icon('print'), 'Cetak / PDF'),
          h('button', {
            class: 'btn', type: 'button',
            onclick: () => {
              // Berkas .doc berisi HTML lengkap + gaya cetak agar rapi saat dibuka di Word.
              download(`${doc.id}-${SUBJECT.short}.doc`, documentHTML(doc.title, preview.innerHTML), 'application/msword');
              toast('Berkas dokumen diunduh (dapat dibuka di Word).', 'ok');
            },
          }, icon('download'), 'Unduh .doc'))),
      card(doc.title, doc.desc,
        h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:14px' },
          h('div', { class: 'field' }, h('label', null, 'Kelas'), classSel),
          doc.id === 'kisi' ? h('div', { class: 'field' }, h('label', null, 'Paket ujian'), examSel) : null,
          ['modul', 'lkpd', 'rubrik', 'kktp'].includes(doc.id) ? h('div', { class: 'field', style: 'flex:1;min-width:220px' }, h('label', null, 'Topik / tugas'), topik) : null,
          ['modul', 'atp', 'prota', 'promes'].includes(doc.id) ? h('div', { class: 'field' }, h('label', null, 'Alokasi JP'), jp) : null,
          ['prota', 'promes'].includes(doc.id) ? h('div', { class: 'field' }, h('label', null, 'Semester'), semester) : null,
          h('button', { class: 'btn primary', type: 'button', onclick: render }, icon('wand'), 'Buat dokumen')),
        h('div', { style: 'overflow-x:auto' }, preview)));
    host.replaceChildren(formHost);
    render();
  }

  paintList();
  return host;
}

function buildDoc(id, opt) {
  const s = store.get();
  const cls = store.classById(opt.classId) || s.classes[0];
  const phase = cls.phase || 'E';
  const head = kopSurat(s.school);
  const meta = (pairs) => `<div class="meta">${pairs.map(([k, v]) => `<b>${escapeHTML(k)}</b><span>${escapeHTML(v)}</span>`).join('')}</div>`;
  const sig = `<div class="sig"><div>Mengetahui, Kepala Sekolah<div class="name">${escapeHTML(s.school.principal)}</div></div><div>Guru Mata Pelajaran<div class="name">${escapeHTML(s.teacher.name)}</div></div></div>`;
  const tps = allTP(phase);

  if (id === 'modul') {
    const rows = distribution(phase, 16);
    return `${head}<h1>MODUL AJAR</h1>
      ${meta([['Satuan pendidikan', s.school.name], ['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Alokasi waktu', opt.jp + ' JP'], ['Topik', opt.topik], ['Guru', s.teacher.name], ['Semester', s.school.semester + ' ' + s.school.year]])}
      <h2>A. Capaian Pembelajaran</h2><p>${escapeHTML(CP[phase])}</p>
      <h2>B. Tujuan Pembelajaran</h2><ol>${tps.slice(0, 4).map((t) => `<li>${escapeHTML(t.text)}</li>`).join('')}</ol>
      <h2>C. Dimensi Profil Lulusan</h2><p>${DIMENSI.slice(0, 4).map(escapeHTML).join('; ')}.</p>
      <h2>D. Pertanyaan Pemantik</h2><ul>
        <li>Masalah apa di sekitar kita yang belum terselesaikan dan berpotensi menjadi usaha?</li>
        <li>Bagaimana kita mengetahui bahwa sebuah ide layak diwujudkan?</li></ul>
      <h2>E. Kegiatan Pembelajaran</h2>
      <table><thead><tr><th style="width:110px">Tahap</th><th>Kegiatan</th><th style="width:70px">Waktu</th></tr></thead><tbody>
        <tr><td>Pendahuluan</td><td>Doa, presensi, apersepsi dengan berita/isu usaha lokal, penyampaian tujuan dan asesmen.</td><td>15'</td></tr>
        <tr><td>Inti</td><td>Murid memetakan masalah (observasi/wawancara), menyusun gagasan dengan SCAMPER, memilih gagasan dengan kriteria kelayakan, presentasi singkat antarkelompok, guru memberi umpan balik.</td><td>${opt.jp * 45 - 30}'</td></tr>
        <tr><td>Penutup</td><td>Simpulan bersama, refleksi tertulis, penyampaian tugas mandiri dan rencana pertemuan berikutnya.</td><td>15'</td></tr>
      </tbody></table>
      <h2>F. Asesmen</h2>
      <table><thead><tr><th>Jenis</th><th>Bentuk</th></tr></thead><tbody>
        <tr><td>Diagnostik</td><td>${ASESMEN.diagnostik[0]}</td></tr>
        <tr><td>Formatif</td><td>${ASESMEN.formatif[0]}; observasi kerja kelompok</td></tr>
        <tr><td>Sumatif</td><td>${ASESMEN.sumatif[1]}</td></tr></tbody></table>
      <h2>G. Diferensiasi</h2><ul>
        <li>Murid yang cepat: mengembangkan dua alternatif model bisnis.</li>
        <li>Murid yang perlu bantuan: memperoleh contoh kanvas terisi dan pendampingan langkah demi langkah.</li></ul>
      <h2>H. Refleksi Guru</h2><p>Apa yang berjalan baik? Bagian mana yang perlu diulang dengan pendekatan berbeda?</p>
      ${sig}`;
  }

  if (id === 'atp') {
    const rows = distribution(phase, 18);
    return `${head}<h1>ALUR TUJUAN PEMBELAJARAN (ATP)</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Jumlah JP', rows.reduce((n, r) => n + r.alokasi, 0) * SUBJECT.jpPerWeek + ' JP'], ['Guru', s.teacher.name]])}
      <p>${escapeHTML(CP[phase])}</p>
      <table><thead><tr><th style="width:40px">No</th><th>Elemen</th><th>Tujuan Pembelajaran</th><th style="width:80px">Pekan</th><th style="width:70px">JP</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(r.element)}</td><td>${escapeHTML(r.text)}</td><td>${r.pekan}</td><td>${r.alokasi}</td></tr>`).join('')}
      </tbody></table>${sig}`;
  }

  if (id === 'prota') {
    const rows = distribution(phase, 18);
    const half = Math.ceil(rows.length / 2);
    return `${head}<h1>PROGRAM TAHUNAN (PROTA)</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Tahun pelajaran', s.school.year], ['Guru', s.teacher.name]])}
      <table><thead><tr><th style="width:180px">Semester</th><th>Materi / Tujuan Pembelajaran</th><th style="width:70px">JP</th></tr></thead><tbody>
        <tr><td rowspan="${half}">Ganjil</td><td>${rows.slice(0, half).map((r, i) => `${i + 1}. ${escapeHTML(r.text)}`).join('<br>')}</td><td>${rows.slice(0, half).reduce((n, r) => n + r.alokasi, 0)}</td></tr>
        <tr><td rowspan="${rows.length - half}">Genap</td><td>${rows.slice(half).map((r, i) => `${i + 1}. ${escapeHTML(r.text)}`).join('<br>')}</td><td>${rows.slice(half).reduce((n, r) => n + r.alokasi, 0)}</td></tr>
      </tbody></table>
      <p class="note">Alokasi menyesuaikan kalender pendidikan sekolah dan dapat disesuaikan dengan pekan efektif.</p>${sig}`;
  }

  if (id === 'promes') {
    const rows = distribution(phase, 18);
    const head2 = Array.from({ length: 18 }, (_, i) => `<th>${i + 1}</th>`).join('');
    return `${head}<h1>PROGRAM SEMESTER (PROMES)</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Semester', opt.semester + ' ' + s.school.year]])}
      <table><thead><tr><th style="width:220px">Materi</th><th style="width:50px">JP</th>${head2}</tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${escapeHTML(r.text)}</td><td>${r.alokasi}</td>${Array.from({ length: 18 }, (_, w) => `<td>${w + 1 >= Number(String(r.pekan).split('–')[0]) && w + 1 <= Number(String(r.pekan).split('–').pop()) ? '✓' : ''}</td>`).join('')}</tr>`).join('')}
      </tbody></table>
      <p class="note">Tanda ✓ menunjukkan pekan pelaksanaan. Angka 1–18 adalah pekan efektif semester.</p>${sig}`;
  }

  if (id === 'kktp') {
    const rows = distribution(phase, 16).slice(0, 8);
    return `${head}<h1>KRITERIA KETERCAPAIAN TUJUAN PEMBELAJARAN (KKTP)</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Topik', opt.topik]])}
      <table><thead><tr><th style="width:36px">No</th><th>Tujuan Pembelajaran</th><th>Kriteria Ketercapaian</th><th style="width:120px">Interval</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(r.text)}</td>
        <td>Murid mampu menjelaskan konsep, menerapkan pada kasus nyata, dan merefleksikan hasil pekerjaannya.</td>
        <td>0–69 belum tercapai<br>70–79 cukup<br>80–89 baik<br>90–100 sangat baik</td></tr>`).join('')}
      </tbody></table>
      <p class="note">Interval dapat disesuaikan dengan KKM satuan pendidikan.</p>${sig}`;
  }

  if (id === 'rubrik') {
    return `${head}<h1>RUBRIK PENILAIAN</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Tugas', opt.topik], ['Guru', s.teacher.name]])}
      <table><thead><tr><th style="width:130px">Aspek</th>${RUBRIK_LEVELS.map((l) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
        <tr><td>Ide dan validasi</td><td>Ide belum jelas, tanpa bukti kebutuhan.</td><td>Ide jelas, bukti kebutuhan terbatas.</td><td>Ide relevan dengan bukti wawancara.</td><td>Ide kuat, tervalidasi pelanggan, unik.</td></tr>
        <tr><td>Prototipe / produk</td><td>Belum terbentuk.</td><td>Prototipe kasar, fungsi terbatas.</td><td>Berfungsi sesuai kebutuhan dasar.</td><td>Rapi, fungsional, mempertimbangkan estetika.</td></tr>
        <tr><td>Perhitungan usaha</td><td>Belum ada perhitungan.</td><td>HPP dihitung sebagian.</td><td>HPP dan harga jual benar.</td><td>HPP, harga, BEP, dan proyeksi laba benar.</td></tr>
        <tr><td>Presentasi</td><td>Tidak terstruktur.</td><td>Sebagian data disampaikan.</td><td>Jelas dan menjawab pertanyaan.</td><td>Persuasif, didukung data, meyakinkan.</td></tr>
      </tbody></table>
      <p class="note">Nilai akhir rubrik = rata-rata skor aspek dikonversi ke skala 0–100.</p>${sig}`;
  }

  if (id === 'lkpd') {
    return `${head}<h1>LEMBAR KERJA PESERTA DIDIK (LKPD)</h1>
      ${meta([['Nama', '.................................................'], ['Kelas', cls.name], ['Topik', opt.topik], ['Tanggal', fmtDate(todayISO())]])}
      <h2>A. Tujuan</h2><p>Murid mampu menggali masalah nyata, merumuskan ide usaha, dan menilai kelayakannya.</p>
      <h2>B. Alat dan bahan</h2><p>Alat tulis, kertas plano/kanvas, akses internet (opsional).</p>
      <h2>C. Langkah kerja</h2><ol>
        <li>Amati lingkungan sekitar. Tulis tiga masalah yang Anda temukan.<br>1. ...............................................<br>2. ...............................................<br>3. ...............................................</li>
        <li>Pilih satu masalah, tulis siapa yang mengalaminya dan mengapa itu penting.</li>
        <li>Buat tiga alternatif solusi, lalu pilih satu dengan alasan.</li>
        <li>Isi kanvas mini: pelanggan, nilai yang ditawarkan, kanal, biaya utama, sumber pendapatan.</li></ol>
      <h2>D. Tabel kerja</h2>
      <table><thead><tr><th style="width:150px">Bagian</th><th>Jawaban</th></tr></thead><tbody>
        <tr><td>Masalah</td><td>&nbsp;</td></tr><tr><td>Pelanggan</td><td>&nbsp;</td></tr>
        <tr><td>Solusi</td><td>&nbsp;</td></tr><tr><td>Biaya utama</td><td>&nbsp;</td></tr>
        <tr><td>Harga jual</td><td>&nbsp;</td></tr></tbody></table>
      <h2>E. Refleksi</h2><p>Apa hal baru yang Anda pelajari hari ini, dan apa yang ingin Anda perbaiki?</p>
      <p>&nbsp;</p><p>&nbsp;</p>${sig}`;
  }

  if (id === 'diagnostik') {
    return `${head}<h1>ASESMEN DIAGNOSTIK</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas / Fase', cls.name + ' / ' + phase], ['Guru', s.teacher.name]])}
      <h2>A. Kognitif (jawab singkat)</h2><ol>
        ${ASESMEN.diagnostik.map((q) => `<li>${escapeHTML(q)}</li>`).join('')}
        <li>Apa perbedaan biaya tetap dan biaya variabel?</li>
        <li>Bagaimana cara menghitung laba sederhana?</li></ol>
      <h2>B. Non-kognitif (skala 1–4)</h2>
      <table><thead><tr><th>Pernyataan</th><th style="width:60px">1</th><th style="width:60px">2</th><th style="width:60px">3</th><th style="width:60px">4</th></tr></thead><tbody>
        <tr><td>Saya senang mencoba hal baru.</td><td></td><td></td><td></td><td></td></tr>
        <tr><td>Saya berani menyampaikan pendapat di kelompok.</td><td></td><td></td><td></td><td></td></tr>
        <tr><td>Saya memahami cara mengelola uang untuk usaha kecil.</td><td></td><td></td><td></td><td></td></tr>
      </tbody></table>
      <h2>C. Tindak lanjut</h2><p>Murid dengan skor rendah pada butir 1–2 memperoleh pendampingan konsep; murid dengan skor tinggi diberi tantangan proyek tambahan.</p>${sig}`;
  }

  if (id === 'kisi') {
    const exam = store.examById(opt.examId) || s.exams[0];
    if (!exam) return `${head}<h1>KISI-KISI SOAL</h1><p>Belum ada paket ujian. Buat paket ujian pada menu Ujian CBT.</p>`;
    return `${head}<h1>KISI-KISI DAN KARTU SOAL</h1>
      ${meta([['Mata pelajaran', SUBJECT.name], ['Kelas', cls.name], ['Paket ujian', exam.title], ['Jumlah soal', String(exam.questions.length)], ['Guru', s.teacher.name]])}
      <table><thead><tr><th style="width:36px">No</th><th style="width:60px">Tipe</th><th>Butir soal</th><th style="width:60px">Poin</th></tr></thead><tbody>
      ${exam.questions.map((q, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(q.type.toUpperCase())}</td><td>${escapeHTML(q.text)}</td><td>${q.points}</td></tr>`).join('')}
      </tbody></table>${sig}`;
  }

  return `${head}<h1>JURNAL REFLEKSI GURU (MODEL GIBBS)</h1>
    ${meta([['Nama guru', s.teacher.name], ['Mata pelajaran', SUBJECT.name], ['Kelas', cls.name], ['Tanggal', fmtDate(todayISO())]])}
    <h2>1. Deskripsi</h2><p>Apa yang terjadi pada pembelajaran hari ini?</p><p>&nbsp;</p>
    <h2>2. Perasaan</h2><p>Apa yang Anda rasakan saat pembelajaran berlangsung?</p><p>&nbsp;</p>
    <h2>3. Evaluasi</h2><p>Apa yang berjalan baik dan apa yang tidak?</p><p>&nbsp;</p>
    <h2>4. Analisis</h2><p>Mengapa hal tersebut terjadi? Kaitkan dengan teori atau pengalaman sebelumnya.</p><p>&nbsp;</p>
    <h2>5. Kesimpulan</h2><p>Apa yang Anda pelajari tentang mengajar dan tentang murid?</p><p>&nbsp;</p>
    <h2>6. Rencana Tindak Lanjut</h2><p>Apa yang akan Anda lakukan berbeda pada pertemuan berikutnya?</p><p>&nbsp;</p>${sig}`;
}

/* ============================================================== SETTING */
export function renderSetting({ rerender }) {
  const s = store.get();
  const host = h('div');
  const t = s.teacher;
  const sc = s.school;

  const profileCard = card('Profil guru & sekolah', 'Dipakai pada kop dokumen, laporan, dan portal murid',
    h('div', { class: 'grid two', style: 'gap:12px' },
      field('Nama guru', h('input', { id: 'tname', value: t.name })),
      field('NIP', h('input', { id: 'tnip', value: t.nip })),
      field('Email', h('input', { id: 'temail', type: 'email', value: t.email })),
      field('Telepon', h('input', { id: 'tphone', value: t.phone }))),
    h('hr', { class: 'hr' }),
    h('div', { class: 'grid two', style: 'gap:12px' },
      field('Nama sekolah', h('input', { id: 'sname', value: sc.name })),
      field('NPSN', h('input', { id: 'snpsn', value: sc.npsn })),
      field('Alamat', h('input', { id: 'saddr', value: sc.address })),
      field('Kepala sekolah', h('input', { id: 'sprincipal', value: sc.principal })),
      field('Tahun pelajaran', h('input', { id: 'syear', value: sc.year })),
      field('Semester', h('select', { id: 'ssemester' }, ['Ganjil', 'Genap'].map((x) => h('option', { value: x, selected: sc.semester === x }, x))))),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', {
        class: 'btn primary', type: 'button', onclick: () => {
          const val = (id) => document.getElementById(id).value.trim();
          if (!val('tname') || !val('sname')) { toast('Nama guru dan nama sekolah wajib diisi.', 'bad'); return; }
          t.name = val('tname'); t.nip = val('tnip'); t.email = val('temail'); t.phone = val('tphone');
          sc.name = val('sname'); sc.npsn = val('snpsn'); sc.address = val('saddr');
          sc.principal = val('sprincipal'); sc.year = val('syear'); sc.semester = val('ssemester');
          store.logActivity('Ubah profil', t.name); store.save();
          toast('Profil diperbarui.', 'ok'); rerender();
        },
      }, icon('check'), 'Simpan profil')));

  const bobot = s.settings.weights;
  const sum = Number(bobot.s1) + Number(bobot.s2) + Number(bobot.sts) + Number(bobot.sas);
  const weightCard = card('Bobot nilai', 'Total disarankan 100% agar nilai akhir proporsional',
    h('div', { class: 'grid four', style: 'gap:12px' },
      field('Sumatif 1 (%)', h('input', { id: 'w1', type: 'number', min: '0', max: '100', value: bobot.s1 })),
      field('Sumatif 2 (%)', h('input', { id: 'w2', type: 'number', min: '0', max: '100', value: bobot.s2 })),
      field('STS (%)', h('input', { id: 'w3', type: 'number', min: '0', max: '100', value: bobot.sts })),
      field('SAS (%)', h('input', { id: 'w4', type: 'number', min: '0', max: '100', value: bobot.sas }))),
    h('div', { class: 'callout', style: 'margin-top:12px' }, `Total saat ini ${sum}%. ${sum === 100 ? 'Sudah seimbang.' : 'Sesuaikan agar berjumlah 100%.'}`),
    h('button', {
      class: 'btn primary', type: 'button', style: 'margin-top:10px', onclick: () => {
        const v = (id) => clamp(parseNum(document.getElementById(id).value, 0), 0, 100);
        const next = { s1: v('w1'), s2: v('w2'), sts: v('w3'), sas: v('w4') };
        const total = next.s1 + next.s2 + next.sts + next.sas;
        if (total !== 100) { toast('Total bobot harus 100%.', 'bad'); return; }
        store.get().settings.weights = next; store.save(); toast('Bobot diperbarui.', 'ok'); rerender();
      },
    }, 'Simpan bobot'));

  const classSel = h('select', { id: 'cls-pick', onchange: () => syncClassEditor() },
    s.classes.map((c) => h('option', { value: c.id }, `${c.name} · ${c.students.length} murid`)));
  const bulk = h('textarea', {
    id: 'cls-rows', style: 'min-height:150px;font-family:var(--mono);font-size:.85rem',
    placeholder: '901;Nama Murid;L;03012008\n902;Nama Murid 2;P;14072008',
  });
  const modeReplace = h('input', { type: 'radio', name: 'cls-mode', value: 'replace', checked: true });
  const modeAppend = h('input', { type: 'radio', name: 'cls-mode', value: 'append' });
  const newName = h('input', { id: 'cls-new-name', placeholder: 'Contoh: X KIK 2' });
  const newPhase = h('select', { id: 'cls-new-phase' }, ['E', 'F'].map((x) => h('option', { value: x }, 'Fase ' + x)));
  const newRoom = h('input', { id: 'cls-new-room', placeholder: 'Ruang (opsional)' });

  function syncClassEditor() {
    const cls = store.classById(classSel.value);
    bulk.value = cls ? cls.students.map((st) => `${st.nis};${st.name};${st.gender};${st.birth.split('-').reverse().join('')}`).join('\n') : '';
  }
  syncClassEditor();

  const classCard = card('Data kelas & murid', 'Tambahkan kelas dan daftar murid sendiri — tidak perlu menyunting berkas JSON',
    h('div', { class: 'row', style: 'gap:10px;align-items:end;margin-bottom:12px' },
      h('div', { class: 'field', style: 'flex:1;min-width:200px' }, h('label', { for: 'cls-pick' }, 'Kelas'), classSel),
      h('button', {
        class: 'btn small', type: 'button',
        onclick: () => {
          const cls = store.classById(classSel.value);
          if (!cls) return;
          exportCSV(`murid-${cls.name}`, cls.students.map((st) => [st.nis, st.name, st.gender, st.birth.split('-').reverse().join('')]),
            ['NIS', 'Nama', 'L/P', 'Tanggal lahir (DDMMYYYY)']);
        },
      }, icon('download'), 'Unduh daftar'),
      h('button', {
        class: 'btn small danger', type: 'button',
        onclick: async () => {
          const cls = store.classById(classSel.value);
          if (!cls) return;
          const yes = await confirmDialog('Hapus kelas?', `${cls.name} beserta jadwal, absensi, nilai, jurnal, dan keikutsertaan ujiannya akan dihapus.`, 'Hapus kelas', true);
          if (!yes) return;
          try { store.deleteClass(cls.id); toast('Kelas dihapus.', 'ok'); rerender(); }
          catch (err) { toast(err.message, 'bad'); }
        },
      }, icon('trash'), 'Hapus kelas')),
    field('Daftar murid (satu baris per murid: NIS;Nama;L/P;DDMMYYYY)', bulk),
    h('div', { class: 'row', style: 'gap:14px;margin:10px 0' },
      h('label', { class: 'check' }, modeReplace, h('span', null, 'Ganti seluruh daftar kelas ini')),
      h('label', { class: 'check' }, modeAppend, h('span', null, 'Tambahkan ke daftar yang ada'))),
    h('div', { class: 'row' },
      h('button', {
        class: 'btn primary', type: 'button',
        onclick: async () => {
          const rows = bulk.value.split('\n');
          const mode = modeAppend.checked ? 'append' : 'replace';
          const cls = store.classById(classSel.value);
          const problems = store.validateStudentRows(rows);
          if (problems.length) { toast(problems[0], 'bad'); return; }
          if (mode === 'replace' && cls && cls.students.length) {
            const incoming = rows.filter((x) => String(x).trim()).length;
            const yes = await confirmDialog('Ganti seluruh daftar murid?',
              `${cls.students.length} murid lama pada ${cls.name} akan diganti dengan ${incoming} baris baru.`,
              'Ganti daftar', true);
            if (!yes) return;
          }
          try {
            const count = store.setClassStudents(classSel.value, rows, mode);
            toast(`Daftar murid disimpan: ${count} murid.`, 'ok');
            rerender();
          } catch (err) { toast(err.message, 'bad'); }
        },
      }, icon('check'), 'Simpan daftar murid'),
      h('span', { class: 'hint' }, 'Tanggal lahir dipakai murid untuk masuk portal (format DDMMYYYY).')),
    h('hr', { class: 'hr' }),
    h('div', { class: 'row', style: 'gap:10px;align-items:end' },
      h('div', { class: 'field', style: 'flex:1;min-width:180px' }, h('label', { for: 'cls-new-name' }, 'Kelas baru'), newName),
      h('div', { class: 'field' }, h('label', { for: 'cls-new-phase' }, 'Fase'), newPhase),
      h('div', { class: 'field' }, h('label', { for: 'cls-new-room' }, 'Ruang'), newRoom),
      h('button', {
        class: 'btn', type: 'button',
        onclick: () => {
          try {
            store.addClass({ name: newName.value, phase: newPhase.value, level: newPhase.value === 'E' ? 'X' : 'XI', room: newRoom.value });
            toast('Kelas ditambahkan.', 'ok'); rerender();
          } catch (err) { toast(err.message, 'bad'); }
        },
      }, icon('plus'), 'Tambah kelas')));

  const securityCard = card('Akses & sesi', 'Kredensial lokal untuk mode ini',
    field('Kode akses guru', h('input', { id: 'gkey', value: s.auth.guruKey })),
    h('div', { style: 'height:10px' }),
    field('Kata sandi kepala sekolah', h('input', { id: 'kpass', value: s.auth.kepsekPass })),
    h('p', { class: 'hint' }, 'Aplikasi berjalan tanpa server: kode ini hanya membatasi akses di perangkat ini, bukan pengamanan tingkat produksi.'),
    h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', {
        class: 'btn', type: 'button', onclick: () => {
          const gk = document.getElementById('gkey').value.trim();
          const kp = document.getElementById('kpass').value.trim();
          if (gk.length < 6 || kp.length < 6) { toast('Kode dan sandi minimal 6 karakter.', 'bad'); return; }
          s.auth.guruKey = gk; s.auth.kepsekPass = kp;
          store.endDemoMode(); // petunjuk akun contoh tidak lagi ditampilkan
          toast('Kredensial diperbarui. Bantuan akun demo disembunyikan.', 'ok'); rerender();
        },
      }, 'Perbarui kredensial'),
      h('button', {
        class: 'btn ghost', type: 'button', onclick: async () => {
          const yes = await confirmDialog('Kembalikan kredensial awal?', 'Kode guru kembali ke nilai bawaan aplikasi.', 'Kembalikan');
          if (!yes) return;
          store.get().auth.guruKey = 'NESABA-GURU-2026';
          store.get().auth.kepsekPass = 'nesaba2026';
          store.save(); toast('Kredensial dikembalikan.', 'ok'); rerender();
        },
      }, 'Kembalikan bawaan')));

  const dataCard = card('Data aplikasi', `${s.classes.length} kelas · ${store.allStudents().length} murid · ${Object.keys(s.attendance).length} catatan absensi`,
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => exportJSON(`nesaba-backup-${todayISO()}.json`, store.get()) }, icon('download'), 'Unduh cadangan'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => restoreBackup(rerender) }, icon('upload'), 'Pulihkan cadangan'),
      h('button', {
        class: 'btn danger', type: 'button', onclick: async () => {
          const yes = await confirmDialog('Muat ulang data contoh?', 'Seluruh perubahan yang Anda buat akan hilang dan diganti data contoh awal.', 'Muat ulang data contoh', true);
          if (!yes) return;
          store.resetAll(); toast('Data contoh dimuat ulang.', 'ok'); rerender();
        },
      }, icon('refresh'), 'Muat ulang data contoh')),
    h('hr', { class: 'hr' }),
    h('div', { class: 'kv' },
      h('dt', null, 'Versi aplikasi'), h('dd', null, `${store.APP.version} (${store.APP.build})`),
      h('dt', null, 'Skema data'), h('dd', null, String(s.schema)),
      h('dt', null, 'Terakhir diubah'), h('dd', null, s.meta.updatedAt ? new Date(s.meta.updatedAt).toLocaleString('id-ID') : '—'),
      h('dt', null, 'Mode data'), h('dd', null, s.meta.demo ? 'Data contoh (dapat diubah)' : 'Data sekolah'),
      h('dt', null, 'Penyimpanan'), h('dd', null, storageInfo())));

  const viewCard = card('Tampilan', 'Preferensi tersimpan di perangkat ini',
    h('div', { class: 'row' },
      h('button', {
        class: 'btn ' + (s.settings.theme === 'light' ? 'primary' : ''), type: 'button',
        onclick: () => { store.get().settings.theme = 'light'; store.save(); document.documentElement.dataset.theme = 'light'; rerender(); },
      }, '☀ Mode terang'),
      h('button', {
        class: 'btn ' + (s.settings.theme === 'dark' ? 'primary' : ''), type: 'button',
        onclick: () => { store.get().settings.theme = 'dark'; store.save(); document.documentElement.dataset.theme = 'dark'; rerender(); },
      }, '☾ Mode gelap')),
    h('label', { class: 'check', style: 'margin-top:12px' },
      h('input', {
        type: 'checkbox', checked: s.settings.showDemoBanner,
        onchange: (e) => { store.get().settings.showDemoBanner = e.target.checked; store.save(); rerender(); },
      }),
      h('span', null, 'Tampilkan pengingat “data contoh” di dashboard')),
    h('label', { class: 'check', style: 'margin-top:10px' },
      h('input', {
        type: 'checkbox', checked: s.meta?.demo !== false,
        onchange: (e) => {
          const st = store.get();
          st.meta = st.meta || {};
          st.meta.demo = e.target.checked;
          store.save(); rerender();
          toast(e.target.checked ? 'Bantuan akun demo ditampilkan.' : 'Bantuan akun demo disembunyikan.', 'ok');
        },
      }),
      h('span', null, 'Tampilkan bantuan akun demo di halaman masuk (kode guru & sandi kepsek)')));

  const activity = (s.activity || []).slice(0, 8);
  const logCard = card('Aktivitas terakhir', 'Catatan perubahan pada perangkat ini',
    activity.length
      ? h('div', { class: 'stack', style: 'gap:6px' }, activity.map((a) => h('div', { class: 'row-between small' },
        h('span', null, a.action + (a.detail ? ' — ' + a.detail : '')),
        h('span', { class: 'muted' }, new Date(a.at).toLocaleString('id-ID')))))
      : h('div', { class: 'small muted' }, 'Belum ada aktivitas.'));

  host.append(
    h('div', { class: 'row-between', style: 'margin-bottom:16px' },
      h('div', null,
        h('h1', { style: 'margin:0;font-family:var(--serif)' }, 'Pengaturan'),
        h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.9rem' }, 'Ubah profil, bobot nilai, kredensial lokal, dan kelola data.')),
      h('span', { class: 'chip info' }, `Versi ${store.APP.version}`)),
    h('div', { class: 'grid two' }, profileCard, h('div', { class: 'stack' }, weightCard, viewCard)),
    h('div', { class: 'grid two', style: 'margin-top:16px' }, securityCard, dataCard),
    h('div', { style: 'margin-top:16px' }, classCard),
    h('div', { style: 'margin-top:16px' }, logCard));
  return host;
}

function card(title, sub, ...body) {
  return h('section', { class: 'card' },
    title ? h('div', { class: 'card-head' },
      h('div', null,
        h('h2', { class: 'card-title' }, title),
        sub ? h('p', { class: 'card-sub' }, sub) : null)) : null,
    ...body);
}

function field(label, input) {
  return h('div', { class: 'field' }, h('label', null, label), input);
}

function storageInfo() {
  try {
    const used = new Blob([localStorage.getItem(store.APP.storageKey) || '']).size;
    return `${(used / 1024).toFixed(1)} KB dari kuota browser`;
  } catch { return 'tidak diketahui'; }
}
