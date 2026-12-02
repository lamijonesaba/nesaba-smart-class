/* Lapisan data: status aplikasi, penyimpanan lokal, sesi, penilaian.
   Tidak ada server: seluruh data tinggal di browser (localStorage) dan dapat
   diekspor/diimpor sebagai berkas JSON. */

import { SUBJECT } from './curriculum.js?v=1.1.0';

export const APP = {
  name: 'Nesaba Smart Class',
  version: '1.1.0',
  build: '2026.12',
  storageKey: 'nesaba.state.v1',
  sessionKey: 'nesaba.session.v1',
};

const GURU_KEY = 'NESABA-GURU-2026';
const KEPSEK_PASS = 'nesaba2026';

/* ------------------------------------------------------------------ util */
const rnd = (() => { let s = 20261202; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; })();
const pick = (a, r = rnd) => a[Math.floor(r() * a.length)];
const localISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const int = (lo, hi, r = rnd) => lo + Math.floor(r() * (hi - lo + 1));

/* ------------------------------------------------------------------ seed */
const FIRST = ['Aisyah', 'Bagas', 'Citra', 'Dimas', 'Eka', 'Fajar', 'Gita', 'Hendra', 'Indah', 'Joko', 'Kartika', 'Lukman', 'Maya', 'Naufal', 'Oktavia', 'Putra', 'Qori', 'Rizky', 'Sari', 'Teguh', 'Umi', 'Vina', 'Wahyu', 'Yusuf', 'Zahra', 'Arif', 'Bella', 'Cahyo', 'Dewi', 'Erlangga', 'Fitri', 'Galih', 'Hana', 'Iqbal', 'Jihan', 'Krisna'];
const LAST = ['Pratama', 'Wulandari', 'Nugroho', 'Saputri', 'Ramadhan', 'Anggraeni', 'Firmansyah', 'Lestari', 'Hidayat', 'Kusuma', 'Maulida', 'Saputra', 'Wijaya', 'Rahmawati', 'Santoso', 'Permata', 'Ardiansyah', 'Safitri'];

