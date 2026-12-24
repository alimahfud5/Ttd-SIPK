/**
 * Generates a self-contained single-file HTML version of the PDF signature automation app
 * using CDN builds of pdf-lib, pdfjs-dist, Google Identity Services, Google Picker API, and Drive API.
 */
export function generateStandaloneHtml(): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TandaTangan PDF Mandiri — Google Drive &amp; PDF-Lib</title>
  <!-- CDN: pdf-lib & pdfjs-dist -->
  <script src="https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
  <!-- CDN: Google Identity Services & Google API (Picker) -->
  <script async defer src="https://accounts.google.com/gsi/client"></script>
  <script async defer src="https://apis.google.com/js/api.js"></script>
  <style>
    :root {
      --bg: #f4f5f7;
      --surface: #ffffff;
      --ink: #0f172a;
      --muted: #475569;
      --line: #e2e8f0;
      --navy: #1e3a5f;
      --teal: #0f766e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
    }
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--line);
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    header h1 { margin: 0; font-size: 16px; font-weight: 700; }
    .layout {
      display: grid;
      grid-template-columns: 360px 1fr;
      min-height: calc(100vh - 57px);
    }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
    aside {
      background: var(--surface);
      border-right: 1px solid var(--line);
      padding: 18px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    section { border-bottom: 1px solid var(--line); padding-bottom: 14px; }
    section:last-child { border-bottom: none; }
    h2 { margin: 0 0 10px; font-size: 13px; font-weight: 700; color: var(--ink); }
    label { display: block; font-size: 12px; color: var(--muted); margin: 8px 0 4px; }
    input[type="text"], select, input[type="file"] {
      width: 100%;
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: 6px;
      font-size: 13px;
      background: #fff;
    }
    .row { display: flex; gap: 8px; align-items: center; }
    button {
      cursor: pointer;
      border: 1px solid var(--line);
      background: #fff;
      color: var(--ink);
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }
    button.primary { background: var(--navy); color: #fff; border-color: var(--navy); }
    button:hover { opacity: 0.92; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    main {
      padding: 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      overflow: auto;
    }
    .toolbar {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 8px 12px;
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      font-size: 12px;
    }
    .stage {
      position: relative;
      display: inline-block;
      background: #fff;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.12);
      border: 1px solid var(--line);
    }
    canvas { display: block; }
    .sig-box {
      position: absolute;
      border: 2px dashed var(--navy);
      background: rgba(30, 58, 95, 0.05);
      cursor: move;
      user-select: none;
      touch-action: none;
    }
    .sig-box.anggota {
      border-color: var(--teal);
      background: rgba(15, 118, 110, 0.05);
    }
    .sig-box img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      pointer-events: none;
      display: block;
    }
    .sig-label {
      position: absolute;
      top: -20px;
      left: 0;
      font-size: 10px;
      font-weight: 700;
      color: #fff;
      background: var(--navy);
      padding: 2px 6px;
      border-radius: 3px 3px 0 0;
      white-space: nowrap;
    }
    .sig-box.anggota .sig-label { background: var(--teal); }
    .resize-handle {
      position: absolute;
      right: -5px;
      bottom: -5px;
      width: 12px;
      height: 12px;
      background: #fff;
      border: 2px solid var(--navy);
      cursor: se-resize;
    }
    .sig-box.anggota .resize-handle { border-color: var(--teal); }
    .note { font-size: 12px; color: var(--muted); line-height: 1.45; }
    .status { font-size: 12px; font-weight: 500; color: var(--navy); }
  </style>
</head>
<body>
  <header>
    <h1>TandaTangan PDF Mandiri</h1>
    <div class="row">
      <button id="btnAuth" class="primary">Masuk Google Drive</button>
      <span id="statusText" class="status">Siap</span>
    </div>
  </header>

  <div class="layout">
    <aside>
      <section>
        <h2>1. Kredensial Google API (Drive &amp; Picker)</h2>
        <p class="note">Isi Client ID dan API Key dari Google Cloud Console, atau langsung gunakan file lokal di bawah.</p>
        <label>OAuth Client ID</label>
        <input id="clientId" type="text" placeholder="xxxxx.apps.googleusercontent.com" />
        <label>API Key (untuk Google Picker)</label>
        <input id="apiKey" type="text" placeholder="AIzaSy..." />
      </section>

      <section>
        <h2>2. Folder Google Drive</h2>
        <label>Folder Input PDF (ID atau URL)</label>
        <div class="row">
          <input id="pdfFolderId" type="text" placeholder="ID Folder PDF" />
          <button onclick="openPicker('pdfFolderId', 'Pilih Folder PDF')">Pilih</button>
        </div>
        <label>Folder TTD PNG (ID atau URL)</label>
        <div class="row">
          <input id="ttdFolderId" type="text" placeholder="ID Folder TTD" />
          <button onclick="openPicker('ttdFolderId', 'Pilih Folder TTD PNG')">Pilih</button>
        </div>
        <label>Folder Output (opsional)</label>
        <div class="row">
          <input id="outFolderId" type="text" placeholder="ID Folder Output" />
          <button onclick="openPicker('outFolderId', 'Pilih Folder Output')">Pilih</button>
        </div>
        <div style="margin-top:10px">
          <button id="btnLoadDrive" style="width:100%" onclick="loadFromDrive()">Muat Daftar File dari Drive</button>
        </div>
      </section>

      <section>
        <h2>3. Pilih Dokumen &amp; Tanda Tangan</h2>
        <label>Dokumen PDF (Drive)</label>
        <select id="pdfSelect"><option value="">-- Belum dimuat --</option></select>
        <label>Atau Unggah PDF Lokal</label>
        <input id="localPdf" type="file" accept="application/pdf" />

        <label>TTD Pejabat Penilai (PNG Transparan)</label>
        <select id="pejabatSelect"><option value="">-- Pilih dari Drive --</option></select>
        <input id="localPejabat" type="file" accept="image/png,image/jpeg" style="margin-top:4px" />

        <label>TTD Anggota Yang Dinilai (PNG Transparan)</label>
        <select id="anggotaSelect"><option value="">-- Pilih dari Drive --</option></select>
        <input id="localAnggota" type="file" accept="image/png,image/jpeg" style="margin-top:4px" />
      </section>

      <section>
        <h2>4. Ekspor Hasil</h2>
        <button class="primary" style="width:100%;margin-bottom:8px" onclick="autoDetectPositions()">Deteksi Posisi Otomatis</button>
        <button style="width:100%;margin-bottom:8px" onclick="exportSignedPdf(false)">Unduh PDF Bertanda Tangan</button>
        <button style="width:100%" onclick="exportSignedPdf(true)">Simpan ke Folder Output Drive</button>
      </section>
    </aside>

    <main>
      <div class="toolbar">
        <button onclick="changePage(-1)">Halaman Sebelumnya</button>
        <span id="pageInfo">Halaman 0 / 0</span>
        <button onclick="changePage(1)">Halaman Berikutnya</button>
        <label style="margin:0 0 0 12px">Zoom</label>
        <select id="zoomSelect" style="width:auto" onchange="renderCurrentPage()">
          <option value="0.85">85%</option>
          <option value="1.0" selected>100%</option>
          <option value="1.25">125%</option>
          <option value="1.5">150%</option>
        </select>
      </div>
      <div class="stage" id="stage">
        <canvas id="pdfCanvas"></canvas>
        <div id="boxPejabat" class="sig-box" style="left:320px;top:620px;width:150px;height:64px">
          <span class="sig-label">Pejabat Penilai</span>
          <img id="imgPejabat" alt="TTD Pejabat Penilai" />
          <div class="resize-handle" data-role="pejabat"></div>
        </div>
        <div id="boxAnggota" class="sig-box anggota" style="left:70px;top:620px;width:150px;height:64px">
          <span class="sig-label">Anggota Yang Dinilai</span>
          <img id="imgAnggota" alt="TTD Anggota Yang Dinilai" />
          <div class="resize-handle" data-role="anggota"></div>
        </div>
      </div>
      <p class="note">Geser kotak tanda tangan untuk menyesuaikan posisi, atau tarik sudut kanan bawah untuk mengubah ukuran. PNG transparan akan menimpa area dokumen tanpa merusak tata letak PDF asli.</p>
    </main>
  </div>

  <script>
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.metadata.readonly';
    let accessToken = null;
    let tokenClient = null;
    let currentPdfBytes = null;
    let currentPdfName = 'dokumen.pdf';
    let currentPage = 1;
    let totalPages = 0;
    let pageWidthPt = 595.28;
    let pageHeightPt = 841.89;
    let sigData = { pejabat: null, anggota: null }; // { bytes, mime }

    const setStatus = (msg) => { document.getElementById('statusText').textContent = msg; };

    function extractFolderId(raw) {
      const s = (raw || '').trim();
      const m = s.match(/\\/folders\\/([a-zA-Z0-9_-]{10,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
      return m ? m[1] : s;
    }

    document.getElementById('btnAuth').onclick = () => {
      const clientId = document.getElementById('clientId').value.trim();
      if (!clientId) {
        alert('Masukkan OAuth Client ID terlebih dahulu.');
        return;
      }
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPES,
        callback: (resp) => {
          if (resp.error) { setStatus('Gagal masuk: ' + resp.error); return; }
          accessToken = resp.access_token;
          setStatus('Terhubung ke Google Drive');
        }
      });
      tokenClient.requestAccessToken({ prompt: 'consent' });
    };

    function openPicker(targetInputId, title) {
      if (!accessToken) { alert('Silakan masuk Google Drive terlebih dahulu.'); return; }
      const apiKey = document.getElementById('apiKey').value.trim();
      gapi.load('picker', () => {
        const view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
          .setIncludeFolders(true)
          .setSelectFolderEnabled(true)
          .setMimeTypes('application/vnd.google-apps.folder');
        const builder = new google.picker.PickerBuilder()
          .addView(view)
          .setOAuthToken(accessToken)
          .setTitle(title)
          .setCallback((data) => {
            if (data.action === google.picker.Action.PICKED && data.docs[0]) {
              document.getElementById(targetInputId).value = data.docs[0].id;
            }
          });
        if (apiKey) builder.setDeveloperKey(apiKey);
        builder.build().setVisible(true);
      });
    }

    async function loadFromDrive() {
      if (!accessToken) { alert('Silakan masuk Google Drive terlebih dahulu.'); return; }
      const pdfFolder = extractFolderId(document.getElementById('pdfFolderId').value);
      const ttdFolder = extractFolderId(document.getElementById('ttdFolderId').value);
      setStatus('Membaca folder Google Drive...');
      try {
        if (pdfFolder) {
          const q = encodeURIComponent(\`'\${pdfFolder}' in parents and mimeType='application/pdf' and trashed=false\`);
          const res = await fetch(\`https://www.googleapis.com/drive/v3/files?q=\${q}&fields=files(id,name)&orderBy=name\`, {
            headers: { Authorization: 'Bearer ' + accessToken }
          });
          const data = await res.json();
          const sel = document.getElementById('pdfSelect');
          sel.innerHTML = '<option value="">-- Pilih PDF --</option>';
          (data.files || []).forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.id; opt.textContent = f.name;
            sel.appendChild(opt);
          });
        }
        if (ttdFolder) {
          const q = encodeURIComponent(\`'\${ttdFolder}' in parents and (mimeType='image/png' or mimeType='image/jpeg') and trashed=false\`);
          const res = await fetch(\`https://www.googleapis.com/drive/v3/files?q=\${q}&fields=files(id,name,mimeType)&orderBy=name\`, {
            headers: { Authorization: 'Bearer ' + accessToken }
          });
          const data = await res.json();
          ['pejabatSelect', 'anggotaSelect'].forEach(id => {
            const sel = document.getElementById(id);
            sel.innerHTML = '<option value="">-- Pilih TTD --</option>';
            (data.files || []).forEach(f => {
              const opt = document.createElement('option');
              opt.value = f.id; opt.textContent = f.name; opt.dataset.mime = f.mimeType;
              sel.appendChild(opt);
            });
          });
        }
        setStatus('Daftar file Google Drive siap.');
      } catch (e) {
        setStatus('Gagal memuat Drive: ' + e.message);
      }
    }

    document.getElementById('pdfSelect').onchange = async (e) => {
      const id = e.target.value;
      if (!id || !accessToken) return;
      setStatus('Mengunduh PDF dari Drive...');
      const res = await fetch(\`https://www.googleapis.com/drive/v3/files/\${id}?alt=media\`, {
        headers: { Authorization: 'Bearer ' + accessToken }
      });
      currentPdfBytes = new Uint8Array(await res.arrayBuffer());
      currentPdfName = e.target.options[e.target.selectedIndex].text;
      currentPage = 1;
      await renderCurrentPage();
      setStatus('PDF dimuat: ' + currentPdfName);
    };

    ['pejabat', 'anggota'].forEach(role => {
      document.getElementById(role + 'Select').onchange = async (e) => {
        const id = e.target.value;
        if (!id || !accessToken) return;
        const mime = e.target.options[e.target.selectedIndex].dataset.mime || 'image/png';
        const res = await fetch(\`https://www.googleapis.com/drive/v3/files/\${id}?alt=media\`, {
          headers: { Authorization: 'Bearer ' + accessToken }
        });
        const bytes = new Uint8Array(await res.arrayBuffer());
        sigData[role] = { bytes, mime };
        const blob = new Blob([bytes], { type: mime });
        document.getElementById(role === 'pejabat' ? 'imgPejabat' : 'imgAnggota').src = URL.createObjectURL(blob);
      };
      document.getElementById(role === 'pejabat' ? 'localPejabat' : 'localAnggota').onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const bytes = new Uint8Array(await file.arrayBuffer());
        sigData[role] = { bytes, mime: file.type || 'image/png' };
        document.getElementById(role === 'pejabat' ? 'imgPejabat' : 'imgAnggota').src = URL.createObjectURL(file);
      };
    });

    document.getElementById('localPdf').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      currentPdfBytes = new Uint8Array(await file.arrayBuffer());
      currentPdfName = file.name;
      currentPage = 1;
      await renderCurrentPage();
      setStatus('PDF lokal dimuat: ' + file.name);
    };

    async function renderCurrentPage() {
      if (!currentPdfBytes) return;
      const scale = parseFloat(document.getElementById('zoomSelect').value || '1');
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(currentPdfBytes) }).promise;
      totalPages = doc.numPages;
      const page = await doc.getPage(currentPage);
      const baseVp = page.getViewport({ scale: 1 });
      pageWidthPt = baseVp.width;
      pageHeightPt = baseVp.height;
      const vp = page.getViewport({ scale });
      const canvas = document.getElementById('pdfCanvas');
      canvas.width = vp.width;
      canvas.height = vp.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      document.getElementById('pageInfo').textContent = \`Halaman \${currentPage} / \${totalPages}\`;
      await doc.destroy();
    }

    function changePage(delta) {
      if (!totalPages) return;
      currentPage = Math.max(1, Math.min(totalPages, currentPage + delta));
      renderCurrentPage();
    }

    async function autoDetectPositions() {
      if (!currentPdfBytes) { alert('Muat dokumen PDF terlebih dahulu.'); return; }
      const canvas = document.getElementById('pdfCanvas');
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(currentPdfBytes) }).promise;
      const page = await doc.getPage(currentPage);
      const tc = await page.getTextContent();
      await doc.destroy();
      const scaleX = canvas.width / pageWidthPt;
      const scaleY = canvas.height / pageHeightPt;

      tc.items.forEach(item => {
        const str = (item.str || '').toLowerCase();
        const x = item.transform[4] * scaleX;
        const y = canvas.height - item.transform[5] * scaleY;
        if (str.includes('pejabat penilai') && !str.includes('atasan')) {
          const el = document.getElementById('boxPejabat');
          el.style.left = Math.max(0, x - 20) + 'px';
          el.style.top = Math.min(canvas.height - el.offsetHeight, y + 8) + 'px';
        }
        if (str.includes('yang dinilai')) {
          const el = document.getElementById('boxAnggota');
          el.style.left = Math.max(0, x - 20) + 'px';
          el.style.top = Math.min(canvas.height - el.offsetHeight, y + 8) + 'px';
        }
      });
      setStatus('Deteksi posisi otomatis selesai.');
    }

    async function exportSignedPdf(saveToDrive) {
      if (!currentPdfBytes) { alert('Muat dokumen PDF terlebih dahulu.'); return; }
      const pdfDoc = await PDFLib.PDFDocument.load(currentPdfBytes);
      const page = pdfDoc.getPages()[currentPage - 1];
      const canvas = document.getElementById('pdfCanvas');
      const scaleX = pageWidthPt / canvas.width;
      const scaleY = pageHeightPt / canvas.height;

      for (const [role, boxId] of [['pejabat', 'boxPejabat'], ['anggota', 'boxAnggota']]) {
        const data = sigData[role];
        if (!data) continue;
        const el = document.getElementById(boxId);
        const left = parseFloat(el.style.left) || 0;
        const top = parseFloat(el.style.top) || 0;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const img = data.mime === 'image/jpeg'
          ? await pdfDoc.embedJpg(data.bytes)
          : await pdfDoc.embedPng(data.bytes);
        page.drawImage(img, {
          x: left * scaleX,
          y: pageHeightPt - (top + h) * scaleY,
          width: w * scaleX,
          height: h * scaleY
        });
      }

      const outBytes = await pdfDoc.save();
      const outName = currentPdfName.replace(/\\.pdf$/i, '') + '_TTD.pdf';
      if (saveToDrive) {
        if (!accessToken) { alert('Silakan masuk Google Drive terlebih dahulu.'); return; }
        const folderId = extractFolderId(document.getElementById('outFolderId').value);
        if (!confirm('Simpan file "' + outName + '" ke Google Drive?')) return;
        const form = new FormData();
        const meta = { name: outName, mimeType: 'application/pdf' };
        if (folderId) meta.parents = [folderId];
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
        form.append('file', new Blob([outBytes], { type: 'application/pdf' }), outName);
        const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken },
          body: form
        });
        if (!res.ok) { alert('Gagal menyimpan ke Google Drive.'); return; }
        setStatus('Tersimpan di Google Drive: ' + outName);
      } else {
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = outName;
        a.click();
        setStatus('PDF diunduh: ' + outName);
      }
    }

    // Drag & Drop + Resize untuk kedua kotak tanda tangan
    ['boxPejabat', 'boxAnggota'].forEach(id => {
      const box = document.getElementById(id);
      box.addEventListener('pointerdown', (e) => {
        const isResize = e.target.classList.contains('resize-handle');
        const startX = e.clientX;
        const startY = e.clientY;
        const startLeft = box.offsetLeft;
        const startTop = box.offsetTop;
        const startW = box.offsetWidth;
        const startH = box.offsetHeight;
        box.setPointerCapture(e.pointerId);
        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          if (isResize) {
            box.style.width = Math.max(40, startW + dx) + 'px';
            box.style.height = Math.max(24, startH + dy) + 'px';
          } else {
            box.style.left = Math.max(0, startLeft + dx) + 'px';
            box.style.top = Math.max(0, startTop + dy) + 'px';
          }
        };
        const onUp = () => {
          box.removeEventListener('pointermove', onMove);
          box.removeEventListener('pointerup', onUp);
        };
        box.addEventListener('pointermove', onMove);
        box.addEventListener('pointerup', onUp);
      });
    });
  </script>
</body>
</html>`;
}
