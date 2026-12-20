/* ==========================================================================
   CameraDocsManager — تصوير وحفظ الوصايا والمستندات بالكاميرا محلياً
   يدعم الكاميرا الخلفية capture="environment" + getUserMedia + رفع ملف
   تدوير 90° + قص بسيط (4 منزلقات) + تحسين التباين + IndexedDB مع بديل LocalStorage
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CameraDocsManager = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const DB_NAME = 'mirath_docs_db';
  const STORE_NAME = 'documents';
  const DB_VERSION = 1;
  const LS_KEY = 'mirath_docs_fallback_v1';

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB غير مدعوم'));
    }
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('فشل فتح IndexedDB'));
      } catch (err) {
        reject(err);
      }
    });
    return dbPromise;
  }

  function lsLoad() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function lsSave(items) {
    localStorage.setItem(LS_KEY, JSON.stringify(items));
  }

  async function listDocs() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(rows);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return lsLoad().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
  }

  async function saveDoc(doc) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(doc);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return { storage: 'IndexedDB' };
    } catch (_) {
      const items = lsLoad().filter((i) => i.id !== doc.id);
      items.unshift(doc);
      // Keep size manageable in fallback localStorage
      lsSave(items.slice(0, 6));
      return { storage: 'LocalStorage' };
    }
  }

  async function deleteDoc(id) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      lsSave(lsLoad().filter((i) => i.id !== id));
    }
  }

  function createController(opts) {
    opts = opts || {};
    const onDocsChange = typeof opts.onDocsChange === 'function' ? opts.onDocsChange : () => {};

    const cameraInput = document.getElementById('docCameraInput');
    const fileInput = document.getElementById('docFileInput');
    const dropZone = document.getElementById('docDropZone');
    const liveCamBtn = document.getElementById('docLiveCamBtn');
    const liveCamWrap = document.getElementById('docLiveCamWrap');
    const liveVideo = document.getElementById('docLiveVideo');
    const snapBtn = document.getElementById('docSnapBtn');
    const closeCamBtn = document.getElementById('docCloseCamBtn');

    const editorWrap = document.getElementById('docEditorWrap');
    const canvas = document.getElementById('docEditorCanvas');
    const docTitleInput = document.getElementById('docTitleInput');
    const docNoteInput = document.getElementById('docNoteInput');
    const rotLeftBtn = document.getElementById('docRotateLeftBtn');
    const rotRightBtn = document.getElementById('docRotateRightBtn');
    const enhanceBtn = document.getElementById('docEnhanceBtn');
    const applyCropBtn = document.getElementById('docApplyCropBtn');
    const resetEditBtn = document.getElementById('docResetEditBtn');
    const saveDocBtn = document.getElementById('docSaveBtn');
    const discardEditBtn = document.getElementById('docDiscardBtn');

    const cropTop = document.getElementById('cropTop');
    const cropBottom = document.getElementById('cropBottom');
    const cropRight = document.getElementById('cropRight');
    const cropLeft = document.getElementById('cropLeft');

    const statusEl = document.getElementById('docStatusMsg');
    const galleryEl = document.getElementById('docGallery');
    const modalEl = document.getElementById('docPreviewModal');
    const modalImg = document.getElementById('docModalImg');
    const modalTitle = document.getElementById('docModalTitle');
    const modalClose = document.getElementById('docModalClose');

    let stream = null;
    let originalImg = null;
    let workingImg = null;
    let rotationDeg = 0;
    let enhanced = false;

    function setStatus(msg, isError) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = 'doc-status ' + (isError ? 'is-error' : 'is-ok');
      statusEl.hidden = !msg;
    }

    function stopStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (liveVideo) liveVideo.srcObject = null;
      if (liveCamWrap) liveCamWrap.hidden = true;
    }

    function resetCropSliders() {
      if (cropTop) cropTop.value = 0;
      if (cropBottom) cropBottom.value = 0;
      if (cropRight) cropRight.value = 0;
      if (cropLeft) cropLeft.value = 0;
    }

    function getCropPercents() {
      const top = Number(cropTop ? cropTop.value : 0) / 100;
      const bottom = Number(cropBottom ? cropBottom.value : 0) / 100;
      const right = Number(cropRight ? cropRight.value : 0) / 100;
      const left = Number(cropLeft ? cropLeft.value : 0) / 100;
      return { top, bottom, right, left };
    }

    function renderCanvas(showCropOverlay) {
      if (!canvas || !workingImg) return;
      const ctx = canvas.getContext('2d');
      const maxDim = 1400;
      let sw = workingImg.naturalWidth || workingImg.width;
      let sh = workingImg.naturalHeight || workingImg.height;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      sw = Math.round(sw * scale);
      sh = Math.round(sh * scale);

      const rotated = Math.abs(rotationDeg % 180) === 90;
      canvas.width = rotated ? sh : sw;
      canvas.height = rotated ? sw : sh;

      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      if (enhanced) {
        ctx.filter = 'contrast(1.22) brightness(1.06) grayscale(0.25)';
      } else {
        ctx.filter = 'none';
      }
      ctx.drawImage(workingImg, -sw / 2, -sh / 2, sw, sh);
      ctx.restore();

      if (showCropOverlay) {
        const c = getCropPercents();
        if (c.top > 0 || c.bottom > 0 || c.right > 0 || c.left > 0) {
          const x = canvas.width * c.left;
          const y = canvas.height * c.top;
          const w = Math.max(10, canvas.width * (1 - c.left - c.right));
          const h = Math.max(10, canvas.height * (1 - c.top - c.bottom));
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(0, 0, canvas.width, y);
          ctx.fillRect(0, y + h, canvas.width, canvas.height - (y + h));
          ctx.fillRect(0, y, x, h);
          ctx.fillRect(x + w, y, canvas.width - (x + w), h);
          ctx.strokeStyle = '#f3d67a';
          ctx.lineWidth = Math.max(2, canvas.width / 250);
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(x, y, w, h);
          ctx.restore();
        }
      }
    }

    function loadDataUrlIntoEditor(dataUrl, suggestedTitle) {
      const img = new Image();
      img.onload = () => {
        originalImg = img;
        workingImg = img;
        rotationDeg = 0;
        enhanced = false;
        if (enhanceBtn) enhanceBtn.classList.remove('active');
        resetCropSliders();
        if (docTitleInput) {
          docTitleInput.value = suggestedTitle || ('مستند / وصية ' + new Date().toLocaleDateString('ar-EG'));
        }
        if (editorWrap) editorWrap.hidden = false;
        renderCanvas(true);
        setStatus('تم تحميل الصورة للمعاينة. يمكنك التدوير أو القص أو تحسين التباين ثم الحفظ محلياً.', false);
      };
      img.onerror = () => setStatus('تعذر قراءة الصورة. يرجى اختيار ملف صورة صالح (JPG / PNG / WebP).', true);
      img.src = dataUrl;
    }

    function handleFile(file) {
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        setStatus('يرجى اختيار ملف صورة (JPG / PNG / WebP).', true);
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const cleanName = (file.name || '').replace(/\.[^.]+$/, '') || 'مستند مصوّر';
        loadDataUrlIntoEditor(e.target.result, cleanName);
      };
      reader.readAsDataURL(file);
    }

    function applyCrop() {
      if (!workingImg || !canvas) return;
      const c = getCropPercents();
      if (c.top + c.bottom >= 0.85 || c.left + c.right >= 0.85) {
        setStatus('نسبة القص كبيرة جداً. يرجى تقليل منزلقات القص.', true);
        return;
      }
      // First render un-overlayed canvas
      renderCanvas(false);
      const sx = Math.round(canvas.width * c.left);
      const sy = Math.round(canvas.height * c.top);
      const sw = Math.max(20, Math.round(canvas.width * (1 - c.left - c.right)));
      const sh = Math.max(20, Math.round(canvas.height * (1 - c.top - c.bottom)));

      const out = document.createElement('canvas');
      out.width = sw;
      out.height = sh;
      out.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const croppedUrl = out.toDataURL('image/jpeg', 0.9);
      const nextImg = new Image();
      nextImg.onload = () => {
        workingImg = nextImg;
        rotationDeg = 0;
        enhanced = false;
        if (enhanceBtn) enhanceBtn.classList.remove('active');
        resetCropSliders();
        renderCanvas(true);
        setStatus('تم تطبيق القص بنجاح. اضغط «حفظ المستند محلياً» للاحتفاظ به.', false);
      };
      nextImg.src = croppedUrl;
    }

    async function saveCurrentDoc() {
      if (!workingImg || !canvas) return;
      renderCanvas(false);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
      const title = (docTitleInput && docTitleInput.value.trim()) || 'وصية / مستند محفوظ';
      const note = (docNoteInput && docNoteInput.value.trim()) || '';
      const doc = {
        id: 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        title,
        note,
        dataUrl,
        sizeKB: Math.round((dataUrl.length * 0.75) / 1024),
        createdAt: Date.now()
      };
      const res = await saveDoc(doc);
      if (editorWrap) editorWrap.hidden = true;
      workingImg = null;
      originalImg = null;
      if (docNoteInput) docNoteInput.value = '';
      if (cameraInput) cameraInput.value = '';
      if (fileInput) fileInput.value = '';
      setStatus('تم حفظ المستند بأمان على جهازك فقط (' + res.storage + '). لا تُرفع أي صور لخوادم خارجية.', false);
      await refreshGallery();
    }

    function escapeHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    async function refreshGallery() {
      if (!galleryEl) return;
      const docs = await listDocs();
      onDocsChange(docs);
      if (!docs.length) {
        galleryEl.innerHTML = '<div class="doc-empty">لا توجد مستندات محفوظة محلياً حتى الآن. استخدم زر «تصوير وصية / مستند بالكاميرا» أو «رفع ملف من الجهاز».</div>';
        return;
      }
      galleryEl.innerHTML = docs.map((d) => {
        const dt = new Date(d.createdAt || Date.now()).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
        return (
          '<article class="doc-card">' +
            '<button type="button" class="doc-thumb-btn" data-doc-preview="' + escapeHtml(d.id) + '" aria-label="معاينة ' + escapeHtml(d.title) + '">' +
              '<img src="' + d.dataUrl + '" alt="' + escapeHtml(d.title) + '" loading="lazy">' +
            '</button>' +
            '<div class="doc-card-body">' +
              '<h4>' + escapeHtml(d.title) + '</h4>' +
              '<p class="doc-meta">' + escapeHtml(dt) + ' • ' + (d.sizeKB || 0) + ' KB</p>' +
              (d.note ? '<p class="doc-note">' + escapeHtml(d.note) + '</p>' : '') +
              '<div class="doc-card-actions">' +
                '<a class="btn btn-sm btn-outline" href="' + d.dataUrl + '" download="' + escapeHtml(d.title.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, '_')) + '.jpg">تنزيل</a>' +
                '<button type="button" class="btn btn-sm btn-danger-outline" data-doc-delete="' + escapeHtml(d.id) + '">حذف</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('');

      galleryEl.querySelectorAll('[data-doc-preview]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-doc-preview');
          const item = docs.find((x) => x.id === id);
          if (item && modalEl && modalImg) {
            modalImg.src = item.dataUrl;
            if (modalTitle) modalTitle.textContent = item.title;
            modalEl.hidden = false;
          }
        });
      });

      galleryEl.querySelectorAll('[data-doc-delete]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-doc-delete');
          if (confirm('هل تريد حذف هذا المستند من الأرشيف المحلي نهائياً؟')) {
            await deleteDoc(id);
            await refreshGallery();
            setStatus('تم حذف المستند من الأرشيف المحلي.', false);
          }
        });
      });
    }

    // Bind events
    if (cameraInput) {
      cameraInput.addEventListener('change', (e) => handleFile(e.target.files && e.target.files[0]));
    }
    if (fileInput) {
      fileInput.addEventListener('change', (e) => handleFile(e.target.files && e.target.files[0]));
    }
    if (dropZone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropZone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropZone.classList.remove('is-dragover');
        });
      });
      dropZone.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        handleFile(f);
      });
    }

    if (liveCamBtn) {
      liveCamBtn.addEventListener('click', async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setStatus('متصفحك لا يدعم فتح الكاميرا المباشرة هنا؛ استخدم زر «تصوير وصية / مستند بالكاميرا» أو «رفع ملف من الجهاز».', true);
          return;
        }
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false
          });
          if (liveVideo) liveVideo.srcObject = stream;
          if (liveCamWrap) liveCamWrap.hidden = false;
          setStatus('الكاميرا جاهزة — وجّهها نحو الوثيقة ثم اضغط «التقاط الصورة».', false);
        } catch (err) {
          setStatus('تعذر تشغيل الكاميرا المباشرة (ربما لا توجد كاميرا أو رُفض الإذن). يمكنك رفع صورة من الجهاز كبديل.', true);
        }
      });
    }

    if (snapBtn) {
      snapBtn.addEventListener('click', () => {
        if (!liveVideo || !liveVideo.videoWidth) return;
        const temp = document.createElement('canvas');
        temp.width = liveVideo.videoWidth;
        temp.height = liveVideo.videoHeight;
        temp.getContext('2d').drawImage(liveVideo, 0, 0);
        const url = temp.toDataURL('image/jpeg', 0.9);
        stopStream();
        loadDataUrlIntoEditor(url, 'لقطة وصية ' + new Date().toLocaleDateString('ar-EG'));
      });
    }

    if (closeCamBtn) {
      closeCamBtn.addEventListener('click', stopStream);
    }

    if (rotLeftBtn) {
      rotLeftBtn.addEventListener('click', () => {
        rotationDeg = (rotationDeg - 90) % 360;
        renderCanvas(true);
      });
    }
    if (rotRightBtn) {
      rotRightBtn.addEventListener('click', () => {
        rotationDeg = (rotationDeg + 90) % 360;
        renderCanvas(true);
      });
    }
    if (enhanceBtn) {
      enhanceBtn.addEventListener('click', () => {
        enhanced = !enhanced;
        enhanceBtn.classList.toggle('active', enhanced);
        renderCanvas(true);
      });
    }
    [cropTop, cropBottom, cropRight, cropLeft].forEach((sl) => {
      if (sl) sl.addEventListener('input', () => renderCanvas(true));
    });
    if (applyCropBtn) applyCropBtn.addEventListener('click', applyCrop);
    if (resetEditBtn) {
      resetEditBtn.addEventListener('click', () => {
        if (!originalImg) return;
        workingImg = originalImg;
        rotationDeg = 0;
        enhanced = false;
        if (enhanceBtn) enhanceBtn.classList.remove('active');
        resetCropSliders();
        renderCanvas(true);
        setStatus('تمت استعادة الصورة الأصلية.', false);
      });
    }
    if (saveDocBtn) saveDocBtn.addEventListener('click', saveCurrentDoc);
    if (discardEditBtn) {
      discardEditBtn.addEventListener('click', () => {
        if (editorWrap) editorWrap.hidden = true;
        workingImg = null;
        originalImg = null;
        if (cameraInput) cameraInput.value = '';
        if (fileInput) fileInput.value = '';
        setStatus('', false);
      });
    }
    if (modalClose && modalEl) {
      modalClose.addEventListener('click', () => { modalEl.hidden = true; });
      modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) modalEl.hidden = true;
      });
    }

    refreshGallery();
    return { refreshGallery, listDocs };
  }

  return {
    listDocs,
    saveDoc,
    deleteDoc,
    createController
  };
});