function makeStudents(classCode, count, offset) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const name = `${FIRST[(i * 7 + offset) % FIRST.length]} ${LAST[(i * 5 + offset * 3) % LAST.length]}`;
    const d = 3 + ((i * 3 + offset) % 26);
    const m = 1 + ((i + offset) % 12);
    out.push({
      nis: `${classCode}${String(i + 1).padStart(2, '0')}`,
      name,
      gender: i % 2 ? 'P' : 'L',
      birth: `2008-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    });
  }
  return out;
}

const CLASSES = [
  { id: 'x-kik-1', name: 'X KIK 1', phase: 'E', level: 'X', homeroom: 'Lamijo Setyo Pramono', room: 'R-KIK 1' },
  { id: 'xi-kik-1', name: 'XI KIK 1', phase: 'F', level: 'XI', homeroom: 'Lamijo Setyo Pramono', room: 'R-KIK 2' },
  { id: 'xii-kik-1', name: 'XII KIK 1', phase: 'F', level: 'XII', homeroom: 'Lamijo Setyo Pramono', room: 'R-KIK 3' },
];

function seedState() {
  const base = new Date();
  const classes = CLASSES.map((c, i) => ({ ...c, students: makeStudents(9 - i, 24, i * 5) }));

  const schedule = [];
  const plan = [
    { day: 1, start: '07:30', end: '09:30', classId: 'x-kik-1', room: 'R-KIK 1' },
    { day: 2, start: '09:45', end: '11:45', classId: 'xi-kik-1', room: 'R-KIK 2' },
    { day: 4, start: '07:30', end: '09:30', classId: 'xii-kik-1', room: 'R-KIK 3' },
    { day: 3, start: '12:30', end: '14:15', classId: 'x-kik-1', room: 'Lab KIK' },
    { day: 5, start: '07:30', end: '09:30', classId: 'xi-kik-1', room: 'Lab KIK' },
    { day: 5, start: '09:45', end: '11:45', classId: 'xii-kik-1', room: 'R-KIK 3' },
  ];
  plan.forEach((p, i) => schedule.push({ id: 'sch_' + (i + 1), subject: SUBJECT.name, ...p }));

  // Absensi 11 hari sekolah terakhir (termasuk hari ini bila hari kerja)
  const attendance = {};
  let added = 0;
  for (let back = 0; back < 30 && added < 11; back++) {
    const d = new Date(base.getTime() - back * 86400000);
    const day = d.getDay();
    if (day === 0 || day === 6) continue;
    const iso = localISO(d);
    for (const c of classes) {
      const rec = {};
      c.students.forEach((s) => {
        const roll = rnd();
        rec[s.nis] = roll > 0.955 ? 'A' : roll > 0.93 ? 'I' : roll > 0.90 ? 'S' : 'H';
      });
      attendance[`${iso}|${c.id}|${SUBJECT.name}`] = { records: rec, savedAt: iso + 'T07:40:00', subject: SUBJECT.name };
    }
    added++;
  }

  // Nilai
  const grades = {};
  for (const c of classes) {
    const key = `${c.id}|${SUBJECT.name}`;
    grades[key] = {};
    for (const s of c.students) {
      const baseScore = 76 + Math.floor(rnd() * 18);
      const g = (v) => Math.max(60, Math.min(98, v));
      grades[key][s.nis] = {
        s1: g(baseScore + int(-4, 4)),
        s2: g(baseScore + int(-4, 5)),
        sts: g(baseScore + int(-6, 4)),
        sas: g(baseScore + int(-5, 6)),
        note: '',
      };
    }
  }

  // Jurnal
  const topics = [
    ['Pemetaan masalah di lingkungan sekolah', 'Observasi keliling kantin dan wawancara 5 murid', 'Banyak murid mengeluh antrean panjang saat istirahat.'],
    ['Teknik ideasi SCAMPER', 'Kerja kelompok menghasilkan 12 gagasan produk', 'Kelompok 3 perlu bantuan memilih kriteria kelayakan.'],
    ['Validasi ide dengan uji coba kecil', 'Pre-order 20 porsi produk olahan singkong', 'Respons positif; perlu memperbaiki kemasan.'],
    ['Menyusun kanvas model bisnis', 'Isi 9 blok kanvas untuk usaha kelompok', 'Sebagian murid masih bingung membedakan biaya tetap dan variabel.'],
    ['Menghitung HPP dan harga jual', 'Latihan perhitungan HPP 3 produk', 'Perlu contoh tambahan untuk produk jasa.'],
    ['Membuat prototipe kemasan', 'Praktik desain label dan kemasan', 'Hasil rapi; waktu pengerjaan melebihi rencana.'],
  ];
  const journal = topics.map((t, i) => {
    const d = new Date(base.getTime() - (i * 3 + 2) * 86400000);
    return {
      id: 'jr_' + (i + 1),
      date: localISO(d),
      jam: i % 2 ? '09:45–11:45' : '07:30–09:30',
      classId: classes[i % classes.length].id,
      subject: SUBJECT.name,
      topic: t[0], activity: t[1], reflection: t[2],
      createdAt: d.toISOString(),
    };
  }).reverse();

  // Bank soal & ujian
  const questions = [
    {
      id: 'q1', type: 'pg', points: 10,
      text: 'Dalam proses design thinking, tahap yang bertujuan memahami kebutuhan pengguna secara mendalam adalah …',
      options: ['Empathize', 'Prototype', 'Test', 'Implementasi', 'Evaluasi biaya'],
      answer: 0,
    },
    {
      id: 'q2', type: 'pg', points: 10,
      text: 'Berikut yang termasuk biaya variabel pada usaha makanan adalah …',
      options: ['Sewa tempat bulanan', 'Gaji tetap karyawan', 'Bahan baku per porsi', 'Penyusutan alat dapur', 'Langganan listrik dasar'],
      answer: 2,
    },
    {
      id: 'q3', type: 'pgk', points: 15,
      text: 'Manakah yang termasuk kanal pemasaran digital yang tepat untuk usaha murid? (Jawaban lebih dari satu)',
      options: ['Media sosial', 'Marketplace', 'Katalog WhatsApp', 'Selebaran di jalan', 'Papan iklan besar'],
      answers: [0, 1, 2],
    },
    {
      id: 'q4', type: 'pgk', points: 10,
      text: 'Ciri wirausaha yang berorientasi pada peluang adalah … (Jawaban lebih dari satu)',
      options: ['Melihat masalah sebagai peluang', 'Menunggu perintah atasan', 'Berani mengambil risiko terukur', 'Cepat menyesuaikan diri', 'Menghindari umpan balik pelanggan'],
      answers: [0, 2, 3],
    },
    {
      id: 'q5', type: 'match', points: 15,
      text: 'Jodohkan istilah berikut dengan pengertian yang tepat.',
      lefts: ['Value proposition', 'HPP', 'BEP', 'Target pasar'],
      rights: ['Manfaat utama yang ditawarkan kepada pelanggan', 'Total biaya langsung untuk menghasilkan satu unit produk', 'Jumlah penjualan saat pendapatan sama dengan biaya', 'Kelompok pembeli yang menjadi sasaran utama'],
      keys: [0, 1, 2, 3],
    },
    {
      id: 'q6', type: 'match', points: 10,
      text: 'Jodohkan tahap design thinking dengan aktivitas utamanya.',
      lefts: ['Empathize', 'Ideate', 'Prototype', 'Test'],
      rights: ['Menggali kebutuhan lewat wawancara', 'Menghasilkan banyak alternatif solusi', 'Membuat versi awal produk', 'Menguji produk bersama pengguna'],
      keys: [0, 1, 2, 3],
    },
    {
      id: 'q7', type: 'tf', points: 10,
      text: 'Tentukan pernyataan berikut benar atau salah.',
      items: [
        { statement: 'Harga jual harus selalu lebih tinggi dari HPP agar usaha memperoleh laba.', answer: true },
        { statement: 'Semua ide usaha pasti berhasil jika pemiliknya sangat percaya diri.', answer: false },
        { statement: 'Umpan balik pelanggan dipakai untuk memperbaiki produk.', answer: true },
        { statement: 'Biaya tetap adalah biaya yang berubah mengikuti jumlah produksi.', answer: false },
      ],
    },
    {
      id: 'q8', type: 'tf', points: 10,
      text: 'Tentukan pernyataan berikut benar atau salah.',
      items: [
        { statement: 'Validasi ide dapat dilakukan dengan menawarkan produk ke calon pembeli dalam jumlah kecil.', answer: true },
        { statement: 'Legalitas usaha hanya diperlukan oleh perusahaan besar.', answer: false },
        { statement: 'Mencatat pemasukan dan pengeluaran membantu mengetahui laba usaha.', answer: true },
      ],
    },
    {
      id: 'q9', type: 'essay', points: 10,
      text: 'Jelaskan langkah yang kamu lakukan untuk memvalidasi ide usaha sebelum memproduksi dalam jumlah banyak.',
    },
    {
      id: 'q10', type: 'essay', points: 10,
      text: 'Sebutkan dua risiko usaha yang mungkin muncul pada usaha kelompokmu dan cara menguranginya.',
    },
  ];

  const exams = [
    {
      id: 'ex_sumatif',
      title: 'Sumatif Tengah Semester — KIK',
      subject: SUBJECT.name,
      classIds: classes.map((c) => c.id),
      token: 'KIK2026',
      duration: 45,
      kkm: 75,
      maxAttempts: 1,
      shuffle: true,
      status: 'aktif',
      createdAt: new Date(base.getTime() - 3 * 86400000).toISOString(),
      questions,
    },
    {
      id: 'ex_kuis',
      title: 'Kuis Pemantik — Pola Pikir Wirausaha',
      subject: SUBJECT.name,
      classIds: ['x-kik-1'],
      token: 'KUISKIK',
      duration: 20,
      kkm: 70,
      maxAttempts: 2,
      shuffle: false,
      status: 'draft',
      createdAt: new Date(base.getTime() - 86400000).toISOString(),
      questions: [
        { id: 'qk1', type: 'pg', points: 50, text: 'Kata “wirausaha” paling dekat maknanya dengan …', options: ['Pekerja harian', 'Pencipta peluang usaha', 'Pemilik modal pasif', 'Pegawai negeri'], answer: 1 },
        { id: 'qk2', type: 'essay', points: 50, text: 'Ceritakan satu masalah di sekitarmu yang bisa diubah menjadi peluang usaha.' },
      ],
    },
  ];

  // Jawaban contoh dihitung dengan mesin penilaian yang sama seperti ujian asli,
  // supaya angka pada daftar, rekap, dan analisis butir konsisten.
  const submissions = [
    { target: 90, violations: 0 },
    { target: 76, violations: 2 },
    { target: 95, violations: 0 },
    { target: 68, violations: 0 },
  ].map((spec, i) => {
    const cls = classes[0];
    const st = cls.students[i];
    const answers = buildAnswers(questions, spec.target);
    const graded = {};
    let total = 0, max = 0;
    for (const q of questions) {
      max += Number(q.points) || 0;
      let got;
      if (q.type === 'essay') {
        const ans = answers[q.id];
        const ratio = spec.target >= 80 ? 0.85 : spec.target >= 70 ? 0.7 : 0.5;
        got = ans ? Math.round((Number(q.points) || 0) * ratio) : 0;
        answers[q.id] = { text: ans, score: got };
      } else {
        got = scoreQuestion(q, answers[q.id]);
      }
      graded[q.id] = got;
      total += got;
    }
    const score = max ? Math.round((total / max) * 1000) / 10 : 0;
    return {
      id: 'sub_' + (i + 1),
      examId: 'ex_sumatif',
      nis: st.nis,
      name: st.name,
      classId: cls.id,
      answers,
      score,
      maxScore: 100,
      rawScore: Math.round(total * 10) / 10,
      totalPoints: max,
      graded,
      violations: spec.violations,
      status: 'graded',
      startedAt: new Date(base.getTime() - (5 - i) * 3600000).toISOString(),
      submittedAt: new Date(base.getTime() - (5 - i) * 3600000 + 1800000).toISOString(),
      durationSec: 1500 + i * 120,
    };
  });

  return {
    schema: 1,
    meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), demo: true },
    school: {
      name: 'SMK NESABA',
      npsn: '20312345',
      address: 'Jl. Pendidikan Raya No. 1, Kabupaten Nesaba',
      city: 'Kabupaten Nesaba',
      principal: 'Drs. H. Sutrisno, M.M.',
      principalNip: '19700101 199512 1 001',
      phone: '0812-0000-0000',
      email: 'info@smknesaba.sch.id',
      year: '2025/2026',
      semester: 'Ganjil',
    },
    teacher: {
      name: 'Lamijo Setyo Pramono',
      nip: '19850214 201001 1 004',
      email: 'lamijo@smknesaba.sch.id',
      phone: '0812-3456-7890',
      role: 'Guru Mata Pelajaran',
      subject: SUBJECT.name,
      classes: classes.map((c) => c.id),
    },
    classes,
    schedule,
    attendance,
    grades,
    journal,
    exams,
    submissions,
    settings: {
      weights: { s1: 20, s2: 20, sts: 30, sas: 30 },
      theme: 'light',
      showDemoBanner: true,
    },
    auth: { guruKey: GURU_KEY, kepsekPass: KEPSEK_PASS },
    activity: [],
  };
}

/** Jawaban contoh yang “masuk akal” untuk skor tertentu (untuk data demo). */
function buildAnswers(questions, target) {
  const out = {};
  questions.forEach((q, i) => {
    const correct = (i / questions.length) * 100 < target;
    if (q.type === 'pg') out[q.id] = correct ? q.answer : (q.answer + 1) % q.options.length;
    else if (q.type === 'pgk') out[q.id] = correct ? [...q.answers] : [q.answers[0], (q.answers[0] + 3) % q.options.length];
    else if (q.type === 'match') out[q.id] = Object.fromEntries(q.lefts.map((_, li) => [li, correct ? q.keys[li] : (li + 1) % q.rights.length]));
    else if (q.type === 'tf') out[q.id] = q.items.map((it, j) => (correct ? it.answer : !it.answer) && !(j === 2 && !correct));
    else if (q.type === 'essay') out[q.id] = correct
      ? 'Saya menawarkan produk dalam jumlah kecil ke calon pembeli, mencatat tanggapan mereka, lalu memperbaiki produk sebelum produksi besar.'
      : '';
  });
  return out;
}

/* --------------------------------------------------------------- state */
let state = null;
let lastRaw = null;

const hasStorage = () => { try { return typeof localStorage !== 'undefined' && !!localStorage; } catch { return false; } };

export function load() {
  if (!hasStorage()) { state = seedState(); return state; }
  try {
    const raw = localStorage.getItem(APP.storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schema === 1 && parsed.school) { state = parsed; lastRaw = raw; return state; }
    }
  } catch (err) {
    console.warn('Data lokal tidak terbaca, memuat data contoh.', err);
  }
  state = seedState();
  save();
  return state;
}

/** Ambil ulang data bila tab lain baru menyimpan. Mengembalikan true jika berubah. */
export function reloadIfChanged() {
  try {
    const raw = localStorage.getItem(APP.storageKey);
    if (!raw || raw === lastRaw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schema !== 1 || !parsed.school) return false;
    state = parsed;
    lastRaw = raw;
    return true;
  } catch (err) {
    console.warn('Gagal menyegarkan data dari penyimpanan.', err);
    return false;
  }
}

export function get() {
  if (!state) load();
  return state;
}

export function save() {
  if (!state) return;
  if (!hasStorage()) return; // mis. di lingkungan uji Node
  state.meta.updatedAt = new Date().toISOString();
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(APP.storageKey, raw);
    lastRaw = raw;
  } catch (err) {
    console.error('Gagal menyimpan', err);
    throw new Error('Penyimpanan browser penuh. Unduh cadangan lalu hapus data lama.');
  }
}

export function resetAll() {
  state = seedState();
  save();
  try { localStorage.removeItem(ATTEMPTS_KEY); } catch { /* abaikan */ }
  return state;
}

export function validateBackup(next) {
  if (!next || typeof next !== 'object') throw new Error('Berkas cadangan tidak berisi data yang dikenali.');
  if (next.schema !== 1) throw new Error('Versi berkas cadangan tidak didukung oleh aplikasi ini.');
  if (!next.school || typeof next.school !== 'object' || !Array.isArray(next.classes)) {
    throw new Error('Berkas cadangan tidak memuat data sekolah dan kelas.');
  }
  if (!next.classes.every((c) => c && typeof c === 'object' && Array.isArray(c.students))) {
    throw new Error('Struktur kelas pada berkas cadangan tidak valid.');
  }
  return true;
}

export function replaceState(next) {
  validateBackup(next);
  // Lengkapi bagian yang mungkin tidak ada pada cadangan versi lama,
  // supaya aplikasi tidak rusak setelah pemulihan.
  const fallback = seedState();
  state = {
    ...fallback,
    ...next,
    meta: { ...fallback.meta, ...(next.meta || {}), demo: false },
    settings: { ...fallback.settings, ...(next.settings || {}), weights: { ...fallback.settings.weights, ...((next.settings || {}).weights || {}) } },
    auth: { ...fallback.auth, ...(next.auth || {}) },
    teacher: { ...fallback.teacher, ...(next.teacher || {}) },
    school: { ...fallback.school, ...(next.school || {}) },
    schedule: Array.isArray(next.schedule) ? next.schedule : [],
    journal: Array.isArray(next.journal) ? next.journal : [],
    exams: Array.isArray(next.exams) ? next.exams : [],
    submissions: Array.isArray(next.submissions) ? next.submissions : [],
    attendance: next.attendance && typeof next.attendance === 'object' ? next.attendance : {},
    grades: next.grades && typeof next.grades === 'object' ? next.grades : {},
    activity: Array.isArray(next.activity) ? next.activity : [],
  };
  state.schema = 1;
  save();
  try { localStorage.removeItem(ATTEMPTS_KEY); } catch { /* abaikan */ }
  return state;
}

export function endDemoMode() {
  const s = get();
  if (s.meta) s.meta.demo = false;
  save();
}

export function logActivity(action, detail = '') {
  const s = get();
  s.activity = s.activity || [];
  s.activity.unshift({ at: new Date().toISOString(), action, detail });
  s.activity = s.activity.slice(0, 200);
}

/* --------------------------------------------------------------- sesi */
const SESSION_TTL = 12 * 60 * 60 * 1000; // 12 jam

export function session() {
  try {
    const raw = localStorage.getItem(APP.sessionKey);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.expiresAt || Date.now() > s.expiresAt) { localStorage.removeItem(APP.sessionKey); return null; }
    return s;
  } catch { return null; }
}

export function setSession(s) {
  localStorage.setItem(APP.sessionKey, JSON.stringify({ ...s, expiresAt: Date.now() + SESSION_TTL }));
}

export function clearSession() {
  localStorage.removeItem(APP.sessionKey);
}

export function loginGuru(key, agreed) {
  const s = get();
  if (!agreed) return { ok: false, error: 'Centang persetujuan penggunaan data terlebih dahulu.' };
  const k = String(key || '').trim().toUpperCase();
  if (!k) return { ok: false, error: 'Kode akses guru belum diisi.' };
  if (k !== s.auth.guruKey.toUpperCase()) return { ok: false, error: 'Kode akses tidak dikenali. Periksa kembali atau gunakan mode demo.' };
  setSession({ role: 'guru', name: s.teacher.name, at: Date.now() });
  logActivity('Login guru', s.teacher.name);
  save();
  return { ok: true };
}

export function loginKepsek(npsn, pass) {
  const s = get();
  if (String(npsn).trim() !== String(s.school.npsn)) return { ok: false, error: 'NPSN tidak terdaftar pada sekolah ini.' };
  if (String(pass) !== s.auth.kepsekPass) return { ok: false, error: 'Kata sandi kepala sekolah salah.' };
  setSession({ role: 'kepsek', name: s.school.principal, at: Date.now() });
  logActivity('Login kepala sekolah', s.school.principal);
  save();
  return { ok: true };
}

export function loginSiswa(nis, birth) {
  const s = get();
  const found = s.classes.flatMap((c) => c.students.map((st) => ({ ...st, classId: c.id, className: c.name })))
    .find((st) => st.nis === String(nis).trim());
  if (!found) return { ok: false, error: 'NIS tidak ditemukan. Hubungi guru mata pelajaran.' };
  const [yyyy, mm, dd] = String(found.birth).split('-');
  const expect = `${dd}${mm}${yyyy}`;
  const given = String(birth || '').replace(/[^0-9]/g, '');
  if (given.length !== 8 || given !== expect) return { ok: false, error: 'Tanggal lahir tidak cocok. Format: DDMMYYYY.' };
  setSession({ role: 'siswa', nis: found.nis, name: found.name, classId: found.classId, className: found.className, at: Date.now() });
  logActivity('Login murid', found.name);
  save();
  return { ok: true, student: found };
}

/* --------------------------------------------------------------- query */
export const classes = () => get().classes;
export const classById = (id) => get().classes.find((c) => c.id === id) || null;
export const students = (classId) => (classById(classId)?.students) || [];
export const allStudents = () => get().classes.flatMap((c) => c.students.map((s) => ({ ...s, classId: c.id, className: c.name })));
export const studentByNis = (nis) => allStudents().find((s) => s.nis === String(nis)) || null;
export const teacher = () => get().teacher;
export const school = () => get().school;

export function scheduleFor(day) {
  return get().schedule.filter((s) => Number(s.day) === Number(day))
    .sort((a, b) => a.start.localeCompare(b.start));
}
export function scheduleForClass(classId) {
  return get().schedule.filter((s) => s.classId === classId).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

/* ------------------------------------------------------------ absensi */
export const attKey = (date, classId, subject) => `${date}|${classId}|${subject}`;

export function attendanceGet(date, classId, subject) {
  return get().attendance[attKey(date, classId, subject)] || null;
}
export function attendanceSet(date, classId, subject, records) {
  const s = get();
  const key = attKey(date, classId, subject);
  s.attendance[key] = { records, savedAt: new Date().toISOString(), subject };
  logActivity('Simpan absensi', `${fmtShort(date)} · ${classById(classId)?.name || classId}`);
  save();
}
export function attendanceSummary(classId, subject, from, to) {
  const s = get();
  const out = {};
  for (const st of students(classId)) out[st.nis] = { H: 0, S: 0, I: 0, A: 0, total: 0 };
  for (const [key, val] of Object.entries(s.attendance)) {
    const [date, cid, subj] = key.split('|');
    if (cid !== classId || subj !== subject) continue;
    if (from && date < from) continue;
    if (to && date > to) continue;
    for (const [nis, st] of Object.entries(val.records || {})) {
      if (!out[nis]) continue;
      out[nis][st] = (out[nis][st] || 0) + 1;
      out[nis].total++;
    }
  }
  return out;
}

function fmtShort(iso) {
  const d = new Date(iso + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/* ------------------------------------------------------------- kelas */
export function addClass({ name, level = 'X', phase = 'E', room = '' }) {
  const s = get();
  if (!name || !name.trim()) throw new Error('Nama kelas wajib diisi.');
  if (s.classes.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())) throw new Error('Nama kelas sudah dipakai.');
  const cls = {
    id: 'cls_' + Date.now().toString(36),
    name: name.trim(), level, phase, room, homeroom: s.teacher.name, students: [],
  };
  s.classes.push(cls);
  logActivity('Tambah kelas', cls.name);
  save();
  return cls;
}

export function deleteClass(classId) {
  const s = get();
  if (s.classes.length <= 1) throw new Error('Minimal satu kelas harus tetap ada.');
  const cls = s.classes.find((c) => c.id === classId);
  if (!cls) throw new Error('Kelas tidak ditemukan.');
  s.classes = s.classes.filter((c) => c.id !== classId);
  s.schedule = s.schedule.filter((x) => x.classId !== classId);
  for (const key of Object.keys(s.attendance)) if (key.split('|')[1] === classId) delete s.attendance[key];
  for (const key of Object.keys(s.grades)) if (key.startsWith(classId + '|')) delete s.grades[key];
  s.journal = s.journal.filter((j) => j.classId !== classId);
  for (const ex of s.exams) ex.classIds = ex.classIds.filter((id) => id !== classId);
  logActivity('Hapus kelas', cls.name);
  save();
  return true;
}

/**
 * Baca baris murid: NIS;Nama;L|P;DDMMYYYY (pemisah ; , atau tab).
 * Mengembalikan { parsed, problems } tanpa mengubah data.
 */
export function parseStudentRows(rows) {
  const parsed = [];
  const problems = [];
  const seen = new Set();
  rows.forEach((raw, i) => {
    const line = String(raw).trim();
    if (!line) return;
    const parts = line.split(/[;,\t]/).map((x) => x.trim());
    const [nis, name, gender, birth] = parts;
    if (!nis || !name) { problems.push(`Baris ${i + 1}: NIS dan nama wajib diisi.`); return; }
    if (seen.has(nis)) { problems.push(`Baris ${i + 1}: NIS ${nis} ganda.`); return; }
    let iso = '';
    if (birth) {
      const digits = birth.replace(/[^0-9]/g, '');
      if (digits.length === 8) iso = `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(birth)) iso = birth;
      else { problems.push(`Baris ${i + 1}: tanggal lahir harus DDMMYYYY.`); return; }
      const [y, mo, da] = iso.split('-').map(Number);
      const dt = new Date(iso + 'T00:00:00');
      if (!y || dt.getFullYear() !== y || dt.getMonth() + 1 !== mo || dt.getDate() !== da) {
        problems.push(`Baris ${i + 1}: tanggal lahir tidak valid (${birth}).`);
        return;
      }
    }
    seen.add(nis);
    parsed.push({ nis, name, gender: (gender || 'L').toUpperCase().startsWith('P') ? 'P' : 'L', birth: iso });
  });
  return { parsed, problems };
}

