/* Uji penilaian: jalankan dengan `node --test js/store.test.mjs`.
   Fokus pada bagian yang paling merusak bila salah: skor soal, nilai akhir, deskripsi. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { scoreQuestion, gradeExam, finalScore, predikat, deskripsi } from './store.js';

const pg = (points = 10, answer = 1, id = 'q1') => ({ id, type: 'pg', points, answer, text: 'PG' });
const pgk = (points = 15) => ({ id: 'q2', type: 'pgk', points, answers: [0, 1, 2], text: 'PGK' });
const match = (points = 15) => ({ id: 'q3', type: 'match', points, lefts: ['a', 'b', 'c', 'd'], rights: ['w', 'x', 'y', 'z'], keys: [0, 1, 2, 3], text: 'JD' });
const tf = (points = 10) => ({ id: 'q4', type: 'tf', points, items: [{ statement: 's1', answer: true }, { statement: 's2', answer: false }, { statement: 's3', answer: true }, { statement: 's4', answer: false }], text: 'BS' });
const essay = (points = 10) => ({ id: 'q5', type: 'essay', points, text: 'ES' });

test('PG: benar penuh, salah nol, kosong nol', () => {
  assert.equal(scoreQuestion(pg(), 1), 10);
  assert.equal(scoreQuestion(pg(), 0), 0);
  assert.equal(scoreQuestion(pg(), undefined), 0);
});

test('PG kompleks: semua kunci benar = penuh', () => {
  assert.equal(scoreQuestion(pgk(), [0, 1, 2]), 15);
});

test('PG kompleks: sebagian benar diberi proporsi', () => {
  const partial = scoreQuestion(pgk(), [0, 1]); // 2 dari 3
  assert.equal(partial, 10);
});

test('PG kompleks: pilihan salah mengurangi skor, tidak negatif', () => {
  assert.ok(scoreQuestion(pgk(), [0, 3, 4]) < 10);
  assert.equal(scoreQuestion(pgk(), [3, 4]), 0);
});

test('Jodohkan: semua pasangan benar = penuh, separuh = setengah', () => {
  assert.equal(scoreQuestion(match(), { 0: 0, 1: 1, 2: 2, 3: 3 }), 15);
  assert.equal(scoreQuestion(match(), { 0: 0, 1: 1 }), 7.5);
  assert.equal(scoreQuestion(match(), {}), 0);
});

test('Benar/Salah: dinilai per pernyataan', () => {
  assert.equal(scoreQuestion(tf(), [true, false, true, false]), 10);
  assert.equal(scoreQuestion(tf(), [true, false, true, true]), 7.5);
});

test('Esai memakai skor manual guru', () => {
  assert.equal(scoreQuestion(essay(), { score: 8, text: 'jawaban' }), 8);
  assert.equal(scoreQuestion(essay(), { score: 0, text: 'jawaban' }), 0);
});

test('gradeExam menormalkan total poin ke skala 0-100', () => {
  const exam = { questions: [pg(10), pgk(15), match(15), tf(10), essay(10)] }; // total 60
  const answers = { q1: 1, q2: [0, 1, 2], q3: { 0: 0, 1: 1, 2: 2, 3: 3 }, q4: [true, false, true, false], q5: 'teks' };
  const g = gradeExam(exam, answers, { q5: 10 });
  assert.equal(g.max, 60);
  assert.equal(g.score, 100);
  assert.equal(g.raw, 60);
});

test('gradeExam: separuh benar menghasilkan 50, tidak melebihi 100', () => {
  const exam = { questions: [pg(50, 1, 'a'), pg(50, 1, 'b')] };
  const g = gradeExam(exam, { a: 1, b: 0 }, {});
  assert.equal(g.score, 50);
  assert.ok(g.score <= 100);
});

test('Nilai akhir memakai bobot dan mengabaikan komponen kosong', () => {
  const w = { s1: 20, s2: 20, sts: 30, sas: 30 };
  assert.equal(finalScore({ s1: 90, s2: 80, sts: 70, sas: 60 }, w), 73);
  // Komponen kosong diabaikan: (16 + 21 + 18) / 80 * 100 = 68.75 → 68.8
  assert.equal(finalScore({ s1: '', s2: 80, sts: 70, sas: 60 }, w), 68.8);
  assert.equal(finalScore({}), null);
});

test('Predikat mengikuti ambang nilai', () => {
  assert.equal(predikat(95).label.startsWith('A'), true);
  assert.equal(predikat(82).label.startsWith('B'), true);
  assert.equal(predikat(75).label.startsWith('C'), true);
  assert.equal(predikat(60).label.startsWith('D'), true);
  assert.equal(predikat(null).label, '—');
});

test('Deskripsi tidak menyebut komponen kosong dan tidak mengulang saat semua sama', () => {
  const hanyaSatu = deskripsi({ s1: 90, s2: '', sts: '', sas: '' }, 90);
  assert.ok(hanyaSatu.includes('Sumatif 1'));
  assert.ok(!hanyaSatu.includes('Perlu penguatan'));
  const semuaSama = deskripsi({ s1: 80, s2: 80, sts: 80, sas: 80 }, 80);
  assert.ok(!semuaSama.includes('Perlu penguatan'));
});
