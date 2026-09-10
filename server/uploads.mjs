import Busboy from 'busboy';
import { createWriteStream, unlinkSync } from 'node:fs';
import { extname } from 'node:path';

const DEFAULT_MIME = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
  rar: 'application/x-rar-compressed',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogg: 'video/ogg',
  mov: 'video/quicktime',
};

function buildTmpName(prefix, rand) {
  return `${prefix}-${rand}.tmp`;
}

function extAllowed(ext, allow) {
  if (!allow) return true;
  if (allow instanceof Set) return allow.has(ext);
  return Object.prototype.hasOwnProperty.call(allow, ext);
}

function mimeFor(ext, mimeForExt) {
  if (mimeForExt) return mimeForExt(ext);
  return DEFAULT_MIME[ext];
}

export function parseMultipart(req, opts) {
  return new Promise((resolve, reject) => {
    const ct = req.headers['content-type'] || '';
    if (!ct.toLowerCase().includes('multipart/form-data')) {
      return reject(new Error('يجب إرسال البيانات بصيغة multipart/form-data'));
    }
    let busboy;
    try {
      busboy = Busboy({
        headers: req.headers,
        limits: {
          fileSize: opts.maxFileSize ?? 60 * 1024 * 1024,
          files: opts.maxFiles ?? 1,
          fields: opts.maxFields ?? 50,
        },
      });
    } catch (e) {
      return reject(e);
    }
    const fields = {};
    const files = [];
    const writeDone = [];
    let finished = false;
    const fail = (msg) => {
      if (finished) return;
      finished = true;
      for (const f of files) {
        try { unlinkSync(f.tmpPath); } catch {}
      }
      reject(new Error(msg));
    };
    busboy.on('field', (name, val) => { fields[name] = val; });
    busboy.on('file', (fieldName, stream, info) => {
      const originalName = info.filename || 'file';
      const ext = (extname(originalName) || '').toLowerCase().replace(/^\./, '');
      if (!extAllowed(ext, opts.allowExt)) {
        stream.resume();
        return fail(opts.typeErrorMsg ?? 'نوع الملف غير مسموح');
      }
      const rand = Math.random().toString(16).slice(2, 10) + Date.now().toString(16);
      const tmpName = buildTmpName(opts.tmpPrefix || 'tmp', rand);
      const tmpPath = `${opts.tmpDir}/${tmpName}`;
      const mime = mimeFor(ext, opts.mimeForExt) ?? 'application/octet-stream';
      const fileEntry = { fieldName, originalName, ext, tmpPath, mime };
      files.push(fileEntry);
      const w = createWriteStream(tmpPath);
      let size = 0;
      const max = opts.maxFileSize ?? Infinity;
      stream.on('data', (c) => {
        size += c.length;
        if (size > max) {
          w.destroy();
          stream.resume();
          return fail(opts.sizeErrorMsg ?? 'الملف يتجاوز الحد المسموح');
        }
        w.write(c);
      });
      stream.on('limit', () => {
        w.destroy();
        stream.resume();
        fail(opts.sizeErrorMsg ?? 'الملف يتجاوز الحد المسموح');
      });
      stream.on('error', () => {
        w.destroy();
        fail('خطأ في قراءة الملف');
      });
      writeDone.push(new Promise((res) => { w.on('finish', () => res()); w.on('error', () => res()); }));
    });
    busboy.on('close', async () => {
      if (finished) return;
      finished = true;
      try {
        await Promise.all(writeDone);
      } catch (e) {
        return fail(e.message || 'تعذر كتابة الملف');
      }
      resolve({ fields, files });
    });
    busboy.on('error', (e) => fail(e.message || 'خطأ في المعالجة'));
    req.pipe(busboy);
  });
}