/** Validasi awal untuk UI: kembalikan daftar masalah (kosong = aman). */
export function validateStudentRows(rows) {
  const { parsed, problems } = parseStudentRows(rows);
  if (!problems.length && !parsed.length) return ['Tidak ada baris murid yang bisa dibaca.'];
  return problems;
}

export function setClassStudents(classId, rows, mode = 'replace') {
  const s = get();
  const cls = s.classes.find((c) => c.id === classId);
  if (!cls) throw new Error('Kelas tidak ditemukan.');
  const { parsed, problems } = parseStudentRows(rows);
  if (problems.length) throw new Error(problems.slice(0, 3).join(' '));
  if (!parsed.length) throw new Error('Tidak ada baris murid yang bisa dibaca.');
  if (mode === 'append') {
    const existing = new Set(cls.students.map((x) => x.nis));
    cls.students = [...cls.students, ...parsed.filter((x) => !existing.has(x.nis))];
  } else {
    cls.students = parsed;
  }
  logActivity(mode === 'append' ? 'Tambah murid' : 'Ganti daftar murid', `${cls.name}: ${parsed.length} baris`);
  save();
  return cls.students.length;
}

/* -------------------------------------------------------------- nilai */
export const gradeKey = (classId, subject) => `${classId}|${subject}`;

