const crypto = require('crypto');
const { put, get, del } = require('@vercel/blob');
const L = require('./_lib');

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = new Set([
  'image/png', 'image/jpeg', 'image/webp', 'image/heic',
  'application/pdf', 'application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv', 'application/json', 'text/javascript', 'text/html', 'text/css', 'application/octet-stream', 'application/x-python', 'application/x-sh',
  'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a',
  'video/mp4', 'video/quicktime', 'video/webm'
]);
const ext = n => String(n || '').toLowerCase().split('.').pop() || 'bin';
const safeName = n => String(n || 'file').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 100) || 'file';
const fail = (code, message) => { throw L.E(code, message); };

function validSignature(type, buf) {
  if (type === 'image/png') return buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (type === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (type === 'image/webp') return buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  if (type === 'image/heic' || type === 'audio/mp4' || type === 'audio/x-m4a') return buf.subarray(4, 8).toString() === 'ftyp';
  if (type === 'application/pdf') return buf.subarray(0, 5).toString() === '%PDF-';
  if (type === 'application/zip' || type.includes('openxmlformats')) return buf[0] === 0x50 && buf[1] === 0x4b;
  if (type === 'audio/wav' || type === 'audio/x-wav') return buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WAVE';
  if (type === 'audio/mpeg') return buf.subarray(0, 3).toString() === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
  if (type.startsWith('video/')) return buf.subarray(4, 8).toString() === 'ftyp' || buf.subarray(0, 4).toString() === 'RIFF' || buf.subarray(0, 4).toString() === '\u001aE\u00df\u00a3';
  if (type.startsWith('text/') || type === 'application/json' || type.startsWith('application/x-') || type === 'application/octet-stream') return !buf.subarray(0, Math.min(buf.length, 4096)).includes(0);
  return false;
}

async function owned(id, user) {
  const r = await L.q('SELECT id,conversation_id,original_name,storage_path,blob_url,content_type,size_bytes,status FROM attachments WHERE id=$1 AND user_id=$2', [id, user.id]);
  if (!r[0]) fail(404, 'الملف غير موجود أو لا تملك صلاحية الوصول إليه');
  return r[0];
}

module.exports = L.wrap(async (req, res, b) => {
  const u = await L.need(req);
  const action = String(b.action || '');
  if (action === 'list') {
    const cid = Number(b.conversationId);
    const params = [u.id];
    let sql = 'SELECT id,conversation_id,original_name,content_type,size_bytes,status,created_at FROM attachments WHERE user_id=$1';
    if (Number.isInteger(cid) && cid > 0) { params.push(cid); sql += ' AND conversation_id=$2'; }
    sql += ' ORDER BY id DESC LIMIT 100';
    return { items: await L.q(sql, params) };
  }
  if (action === 'upload') {
    const name = safeName(b.name), type = String(b.contentType || '').toLowerCase().trim();
    const conversationId = Number(b.conversationId);
    if (!TYPES.has(type)) fail(415, 'نوع الملف غير مسموح به');
    if (!Number.isInteger(conversationId) || conversationId < 1) fail(400, 'المحادثة غير صحيحة');
    const c = await L.q('SELECT id FROM conversations WHERE id=$1 AND user_id=$2', [conversationId, u.id]);
    if (!c[0]) fail(404, 'المحادثة غير موجودة');
    const raw = String(b.data || '').replace(/^data:[^,]+,/, '');
    if (!raw || !/^[A-Za-z0-9+/=_-]+$/.test(raw)) fail(400, 'بيانات الملف غير صحيحة');
    const buf = Buffer.from(raw, 'base64');
    if (!buf.length || buf.length > MAX_BYTES) fail(413, 'حجم الملف المسموح حاليًا 3 ميجابايت لكل ملف');
    if (!validSignature(type, buf)) fail(415, 'محتوى الملف لا يطابق نوعه المعلن');
    const storagePath = `aurix/users/${u.id}/conversations/${conversationId}/${crypto.randomUUID()}-${name}`;
    let blob;
    try {
      blob = await put(storagePath, buf, { access: 'private', contentType: type, addRandomSuffix: false });
      const r = await L.q('INSERT INTO attachments(user_id,conversation_id,original_name,storage_path,blob_url,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,conversation_id,original_name,content_type,size_bytes,status,created_at', [u.id, conversationId, name, storagePath, blob.url, type, buf.length]);
      return { attachment: r[0] };
    } catch (e) {
      if (blob?.url) await del(blob.url, { access: 'private' }).catch(() => {});
      if (e && e.app) throw e;
      throw L.E(502, 'تعذر حفظ الملف في التخزين الخاص، حاول مرة أخرى');
    }
  }
  if (action === 'download') {
    const a = await owned(Number(b.id), u);
    const result = await get(a.blob_url, { access: 'private' });
    if (!result || result.statusCode !== 200 || !result.stream) fail(404, 'الملف غير متاح حاليًا');
    const reader = result.stream.getReader(); const chunks = [];
    for (;;) { const x = await reader.read(); if (x.done) break; chunks.push(Buffer.from(x.value)); }
    return { file: { id: a.id, name: a.original_name, contentType: a.content_type, data: Buffer.concat(chunks).toString('base64') } };
  }
  if (action === 'delete') {
    const a = await owned(Number(b.id), u);
    await del(a.blob_url, { access: 'private' });
    await L.q('DELETE FROM attachments WHERE id=$1 AND user_id=$2', [a.id, u.id]);
    return { deleted: true };
  }
  fail(400, 'طلب ملفات غير معروف');
});

module.exports.MAX_BYTES = MAX_BYTES;
module.exports.validSignature = validSignature;
