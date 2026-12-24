import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSignedFileName,
  canvasRectToPdfRect,
  detectSignatureAnchors,
  extractDriveFolderId,
  formatFileSize,
  matchSignatureFile,
  pdfRectToCanvasRect,
  resizeCanvasRect,
} from './pdfCoords';
import type { ImageFileItem, TextAnchorItem } from '../types/signing';

test('extractDriveFolderId parses raw IDs and Google Drive URLs', () => {
  assert.equal(extractDriveFolderId('1AbCdEfGhIjKlMnOpQrStUvWxYz12345'), '1AbCdEfGhIjKlMnOpQrStUvWxYz12345');
  assert.equal(
    extractDriveFolderId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz12345?usp=sharing'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz12345'
  );
  assert.equal(
    extractDriveFolderId('https://drive.google.com/drive/u/0/folders/1ZyXwVuTsRqPoNmLkJiHgFeDcBa98765'),
    '1ZyXwVuTsRqPoNmLkJiHgFeDcBa98765'
  );
  assert.equal(
    extractDriveFolderId('https://drive.google.com/open?id=1OpenFolderIdExample12345'),
    '1OpenFolderIdExample12345'
  );
  assert.equal(extractDriveFolderId('   '), null);
  assert.equal(extractDriveFolderId('abc'), null);
});

test('canvasRectToPdfRect and pdfRectToCanvasRect round-trip accurately', () => {
  const pageW = 595.28; // A4 width pt
  const pageH = 841.89; // A4 height pt
  const canvasW = 793.7;
  const canvasH = 1122.52;

  const original = { x: 100, y: 800, width: 160, height: 64 };
  const pdfRect = canvasRectToPdfRect(original, pageW, pageH, canvasW, canvasH);
  const back = pdfRectToCanvasRect(pdfRect, pageW, pageH, canvasW, canvasH);

  assert.ok(Math.abs(back.x - original.x) < 0.2);
  assert.ok(Math.abs(back.y - original.y) < 0.2);
  assert.ok(Math.abs(back.width - original.width) < 0.2);
  assert.ok(Math.abs(back.height - original.height) < 0.2);
  // Bottom-left Y should be close to bottom of page
  assert.ok(pdfRect.y < pageH * 0.3);
});

test('resizeCanvasRect preserves aspect ratio and stays in bounds', () => {
  const start = { x: 100, y: 100, width: 160, height: 80 };
  const resized = resizeCanvasRect(start, 'se', 80, 20, {
    lockAspect: true,
    aspectRatio: 2,
    containerWidth: 500,
    containerHeight: 500,
  });

  assert.equal(resized.x, 100);
  assert.equal(resized.y, 100);
  assert.ok(Math.abs(resized.width / resized.height - 2) < 0.01);
  assert.ok(resized.width > start.width);
});

test('detectSignatureAnchors separates Pejabat Penilai from Atasan Pejabat Penilai and Anggota Yang Dinilai', () => {
  const items: TextAnchorItem[] = [
    { text: 'Atasan', x: 320, y: 260, width: 40, height: 12 },
    { text: 'Pejabat', x: 364, y: 260, width: 42, height: 12 },
    { text: 'Penilai', x: 410, y: 260, width: 38, height: 12 },
    { text: 'Pejabat', x: 360, y: 160, width: 42, height: 12 },
    { text: 'Penilai', x: 406, y: 160, width: 38, height: 12 },
    { text: 'Anggota', x: 80, y: 160, width: 44, height: 12 },
    { text: 'Yang', x: 128, y: 160, width: 26, height: 12 },
    { text: 'Dinilai', x: 158, y: 160, width: 36, height: 12 },
  ];

  const detected = detectSignatureAnchors(items, 595.28, 841.89, 1, {
    pejabat: 2.5,
    anggota: 2.5,
  });

  assert.ok(detected.pejabat, 'Should detect Pejabat Penilai');
  assert.ok(detected.anggota, 'Should detect Anggota Yang Dinilai');
  assert.equal(detected.pejabat.matchedText, 'Pejabat Penilai');
  assert.equal(detected.anggota.matchedText, 'Anggota Yang Dinilai');
  // Pejabat signature should be placed below the "Pejabat Penilai" label line (above the name area)
  assert.ok(detected.pejabat.rectPt.y < 160);
  assert.ok(detected.anggota.rectPt.y < 160);
  assert.ok(detected.pejabat.rectPt.x > detected.anggota.rectPt.x);
});

test('matchSignatureFile prefers role keyword matches', () => {
  const images: ImageFileItem[] = [
    { id: '1', name: 'ttd_anggota_budi.png', size: 12000, mimeType: 'image/png', source: 'drive' },
    { id: '2', name: 'ttd_pejabat_penilai.png', size: 15000, mimeType: 'image/png', source: 'drive' },
  ];

  assert.equal(matchSignatureFile('pejabat', images, 'SKP_Budi.pdf')?.id, '2');
  assert.equal(matchSignatureFile('anggota', images, 'SKP_Budi.pdf')?.id, '1');
});

test('buildSignedFileName and formatFileSize format cleanly', () => {
  assert.equal(buildSignedFileName('SKP_2026.pdf'), 'SKP_2026_TTD.pdf');
  assert.equal(buildSignedFileName('Laporan'), 'Laporan_TTD.pdf');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});