export function gradesFor(classId, subject) {
  const s = get();
  if (!s.grades[gradeKey(classId, subject)]) s.grades[gradeKey(classId, subject)] = {};
  return s.grades[gradeKey(classId, subject)];
}

export function setGrade(classId, subject, nis, field, value) {
  const g = gradesFor(classId, subject);
  g[nis] = g[nis] || { s1: '', s2: '', sts: '', sas: '', note: '' };
  g[nis][field] = value;
}

export function weights() {
  return get().settings.weights;
}

export function finalScore(g, customWeights = null) {
  if (!g) return null;
  let w = customWeights;
  if (!w) {
    try { w = weights(); } catch { w = { s1: 20, s2: 20, sts: 30, sas: 30 }; }
  }
  const parts = [['s1', w.s1], ['s2', w.s2], ['sts', w.sts], ['sas', w.sas]];
  let sum = 0, used = 0;
  for (const [k, weight] of parts) {
    const v = Number(g[k]);
    if (Number.isFinite(v) && g[k] !== '' && g[k] !== null) { sum += v * weight; used += weight; }
  }
  if (!used) return null;
  return Math.round((sum / used) * 10) / 10;
}

export function predikat(score) {
  if (score === null || score === undefined) return { label: '—', tone: '' };
  if (score >= 90) return { label: 'A · Mahir', tone: 'ok' };
  if (score >= 80) return { label: 'B · Cakap', tone: 'ok' };
  if (score >= 70) return { label: 'C · Layak', tone: 'warn' };
  return { label: 'D · Baru Berkembang', tone: 'bad' };
}

