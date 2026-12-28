// 在浏览器里读课件。原文件只存在你自己的设备上，服务器只收到文字。
import { unzipSync, strFromU8 } from './vendor/fflate.mjs';
const V = new URL('./vendor/', import.meta.url).href;

let pdfjs;
const loadPdfjs = async () => {
  if (!pdfjs) { pdfjs = await import('./vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.mjs'; }
  return pdfjs;
};
export async function openPdf(buf) {
  const lib = await loadPdfjs();
  return lib.getDocument({ data: new Uint8Array(buf.slice(0)), cMapUrl: V + 'cmaps/', cMapPacked: true, standardFontDataUrl: V + 'standard_fonts/', isEvalSupported: false }).promise;
}
async function pdfPages(buf, tick) {
  const doc = await openPdf(buf), out = [];
  if (doc.numPages > 200) throw new Error('一份课件最多 200 页，请拆开上传');
  for (let i = 1; i <= doc.numPages; i++) {
    tick(i, doc.numPages);
    const c = await (await doc.getPage(i)).getTextContent();
    let s = '';
    for (const it of c.items) s += it.str + (it.hasEOL ? '\n' : '');
    out.push({ text: s.replace(/\n{3,}/g, '\n\n').trim() });
  }
  return out;
}
function pptxPages(buf) {
  let size = 0;
  const z = unzipSync(new Uint8Array(buf), { filter: f => /^ppt\/(slides\/slide\d+\.xml|slides\/_rels\/.*|presentation\.xml|_rels\/presentation\.xml\.rels)$/.test(f.name) && (size += f.originalSize) < 80e6 });
  const xml = n => new DOMParser().parseFromString(strFromU8(z[n]), 'application/xml');
  if (!z['ppt/presentation.xml']) throw new Error('这个文件不是有效的 PPTX');
  const rel = {};
  for (const r of xml('ppt/_rels/presentation.xml.rels').getElementsByTagName('Relationship')) rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(ppt\/)?/, 'ppt/');
  return [...xml('ppt/presentation.xml').getElementsByTagName('p:sldId')].map(s => rel[s.getAttribute('r:id')]).filter(n => z[n]).map(n => ({
    text: [...xml(n).getElementsByTagName('a:p')].map(p => [...p.getElementsByTagName('a:t')].map(t => t.textContent).join('')).filter(Boolean).join('\n'),
  }));
}
export async function readSlides(file, tick = () => {}) {
  if (file.size > 60 * 1024 * 1024) throw new Error('文件超过 60 MB，请压缩后再上传');
  const buf = await file.arrayBuffer(), name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    try { return { pages: await pdfPages(buf, tick), pdf: buf }; }
    catch (e) { throw e.name === 'PasswordException' ? new Error('这份 PDF 有密码，请先去掉密码') : e.name === 'InvalidPDFException' ? new Error('这个 PDF 打不开，文件可能已损坏') : e; }
  }
  if (name.endsWith('.pptx')) { try { return { pages: pptxPages(buf) }; } catch { throw new Error('这个 PPTX 打不开，请另存为 PDF 再上传'); } }
  throw new Error('只支持 PDF 和 PPTX。旧的 .ppt 请先另存为 PPTX。');
}

// 照片缩小后再上传，省流量也省钱
export async function readPhoto(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('这张图片打不开，请换成 JPG 或 PNG'); }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

const db = () => new Promise((ok, no) => { const r = indexedDB.open('uniuu', 1); r.onupgradeneeded = () => r.result.createObjectStore('pdf'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { try { const d = await db(); return await new Promise((ok, no) => { const q = f(d.transaction('pdf', mode).objectStore('pdf')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch { return null; } };
export const pdfStore = { put: (id, buf) => tx('readwrite', s => s.put(buf, id)), get: id => tx('readonly', s => s.get(id)), del: id => tx('readwrite', s => s.delete(id)), clear: () => tx('readwrite', s => s.clear()) };
