/* Kerangka aplikasi: shell, navigasi, sesi, tema, dan router hash. */

import * as store from './store.js?v=1.1.0';
import { h, icon, toast, initials, confirmDialog, clear } from './ui.js?v=1.1.0';
import { renderLogin } from './views-auth.js?v=1.1.0';
import { renderDashboard, renderJadwal, renderAbsensi, renderNilai, renderJurnal } from './views-teach.js?v=1.1.0';
import { renderUjian, renderExam, renderHasil, renderPortalSiswa, renderKepsek } from './views-cbt.js?v=1.1.0';
import { renderLaporan, renderDokumen, renderSetting } from './views-admin.js?v=1.1.0';

const app = document.getElementById('app');
const boot = document.getElementById('boot');

const NAV = [
  { path: '/dashboard', label: 'Dashboard', icon: 'home' },
  { path: '/jadwal', label: 'Jadwal', icon: 'calendar' },
  { path: '/absensi', label: 'Absensi', icon: 'check' },
  { path: '/nilai', label: 'Nilai', icon: 'chart' },
  { path: '/ujian', label: 'Ujian CBT', icon: 'laptop' },
  { path: '/jurnal', label: 'Jurnal', icon: 'book' },
  { sep: 'Administrasi' },
  { path: '/laporan', label: 'Laporan', icon: 'download' },
  { path: '/dokumen', label: 'Generator Dokumen', icon: 'wand' },
  { path: '/setting', label: 'Pengaturan', icon: 'gear' },
];

const MOBILE_NAV = [
  { path: '/dashboard', label: 'Beranda', icon: 'home' },
  { path: '/jadwal', label: 'Jadwal', icon: 'calendar' },
  { path: '/absensi', label: 'Absensi', icon: 'check' },
  { path: '/nilai', label: 'Nilai', icon: 'chart' },
  { path: '/ujian', label: 'CBT', icon: 'laptop' },
  { path: '/dokumen', label: 'Dokumen', icon: 'wand' },
  { path: '/laporan', label: 'Laporan', icon: 'download' },
  { path: '/setting', label: 'Setelan', icon: 'gear' },
];

const TITLES = {
  '/dashboard': ['Dashboard', 'Ringkasan kelas dan aktivitas hari ini'],
  '/jadwal': ['Jadwal Mengajar', 'Jadwal rutin mingguan mapel KIK'],
  '/absensi': ['Absensi', 'Catat kehadiran per kelas dan pertemuan'],
  '/nilai': ['Buku Nilai', 'Nilai Kurikulum Merdeka dan deskripsi capaian'],
  '/ujian': ['Ujian CBT', 'Bank soal, jadwal, monitoring, dan analisis butir'],
  '/jurnal': ['Jurnal Mengajar', 'Catatan harian pelaksanaan pembelajaran'],
  '/laporan': ['Pusat Laporan', 'Ekspor data dan cadangan basis data'],
  '/dokumen': ['Generator Dokumen', 'Perangkat pembelajaran siap cetak'],
  '/setting': ['Pengaturan', 'Profil, bobot nilai, data, dan tampilan'],
  '/kepsek': ['Monitoring Kepala Sekolah', 'Jurnal dan rekap guru (hanya baca)'],
  '/siswa': ['Portal Murid', 'Nilai, absensi, dan ujian'],
};

export function navigate(path) {
  if (location.hash.slice(1) === path) render();
  else location.hash = path;
}

export function rerender() { render(); }

function applyTheme() {
  const s = store.get();
  const theme = s.settings.theme || 'light';
  document.documentElement.dataset.theme = theme;
}