export function deskripsi(g, score) {
  if (!g || score === null) return '';
  // Hanya komponen yang sudah dinilai yang boleh disebut sebagai kuat/lemah.
  const comps = [['Sumatif 1', g.s1], ['Sumatif 2', g.s2], ['STS', g.sts], ['SAS', g.sas]]
    .filter(([, v]) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(([k, v]) => [k, Number(v)]);
  if (!comps.length) return '';
  const best = comps.reduce((a, b) => (b[1] > a[1] ? b : a));
  const worst = comps.reduce((a, b) => (b[1] < a[1] ? b : a));
  const head = score >= 85 ? 'Sangat baik dalam' : score >= 75 ? 'Baik dalam' : 'Cukup dalam';
  const tail = best[1] > worst[1] ? ` Perlu penguatan pada ${worst[0]} dan penerapan perhitungan usaha.` : '';
  return `${head} memahami konsep kreativitas dan kewirausahaan (terlihat pada ${best[0]}).${tail}`;
}

/* ---------------------------------------------------- bank soal / ujian */
export const exams = () => get().exams;
export const examById = (id) => get().exams.find((e) => e.id === id) || null;

export function saveExam(exam) {
  const s = get();
  const idx = s.exams.findIndex((e) => e.id === exam.id);
  if (idx >= 0) s.exams[idx] = exam;
  else s.exams.push(exam);
  // Kunci jawaban bisa berubah: nilai ulang jawaban objektif, nilai esai manual dipertahankan.
  for (const sub of s.submissions.filter((x) => x.examId === exam.id)) {
    const manual = {};
    for (const q of exam.questions) if (q.type === 'essay') manual[q.id] = Number(sub.graded?.[q.id]) || 0;
    const regraded = gradeExam(exam, sub.answers || {}, manual);
    sub.graded = regraded.perQ;
    sub.score = regraded.score;
    sub.rawScore = regraded.raw;
    sub.totalPoints = regraded.max;
  }
  logActivity('Simpan ujian', exam.title);
  save();
}

export function deleteExam(id) {
  const s = get();
  s.exams = s.exams.filter((e) => e.id !== id);
  s.submissions = s.submissions.filter((x) => x.examId !== id);
  save();
}

export const submissionsFor = (examId) => get().submissions.filter((s) => s.examId === examId);

export function submissionOf(examId, nis) {
  return get().submissions.find((s) => s.examId === examId && s.nis === String(nis)) || null;
}

/** Nilai satu jawaban. Mengembalikan poin (0..max). */
export function scoreQuestion(q, ans) {
  const max = Number(q.points) || 0;
  if (ans === undefined || ans === null || ans === '') return 0;
  if (q.type === 'pg') return Number(ans) === Number(q.answer) ? max : 0;
  if (q.type === 'pgk') {
    const given = Array.isArray(ans) ? ans.map(Number) : [];
    const key = (q.answers || []).map(Number);
    if (!key.length) return 0;
    const correctSel = given.filter((v) => key.includes(v)).length;
    const wrongSel = given.filter((v) => !key.includes(v)).length;
    if (!correctSel) return 0;
    if (correctSel === key.length && !wrongSel) return max;
    const ratio = Math.max(0, (correctSel - wrongSel) / key.length);
    return Math.round(max * ratio * 10) / 10;
  }
  if (q.type === 'match') {
    const map = ans && typeof ans === 'object' ? ans : {};
    const total = (q.keys || []).length || 1;
    let right = 0;
    (q.keys || []).forEach((k, i) => { if (Number(map[i]) === Number(k)) right++; });
    return Math.round(max * (right / total) * 10) / 10;
  }
  if (q.type === 'tf') {
    const arr = Array.isArray(ans) ? ans : [];
    const items = q.items || [];
    if (!items.length) return 0;
    let right = 0;
    items.forEach((it, i) => { if (arr[i] === it.answer) right++; });
    return Math.round(max * (right / items.length) * 10) / 10;
  }
  if (q.type === 'essay') return Number(ans && ans.score) || 0;
  return 0;
}

export function gradeExam(exam, answers, manual = {}) {
  let raw = 0, max = 0;
  const perQ = {};
  for (const q of exam.questions) {
    max += Number(q.points) || 0;
    const ans = q.type === 'essay' ? { score: manual[q.id] ?? 0, text: answers[q.id] || '' } : answers[q.id];
    const got = q.type === 'essay' ? (manual[q.id] || 0) : scoreQuestion(q, ans);
    perQ[q.id] = Math.round(got * 10) / 10;
    raw += got;
  }
  // Nilai selalu dinormalkan ke skala 0-100 agar sebanding dengan KKM,
  // berapa pun total poin butir soalnya.
  const score = max ? Math.round((raw / max) * 1000) / 10 : 0;
  return { score, raw: Math.round(raw * 10) / 10, max, perQ };
}

export function attemptsUsed(examId, nis) {
  // Satu submission dipakai ulang tiap percobaan, jadi hitung dari penghitung `tries`
  // (bukan jumlah baris) agar batas percobaan benar-benar berlaku.
  return get().submissions
    .filter((x) => x.examId === examId && x.nis === String(nis))
    .reduce((n, x) => Math.max(n, Number(x.tries) || 1), 0);
}

export function submitExam({ exam, student, answers, startedAt, violations = 0, auto = false }) {
  const s = get();
  const existing = s.submissions.find((x) => x.examId === exam.id && x.nis === String(student.nis));
  // Pengiriman basi (timer lama yang berjalan setelah jawaban final dikirim) tidak boleh menimpa.
  if (existing && startedAt && existing.submittedAt && new Date(startedAt) < new Date(existing.submittedAt)) {
    return existing;
  }
  const graded = gradeExam(exam, answers, {});
  const tries = (existing?.tries || 0) + 1;
  const sub = {
    id: 'sub_' + Date.now().toString(36),
    examId: exam.id,
    nis: student.nis,
    name: student.name,
    classId: student.classId,
    answers,
    score: graded.score,
    maxScore: 100,
    rawScore: graded.raw,
    totalPoints: graded.max,
    graded: graded.perQ,
    violations,
    status: 'submitted',
    auto,
    tries,
    bestScore: Math.max(graded.score, existing?.bestScore || 0),
    startedAt: startedAt || new Date().toISOString(),
    submittedAt: new Date().toISOString(),
    durationSec: startedAt ? Math.round((Date.now() - new Date(startedAt).getTime()) / 1000) : 0,
  };
  if (existing) {
    const idx = s.submissions.indexOf(existing);
    s.submissions[idx] = sub;
  } else s.submissions.push(sub);
  logActivity('Kirim ujian', `${student.name} · ${exam.title}`);
  save();
  return sub;
}

/** Guru menghentikan pengerjaan: jawaban yang sudah tersimpan ikut dinilai. */
export function stopAttempt(examId, nis, message = 'Dihentikan oleh guru.') {
  const attempt = attemptGet(examId, nis);
  if (!attempt) return null;
  const exam = examById(examId);
  const student = studentByNis(nis);
  if (!exam || !student) { attemptSetStatus(examId, nis, 'stopped', message); return null; }
  const sub = submitExam({
    exam,
    student: { ...student, classId: student.classId },
    answers: attempt.answers || {},
    startedAt: attempt.startedAt,
    violations: attempt.violations || 0,
    auto: true,
  });
  sub.stopped = true;
  sub.status = 'submitted';
  attemptClear(examId, nis);
  save();
  return sub;
}

export function updateEssayScores(subId, perQ) {
  const s = get();
  const sub = s.submissions.find((x) => x.id === subId);
  if (!sub) return null;
  const exam = examById(sub.examId);
  const graded = gradeExam(exam, sub.answers, perQ);
  sub.graded = graded.perQ;
  sub.score = graded.score;
  sub.status = 'graded';
  save();
  return sub;
}

export function resetViolations(subId) {
  const s = get();
  const sub = s.submissions.find((x) => x.id === subId);
  if (sub) { sub.violations = 0; save(); }
}

/** Analisis butir sederhana: p-value (rata-rata skor / poin maksimum). */
export function analyseExam(examId) {
  const exam = examById(examId);
  if (!exam) return null;
  const subs = submissionsFor(examId).filter((s) => s.status !== 'stopped');
  const rows = exam.questions.map((q) => {
    const max = Number(q.points) || 0;
    const scores = subs.map((s) => (s.graded && s.graded[q.id] !== undefined ? s.graded[q.id] : scoreQuestion(q, s.answers[q.id])));
    const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const p = max ? mean / max : 0;
    const level = p >= 0.7 ? 'Mudah' : p >= 0.4 ? 'Sedang' : 'Sukar';
    return { id: q.id, no: exam.questions.indexOf(q) + 1, type: q.type, max, mean: Math.round(mean * 10) / 10, p: Math.round(p * 100), level, answered: scores.filter((v) => v > 0).length };
  });
  const scores = subs.map((s) => s.score);
  const stats = {
    n: subs.length,
    avg: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0,
    max: scores.length ? Math.max(...scores) : 0,
    min: scores.length ? Math.min(...scores) : 0,
    lulus: scores.filter((v) => v >= (exam.kkm || 0)).length,
  };
  return { rows, stats };
}

/* ------------------------------------------------------------- jurnal */
export function journalList(filter = {}) {
  return get().journal
    .filter((j) => (!filter.classId || j.classId === filter.classId) && (!filter.from || j.date >= filter.from) && (!filter.to || j.date <= filter.to))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function journalSave(entry) {
  const s = get();
  const idx = s.journal.findIndex((j) => j.id === entry.id);
  if (idx >= 0) s.journal[idx] = entry; else s.journal.push(entry);
  logActivity('Simpan jurnal', entry.topic);
  save();
}
export function journalDelete(id) {
  const s = get();
  s.journal = s.journal.filter((j) => j.id !== id);
  save();
}

/* ------------------------------------------------------------ ujian berjalan */
const ATTEMPTS_KEY = 'nesaba.attempts.v1';

function attemptsRead() {
  try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}'); } catch { return {}; }
}
function attemptsWrite(obj) {
  try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(obj)); } catch { /* kuota penuh: abaikan */ }
}
const attemptId = (examId, nis) => examId + '|' + nis;

