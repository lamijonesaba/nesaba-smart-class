/* Halaman masuk: guru, murid, dan kepala sekolah. */

import * as store from './store.js?v=1.1.0';
import { h, icon, toast } from './ui.js?v=1.1.0';

const TABS = [
  { id: 'guru', label: 'Guru', icon: 'book' },
  { id: 'siswa', label: 'Murid', icon: 'users' },
  { id: 'kepsek', label: 'Kepala Sekolah', icon: 'star' },
];

export function renderLogin({ navigate, initialTab = 'guru' }) {
  const s = store.get();
  let tab = initialTab;

  const side = h('section', { class: 'login-side', 'aria-label': 'Tentang aplikasi' },
    h('div', null,
      h('div', { class: 'login-brand' },
        h('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'N'),
        h('div', null,
          h('div', { class: 'brand-name', style: 'color:#fff' }, 'Nesaba Smart Class'),
          h('div', { class: 'brand-sub' }, s.school.name))),
      h('h1', null, 'Ruang kerja guru,', h('br'), 'dalam satu aplikasi.'),
      h('p', null, 'Jadwal, absensi, nilai Kurikulum Merdeka, jurnal, ujian CBT, dan perangkat pembelajaran — semuanya berjalan langsung di browser, tanpa server dan tanpa biaya langganan.')),
    h('ul', { class: 'login-points' },
      point('Data tersimpan di perangkat Anda. Bisa diekspor sebagai berkas dan dipulihkan kapan saja.'),
      point('Ujian CBT dengan 5 tipe soal, token, pengacakan, penilaian otomatis, dan analisis butir.'),
      point('Generator dokumen: modul ajar, ATP, PROTA, PROMES, KKTP, rubrik, dan LKPD siap cetak.'),
      point('Portal murid untuk melihat nilai, rekap absensi, dan mengerjakan ujian.')),
    h('div', { class: 'side-note', style: 'color:#8fae9d' },
      `Versi ${store.APP.version} · ${s.school.year} · ${s.school.semester}`));

  // Bantuan akun contoh hanya untuk data contoh; setelah sekolah memakai data sendiri,
  // kode akses dan sandi tidak lagi ditampilkan di halaman masuk.
  const demo = s.meta?.demo !== false;
  const card = h('div', { class: 'login-card' });
  const seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Pilih peran' });

  function renderForm() {
    seg.replaceChildren(...TABS.map((t) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': tab === t.id ? 'true' : 'false',
      onclick: () => { tab = t.id; renderForm(); },
    }, h('span', { style: 'display:inline-flex;gap:6px;align-items:center;justify-content:center' }, icon(t.icon), t.label))));

    const body = h('div', { class: 'stack', style: 'gap:14px' });
    const err = h('div', { role: 'alert', 'aria-live': 'polite' });
    const showError = (msg) => { err.replaceChildren(msg ? h('div', { class: 'callout bad' }, msg) : ''); };

    if (tab === 'guru') {
      const key = h('input', { id: 'key', type: 'password', placeholder: 'Contoh: NESABA-GURU-2026', autocomplete: 'off', 'aria-describedby': 'key-hint' });
      const agree = h('input', { id: 'agree', type: 'checkbox' });
      body.append(
        h('div', { class: 'stack', style: 'gap:4px' },
          h('h2', { style: 'font-family:var(--serif);margin:0' }, 'Masuk sebagai guru'),
          h('p', { class: 'muted', style: 'margin:0;font-size:.86rem' }, 'Gunakan kode akses guru yang diberikan admin sekolah.')),
        h('div', { class: 'field' }, h('label', { for: 'key' }, 'Kode akses guru'), key,
          h('div', { class: 'hint', id: 'key-hint' },
            demo ? 'Kode demo: ' : 'Kode akses diberikan admin sekolah.',
            demo ? h('span', { class: 'mono' }, s.auth.guruKey) : null)),
        h('label', { class: 'check' }, agree, h('span', null, 'Saya memahami bahwa data pada aplikasi ini tersimpan di browser perangkat ini.')),
        err,
        h('button', {
          class: 'btn primary block', type: 'button', onclick: () => {
            const res = store.loginGuru(key.value, agree.checked);
            if (!res.ok) { showError(res.error); return; }
            toast('Selamat bekerja, ' + s.teacher.name.split(' ')[0] + '.', 'ok');
            navigate('#/dashboard');
          },
        }, icon('unlock'), 'Masuk aplikasi'),
        demo ? h('div', { class: 'row', style: 'justify-content:space-between;gap:8px' },
          h('button', {
            class: 'btn ghost small', type: 'button', onclick: () => {
              const res = store.loginGuru(s.auth.guruKey, true);
              if (res.ok) { toast('Mode demo guru aktif.', 'ok'); navigate('#/dashboard'); }
            },
          }, icon('celebrate'), 'Masuk mode demo'),
          h('span', { class: 'hint' }, 'Demo memakai data contoh lengkap')) : null);
    }

    if (tab === 'siswa') {
      const nis = h('input', { id: 'nis', placeholder: 'Nomor induk siswa', autocomplete: 'off' });
      const birth = h('input', { id: 'birth', placeholder: 'DDMMYYYY', inputmode: 'numeric', autocomplete: 'off' });
      const sample = s.classes[0]?.students[0];
      body.append(
        h('div', { class: 'stack', style: 'gap:4px' },
          h('h2', { style: 'font-family:var(--serif);margin:0' }, 'Portal murid'),
          h('p', { class: 'muted', style: 'margin:0;font-size:.86rem' }, 'Lihat nilai, rekap absensi, dan kerjakan ujian dengan token dari guru.')),
        h('div', { class: 'grid two', style: 'gap:10px' },
          h('div', { class: 'field' }, h('label', { for: 'nis' }, 'NIS'), nis),
          h('div', { class: 'field' }, h('label', { for: 'birth' }, 'Tanggal lahir'), birth)),
        err,
        h('button', {
          class: 'btn primary block', type: 'button', onclick: () => {
            const res = store.loginSiswa(nis.value, birth.value);
            if (!res.ok) { showError(res.error); return; }
            toast('Halo, ' + res.student.name.split(' ')[0] + '.', 'ok');
            navigate('#/siswa');
          },
        }, icon('arrow'), 'Masuk portal'),
        demo ? h('div', { class: 'callout' },
          'Akun contoh: NIS ', h('span', { class: 'mono' }, sample?.nis || '-'),
          ' · lahir ', h('span', { class: 'mono' }, sample?.birth ? sample.birth.split('-').reverse().join('') : '-'),
          h('div', { style: 'margin-top:8px' },
            h('button', {
              class: 'btn small ghost', type: 'button', onclick: () => {
                const st = s.classes[0]?.students[0];
                if (!st) return;
                nis.value = st.nis; birth.value = st.birth.split('-').reverse().join('');
              },
            }, 'Isi otomatis akun contoh')))
          : h('div', { class: 'hint' }, 'NIS dan tanggal lahir didaftarkan guru melalui Pengaturan → Data kelas.'));
    }

    if (tab === 'kepsek') {
      const npsn = h('input', { id: 'npsn', placeholder: 'NPSN sekolah (8 digit)', inputmode: 'numeric' });
      const pass = h('input', { id: 'pass', type: 'password', placeholder: 'Kata sandi' });
      body.append(
        h('div', { class: 'stack', style: 'gap:4px' },
          h('h2', { style: 'font-family:var(--serif);margin:0' }, 'Monitoring kepala sekolah'),
          h('p', { class: 'muted', style: 'margin:0;font-size:.86rem' }, 'Pantau jurnal mengajar dan rekap nilai guru secara hanya-baca.')),
        h('div', { class: 'field' }, h('label', { for: 'npsn' }, 'NPSN'), npsn),
        h('div', { class: 'field' }, h('label', { for: 'pass' }, 'Kata sandi'), pass),
        err,
        h('button', {
          class: 'btn primary block', type: 'button', onclick: () => {
            const res = store.loginKepsek(npsn.value, pass.value);
            if (!res.ok) { showError(res.error); return; }
            toast('Selamat datang, ' + s.school.principal.split(',')[0] + '.', 'ok');
            navigate('#/kepsek');
          },
        }, icon('unlock'), 'Masuk monitoring'),
        demo ? h('div', { class: 'callout' },
          'Akun demo: NPSN ', h('span', { class: 'mono' }, s.school.npsn), ' · sandi ', h('span', { class: 'mono' }, s.auth.kepsekPass),
          h('div', { style: 'margin-top:8px' },
            h('button', {
              class: 'btn small ghost', type: 'button', onclick: () => {
                npsn.value = s.school.npsn; pass.value = s.auth.kepsekPass;
              },
            }, 'Isi otomatis akun demo')))
          : h('div', { class: 'hint' }, 'NPSN dan sandi kepala sekolah diberikan admin sekolah.'));
    }

    card.replaceChildren(seg, body);
  }

  renderForm();

  const wrap = h('div', { class: 'login-wrap' }, side,
    h('div', { class: 'login-form-wrap' }, card,
      h('p', { class: 'hint', style: 'text-align:center;margin-top:14px' },
        `${s.school.name} · NPSN ${s.school.npsn} · Versi ${store.APP.version}`)));

  return wrap;
}

function point(text) {
  return h('li', null, icon('check'), h('span', null, text));
}
