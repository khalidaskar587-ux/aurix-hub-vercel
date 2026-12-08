const L = require('./_lib');

module.exports = L.wrap(async (req, res, b) => {
  const u = await L.need(req, true);
  const action = b.action;
  if (action === 'overview') {
    const [users, generations, payments, contacts, tickets] = await Promise.all([
      L.q('SELECT id,name,email,plan,credits FROM users ORDER BY id DESC LIMIT 100'),
      L.q('SELECT count(*)::int AS c FROM generations'),
      L.q('SELECT p.id,p.ref,p.status,p.created_at,u.email,pl.name AS plan,pl.price FROM payments p JOIN users u ON u.id=p.user_id JOIN plans pl ON pl.id=p.plan_id ORDER BY p.id DESC LIMIT 100'),
      L.q('SELECT id,name,email,subject,body,status,created_at FROM contact_messages ORDER BY id DESC LIMIT 100'),
      L.q('SELECT t.id,t.subject,t.status,t.created_at,t.updated_at,u.email FROM support_tickets t JOIN users u ON u.id=t.user_id ORDER BY t.updated_at DESC LIMIT 100')
    ]);
    return { users, payments, contacts, tickets, stats: { users: users.length, generations: generations[0].c } };
  }
  if (action === 'replyTicket') {
    const id = Number(b.id), body = String(b.body || '').trim().slice(0, 5000);
    if (!Number.isInteger(id) || !body) throw L.E(400, 'بيانات الرد غير صحيحة');
    const t = (await L.q('SELECT user_id FROM support_tickets WHERE id=$1', [id]))[0];
    if (!t) throw L.E(404, 'التذكرة غير موجودة');
    await L.q('INSERT INTO support_messages(ticket_id,user_id,is_admin,body) VALUES($1,$2,true,$3)', [id, t.user_id, body]);
    await L.q("UPDATE support_tickets SET status='answered',updated_at=now() WHERE id=$1", [id]);
    return {};
  }
  if (action === 'closeTicket') {
    const id = Number(b.id); if (!Number.isInteger(id)) throw L.E(400, 'معرّف التذكرة غير صحيح');
    await L.q("UPDATE support_tickets SET status='closed',updated_at=now() WHERE id=$1", [id]); return {};
  }
  if (action === 'markContact') {
    const id = Number(b.id); if (!Number.isInteger(id)) throw L.E(400, 'معرّف الرسالة غير صحيح');
    await L.q("UPDATE contact_messages SET status='read' WHERE id=$1", [id]); return {};
  }
  if (action === 'savePlan') {
    const id = String(b.id || '').trim(), name = String(b.name || '').trim();
    const price = Number(b.price), credits = Number(b.credits);
    if (!/^[a-z0-9_-]{2,40}$/i.test(id) || !name || name.length > 60 || !Number.isInteger(price) || price < 0 || !Number.isInteger(credits) || credits < 0) throw L.E(400, 'بيانات الخطة غير صحيحة');
    await L.q('INSERT INTO plans(id,name,price,credits) VALUES($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET name=$2,price=$3,credits=$4', [id, name, price, credits]);
    return {};
  }
  if (action === 'deletePlan') {
    const id = String(b.id || '').trim();
    if (!id || id === 'free') throw L.E(400, 'لا يمكن حذف الخطة المجانية');
    const used = await L.q('SELECT 1 FROM users WHERE plan=$1 LIMIT 1', [id]);
    if (used.length) throw L.E(409, 'لا يمكن حذف خطة مستخدمة من حسابات');
    await L.q('DELETE FROM plans WHERE id=$1', [id]);
    return {};
  }
  if (action === 'review') {
    const id = Number(b.id), approve = !!b.approve;
    if (!Number.isInteger(id)) throw L.E(400, 'معرّف العملية غير صحيح');
    const p = (await L.q('SELECT user_id,plan_id,status FROM payments WHERE id=$1', [id]))[0];
    if (!p) throw L.E(404, 'طلب الدفع غير موجود');
    if (p.status !== 'pending') throw L.E(409, 'تمت مراجعة الطلب مسبقًا');
    if (approve) {
      const plan = (await L.q('SELECT credits FROM plans WHERE id=$1', [p.plan_id]))[0];
      if (!plan) throw L.E(404, 'الخطة غير موجودة');
      await L.q("UPDATE payments SET status='ok' WHERE id=$1", [id]);
      await L.q('UPDATE users SET plan=$1,credits=credits+$2 WHERE id=$3', [p.plan_id, plan.credits, p.user_id]);
    } else await L.q("UPDATE payments SET status='rejected' WHERE id=$1", [id]);
    return {};
  }
  throw L.E(400, 'طلب غير معروف');
});