export function attemptsAll() {
  return Object.entries(attemptsRead()).map(([k, v]) => ({ ...v, examId: k.split('|')[0], nis: k.split('|')[1] }));
}

export function attemptGet(examId, nis) {
  return attemptsRead()[attemptId(examId, nis)] || null;
}

export function attemptSave(attempt) {
  const all = attemptsRead();
  all[attemptId(attempt.examId, attempt.nis)] = { ...attempt, updatedAt: new Date().toISOString() };
  attemptsWrite(all);
}

export function attemptClear(examId, nis) {
  const all = attemptsRead();
  delete all[attemptId(examId, nis)];
  attemptsWrite(all);
}

export function attemptSetStatus(examId, nis, status, message = '') {
  const all = attemptsRead();
  const k = attemptId(examId, nis);
  if (all[k]) { all[k].status = status; all[k].message = message; all[k].updatedAt = new Date().toISOString(); attemptsWrite(all); }
}

/* ------------------------------------------------------------ statistik */
export function dashboardStats() {
  const s = get();
  const today = new Date();
  const day = today.getDay();
  const iso = localISO(today);
  const todays = scheduleFor(day);
  const studentCount = s.classes.reduce((n, c) => n + c.students.length, 0);
  let present = 0, recorded = 0;
  for (const [key, val] of Object.entries(s.attendance)) {
    const [date] = key.split('|');
    if (date !== iso) continue;
    for (const st of Object.values(val.records || {})) { recorded++; if (st === 'H') present++; }
  }
  const activeExams = s.exams.filter((e) => e.status === 'aktif');
  const subs = s.submissions;
  const avg = subs.length ? Math.round((subs.reduce((a, b) => a + b.score, 0) / subs.length) * 10) / 10 : 0;
  const week = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today.getTime() - (6 - i) * 86400000);
    const diso = localISO(d);
    let h = 0, t = 0;
    for (const [key, val] of Object.entries(s.attendance)) {
      if (key.split('|')[0] !== diso) continue;
      for (const st of Object.values(val.records || {})) { t++; if (st === 'H') h++; }
    }
    return { label: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()], value: t ? Math.round((h / t) * 100) : null };
  });
  return { todays, studentCount, classCount: s.classes.length, present, recorded, activeExams, subs: subs.length, avg, week };
}