function sidebar(active, sess) {
  const nav = h('nav', { class: 'nav', 'aria-label': 'Navigasi utama' });
  for (const item of NAV) {
    if (item.sep) { nav.appendChild(h('div', { class: 'nav-sep' }, item.sep)); continue; }
    nav.appendChild(h('a', {
      class: 'nav-item', href: '#' + item.path,
      'aria-current': active === item.path ? 'page' : null,
    }, icon(item.icon), h('span', null, item.label)));
  }
  const s = store.get();
  const roleLabel = sess.role === 'kepsek' ? 'Kepala Sekolah' : sess.role === 'siswa' ? 'Murid' : s.teacher.role;
  const name = sess.name || (sess.role === 'kepsek' ? s.school.principal : s.teacher.name);
  return h('aside', { class: 'side' },
    h('div', { class: 'brand' },
      h('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'N'),
      h('div', null,
        h('div', { class: 'brand-name' }, APP_NAME()),
        h('div', { class: 'brand-sub' }, s.school.name))),
    nav,
    h('div', { class: 'side-foot' },
      h('div', { class: 'who' },
        h('div', { class: 'avatar', 'aria-hidden': 'true' }, initials(name)),
        h('div', null,
          h('div', { class: 'who-name' }, name),
          h('div', { class: 'who-role' }, roleLabel))),
      h('div', { class: 'side-note' },
        `Versi ${store.APP.version} · Data tersimpan di perangkat ini`)));
}

function APP_NAME() { return 'Nesaba Smart Class'; }

function topbar(route, sess) {
  const [title, sub] = TITLES[route] || ['Nesaba Smart Class', ''];
  const s = store.get();
  const dark = (s.settings.theme || 'light') === 'dark';
  return h('header', { class: 'topbar' },
    h('div', null,
      h('div', { class: 'topbar-title' }, title),
      h('div', { class: 'topbar-sub' }, sub)),
    h('div', { class: 'topbar-actions' },
      sess.role === 'guru' ? h('a', { class: 'btn small ghost', href: '#/dokumen' }, icon('wand'), 'Dokumen') : null,
      h('button', {
        class: 'btn icon small ghost', type: 'button', title: dark ? 'Mode terang' : 'Mode gelap',
        'aria-label': dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap',
        onclick: () => {
          const st = store.get();
          st.settings.theme = dark ? 'light' : 'dark';
          store.save(); applyTheme(); render();
        },
      }, dark ? '☀' : '☾'),
      h('button', {
        class: 'btn small ghost', type: 'button', title: 'Keluar',
        onclick: async () => {
          const yes = await confirmDialog('Keluar dari aplikasi?', 'Sesi akan diakhiri dan seluruh data sesi dihapus dari perangkat.', 'Keluar', true);
          if (!yes) return;
          store.clearSession();
          sessionStorage.clear();
          navigate('#/login');
        },
      }, icon('logout'), h('span', { class: 'nowrap' }, 'Keluar'))));
}

function mobileNav(active) {
  const nav = h('nav', { class: 'mobile-nav', 'aria-label': 'Navigasi cepat' });
  for (const item of MOBILE_NAV) {
    nav.appendChild(h('a', { class: 'm-item', href: '#' + item.path, 'aria-current': active === item.path ? 'page' : null },
      icon(item.icon), h('span', null, item.label)));
  }
  return nav;
}

/* --------------------------------------------------------------- router */
function parseRoute() {
  const raw = location.hash.slice(1) || '/login';
  const parts = raw.split('/').filter(Boolean);
  return { path: '/' + (parts[0] || 'login'), param: parts[1] || null };
}

function render() {
  const sess = store.session();
  const { path, param } = parseRoute();

  if (!sess && path !== '/login') { location.hash = '#/login'; return; }
  if (sess && path === '/login') {
    location.hash = sess.role === 'kepsek' ? '#/kepsek' : sess.role === 'siswa' ? '#/siswa' : '#/dashboard';
    return;
  }
  // Batasi rute menurut peran: murid dan kepala sekolah punya ruangnya sendiri.
  if (sess?.role === 'siswa' && !['/siswa', '/ujian', '/hasil', '/login'].includes(path)) { location.hash = '#/siswa'; return; }
  // Murid tidak boleh membuka pengelola ujian guru: /ujian hanya sah dengan id ujian.
  if (sess?.role === 'siswa' && path === '/ujian' && !param) { location.hash = '#/siswa'; return; }
  if (sess?.role === 'kepsek' && !['/kepsek', '/login'].includes(path)) { location.hash = '#/kepsek'; return; }
  if (sess?.role === 'guru' && (path === '/kepsek' || path === '/siswa')) { location.hash = '#/dashboard'; return; }

  // Rute khusus tanpa shell
  if (path === '/login') { show(renderLogin({ navigate })); return; }
  if (path === '/ujian' && param && sess?.role === 'siswa') { show(renderExam({ examId: param, session: sess, navigate })); return; }

  let view, activePath = path;
  const ctx = { navigate, rerender, session: sess };
  switch (path) {
    case '/dashboard': view = renderDashboard(ctx); break;
    case '/jadwal': view = renderJadwal(ctx); break;
    case '/absensi': view = renderAbsensi(ctx); break;
    case '/nilai': view = renderNilai(ctx); break;
    case '/ujian': view = renderUjian(ctx); break;
    case '/jurnal': view = renderJurnal(ctx); break;
    case '/laporan': view = renderLaporan(ctx); break;
    case '/dokumen': view = renderDokumen(ctx); break;
    case '/setting': view = renderSetting(ctx); break;
    case '/kepsek':
      if (sess?.role !== 'kepsek') { location.hash = '#/dashboard'; return; }
      view = renderKepsek(ctx); break;
    case '/siswa':
      view = sess?.role === 'siswa' ? renderPortalSiswa(ctx) : renderLogin({ navigate, initialTab: 'siswa' });
      break;
    case '/hasil':
      view = renderHasil({ ...ctx, subId: param });
      break;
    default:
      location.hash = sess ? '#/dashboard' : '#/login';
      return;
  }

  const shell = h('div', { class: 'shell' }, sidebar(activePath, sess),
    h('main', { class: 'main', id: 'main' },
      topbar(activePath, sess),
      h('div', { class: 'content' }, view),
      mobileNav(activePath)));
  // Beberapa tampilan membawa shell-nya sendiri (portal murid, kepsek, hasil ujian)
  const bare = path === '/siswa' || path === '/kepsek' || path === '/hasil';
  show(bare ? view : shell);
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function show(node) {
  clear(app);
  app.hidden = false;
  app.appendChild(node);
  if (boot && boot.parentNode) boot.remove();
}

/* ---------------------------------------------------------------- boot */
function start() {
  store.load();
  applyTheme();
  if (!location.hash) {
    const sess = store.session();
    location.hash = !sess ? '#/login' : sess.role === 'kepsek' ? '#/kepsek' : sess.role === 'siswa' ? '#/siswa' : '#/dashboard';
  }
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', (e) => {
    if (e.key === store.APP.storageKey) { if (store.reloadIfChanged()) render(); return; }
    if (e.key === store.APP.sessionKey) render();
  });
  // Saat tab kembali aktif, ambil perubahan yang dibuat tab lain sebelum pengguna menyimpan.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && store.reloadIfChanged()) render();
  });
  window.addEventListener('focus', () => { if (store.reloadIfChanged()) render(); });
  render();
}

start();
