const L = require('./_lib');

module.exports = L.wrap(async (req, res, b) => {
  const u = await L.need(req);
  const action = b.action;
  if (action === 'projects') {
    return { items: await L.q('SELECT id,name,instructions,created_at FROM projects WHERE user_id=$1 ORDER BY id DESC', [u.id]) };
  }
  if (action === 'createProject') {
    const name = String(b.name || '').trim();
    const instructions = String(b.instructions || '').trim();
    if (!name || name.length > 60) throw L.E(400, 'اكتب اسم مشروع لا يزيد عن 60 حرفًا');
    if (instructions.length > 1500) throw L.E(400, 'تعليمات المشروع طويلة جدًا');
    return { project: (await L.q('INSERT INTO projects(user_id,name,instructions) VALUES($1,$2,$3) RETURNING id,name,instructions,created_at', [u.id, name, instructions]))[0] };
  }
  if (action === 'deleteProject') {
    const id = Number(b.id);
    if (!Number.isInteger(id)) throw L.E(400, 'معرّف المشروع غير صحيح');
    await L.q('DELETE FROM chunks WHERE user_id=$1 AND project_id=$2', [u.id, id]);
    await L.q('DELETE FROM docs WHERE user_id=$1 AND project_id=$2', [u.id, id]);
    await L.q('DELETE FROM projects WHERE user_id=$1 AND id=$2', [u.id, id]);
    return {};
  }
  if (action === 'docs') {
    const project = Number(b.project);
    if (!Number.isInteger(project)) throw L.E(400, 'معرّف المشروع غير صحيح');
    const owned = await L.q('SELECT 1 FROM projects WHERE id=$1 AND user_id=$2', [project, u.id]);
    if (!owned.length) throw L.E(404, 'المشروع غير موجود');
    return { items: await L.q('SELECT id,title,size,created_at FROM docs WHERE user_id=$1 AND project_id=$2 ORDER BY id DESC', [u.id, project]) };
  }
  if (action === 'addDoc') {
    const project = Number(b.project), title = String(b.title || '').trim(), text = String(b.text || '');
    if (!Number.isInteger(project) || !title || title.length > 120) throw L.E(400, 'بيانات المستند غير صحيحة');
    if (!text.trim() || text.length > 100000) throw L.E(400, 'المستند فارغ أو يتجاوز 100 ألف حرف');
    const owned = await L.q('SELECT 1 FROM projects WHERE id=$1 AND user_id=$2', [project, u.id]);
    if (!owned.length) throw L.E(404, 'المشروع غير موجود');
    const doc = (await L.q('INSERT INTO docs(user_id,project_id,title,size) VALUES($1,$2,$3,$4) RETURNING id', [u.id, project, title, text.length]))[0];
    await L.q('INSERT INTO chunks(doc_id,user_id,project_id,body) VALUES($1,$2,$3,$4)', [doc.id, u.id, project, text]);
    return { id: doc.id };
  }
  if (action === 'deleteDoc') {
    const id = Number(b.id);
    if (!Number.isInteger(id)) throw L.E(400, 'معرّف المستند غير صحيح');
    await L.q('DELETE FROM chunks WHERE doc_id=$1 AND user_id=$2', [id, u.id]);
    await L.q('DELETE FROM docs WHERE id=$1 AND user_id=$2', [id, u.id]);
    return {};
  }
  throw L.E(400, 'طلب غير معروف');
});
