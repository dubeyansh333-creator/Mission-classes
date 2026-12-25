const { getState, saveState, hash, uid, superToken, teacherToken, studentToken, send, readBody, SUPER_ADMIN_PASSWORD } = require('./_db');

function normPhone(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
function publicStudent(s) { return { id: s.id, name: s.name, standard: s.standard, monthlyFee: s.monthlyFee, phone: s.phone, code: s.code, joined: s.joined }; }
function publicTeacher(t) { return { id: t.id, name: t.name, username: t.username }; }

function staffRole(state, token) {
  if (token && SUPER_ADMIN_PASSWORD && token === superToken()) return { role: 'super' };
  const t = state.teachers.find(x => teacherToken(x) === token);
  if (t) return { role: 'teacher', teacher: t };
  return null;
}
function studentFromToken(state, token) {
  return state.students.find(x => studentToken(x) === token) || null;
}

function feeSummary(state, student) {
  const months = {};
  state.fees.filter(f => f.studentId === student.id).forEach(f => {
    months[f.month] = (months[f.month] || 0) + Number(f.amount || 0);
  });
  return months;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const body = await readBody(req);
    const action = body.action || '';
    const token = (req.headers && (req.headers['x-token'] || req.headers['X-Token'])) || body.token || '';
    const state = await getState();
    const save = () => saveState(state);

    // ---------- Logins ----------
    if (action === 'superLogin') {
      if (!SUPER_ADMIN_PASSWORD) return send(res, 500, { error: 'SUPER_ADMIN_PASSWORD is not set in Vercel Environment Variables.' });
      if (String(body.password || '') !== SUPER_ADMIN_PASSWORD) return send(res, 401, { error: 'Wrong password.' });
      return send(res, 200, { token: superToken(), role: 'super' });
    }
    if (action === 'teacherLogin') {
      const t = state.teachers.find(x => x.username.toLowerCase() === String(body.username || '').trim().toLowerCase());
      if (!t || t.passHash !== hash('mc-pass:' + String(body.password || ''))) return send(res, 401, { error: 'Wrong username or password.' });
      return send(res, 200, { token: teacherToken(t), role: 'teacher', teacher: publicTeacher(t) });
    }
    if (action === 'studentLogin') {
      const phone = normPhone(body.phone);
      const pin = String(body.pin || '');
      if (phone.length !== 10 || !pin) return send(res, 400, { error: 'Enter phone number and security PIN.' });
      const att = state.attempts[phone] || { count: 0, lockUntil: 0 };
      if (att.lockUntil && Date.now() < att.lockUntil) {
        const mins = Math.ceil((att.lockUntil - Date.now()) / 60000);
        return send(res, 429, { error: 'Too many wrong PIN tries. Try again after ' + mins + ' minute(s).' });
      }
      const onNumber = state.students.filter(s => normPhone(s.phone) === phone);
      const matches = onNumber.filter(s => s.pinHash === hash('mc-pin:' + pin));
      if (!matches.length) {
        att.count = (att.count || 0) + 1;
        if (att.count >= 5) { att.lockUntil = Date.now() + 15 * 60000; att.count = 0; }
        state.attempts[phone] = att; await save();
        return send(res, 401, { error: 'Wrong phone number or PIN.' });
      }
      delete state.attempts[phone]; await save();
      return send(res, 200, {
        choose: matches.length > 1,
        profiles: matches.map(s => ({ ...publicStudent(s), token: studentToken(s) }))
      });
    }

    // ---------- Student actions ----------
    const me = studentFromToken(state, token);
    if (action === 'studentData') {
      if (!me) return send(res, 401, { error: 'Please login again.' });
      const profiles = state.students.filter(s => normPhone(s.phone) === normPhone(me.phone))
        .map(s => ({ id: s.id, name: s.name, standard: s.standard, samePin: s.pinHash === me.pinHash, current: s.id === me.id }));
      return send(res, 200, {
        student: publicStudent(me), profiles,
        feeMonths: feeSummary(state, me),
        feePayments: state.fees.filter(f => f.studentId === me.id),
        notices: state.notices, media: state.media,
        attendance: state.attendance[me.id] || {},
        results: state.results.filter(r => r.studentId === me.id),
        leaves: state.leaves.filter(l => l.studentId === me.id)
      });
    }
    if (action === 'switchProfile') {
      if (!me) return send(res, 401, { error: 'Please login again.' });
      const target = state.students.find(s => s.id === body.studentId && normPhone(s.phone) === normPhone(me.phone));
      if (!target) return send(res, 404, { error: 'Profile not found on this number.' });
      if (target.pinHash !== me.pinHash && target.pinHash !== hash('mc-pin:' + String(body.pin || ''))) {
        return send(res, 401, { error: 'Enter the security PIN of that profile.', needPin: true });
      }
      return send(res, 200, { token: studentToken(target), student: publicStudent(target) });
    }
    if (action === 'submitLeave') {
      if (!me) return send(res, 401, { error: 'Please login again.' });
      const text = String(body.text || '').trim();
      if (!text) return send(res, 400, { error: 'Write your leave application.' });
      state.leaves.unshift({ id: uid(), studentId: me.id, text, date: new Date().toISOString() });
      await save();
      return send(res, 200, { ok: true });
    }

    // ---------- Staff actions ----------
    const staff = staffRole(state, token);
    if (!staff) return send(res, 401, { error: 'Please login again.' });

    if (action === 'staffData') {
      return send(res, 200, {
        role: staff.role,
        teachers: state.teachers.map(publicTeacher),
        students: state.students.map(publicStudent),
        fees: state.fees, notices: state.notices, attendance: state.attendance,
        media: state.media, leaves: state.leaves, results: state.results
      });
    }
    if (action === 'addTeacher' || action === 'deleteTeacher') {
      if (staff.role !== 'super') return send(res, 403, { error: 'Only Super Admin can add or remove teachers.' });
      if (action === 'addTeacher') {
        const name = String(body.name || '').trim(), username = String(body.username || '').trim(), password = String(body.password || '');
        if (!name || !username || !password) return send(res, 400, { error: 'Fill teacher name, username and password.' });
        if (state.teachers.some(t => t.username.toLowerCase() === username.toLowerCase())) return send(res, 400, { error: 'This username is already used.' });
        state.teachers.push({ id: uid(), name, username, passHash: hash('mc-pass:' + password) });
      } else {
        state.teachers = state.teachers.filter(t => t.id !== body.teacherId);
      }
      await save();
      return send(res, 200, { ok: true, teachers: state.teachers.map(publicTeacher) });
    }
    if (action === 'addStudent') {
      const name = String(body.name || '').trim(), standard = String(body.standard || '').trim();
      const phone = normPhone(body.phone), pin = String(body.pin || '').trim();
      const monthlyFee = Number(body.monthlyFee || 0);
      if (!name || !standard || phone.length !== 10 || !pin || !(monthlyFee > 0)) {
        return send(res, 400, { error: 'Fill name, standard, monthly fee, 10-digit phone number and security PIN.' });
      }
      let code;
      do { code = 'MC-' + Math.random().toString(36).slice(2, 7).toUpperCase(); }
      while (state.students.some(s => s.code === code));
      const s = { id: uid(), name, standard, monthlyFee, phone, pinHash: hash('mc-pin:' + pin), code, joined: new Date().toISOString() };
      state.students.push(s); await save();
      return send(res, 200, { ok: true, student: publicStudent(s) });
    }
    if (action === 'editStudent') {
      const s = state.students.find(x => x.id === body.studentId);
      if (!s) return send(res, 404, { error: 'Student not found.' });
      if (body.name) s.name = String(body.name).trim();
      if (body.standard) s.standard = String(body.standard).trim();
      if (body.monthlyFee) s.monthlyFee = Number(body.monthlyFee);
      if (body.phone) s.phone = normPhone(body.phone);
      if (body.pin) s.pinHash = hash('mc-pin:' + String(body.pin).trim());
      await save();
      return send(res, 200, { ok: true, student: publicStudent(s) });
    }
    if (action === 'deleteStudent') {
      const id = body.studentId;
      state.students = state.students.filter(s => s.id !== id);
      state.fees = state.fees.filter(f => f.studentId !== id);
      state.results = state.results.filter(r => r.studentId !== id);
      state.leaves = state.leaves.filter(l => l.studentId !== id);
      delete state.attendance[id];
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'recordFee') {
      const s = state.students.find(x => x.id === body.studentId);
      if (!s) return send(res, 404, { error: 'Student not found.' });
      const month = String(body.month || '');
      if (!/^\d{4}-\d{2}$/.test(month)) return send(res, 400, { error: 'Choose month and year.' });
      const paid = feeSummary(state, s)[month] || 0;
      const remaining = s.monthlyFee - paid;
      if (remaining <= 0) return send(res, 400, { error: 'This month fee is already fully paid.' });
      let amount = body.amount === '' || body.amount == null ? remaining : Number(body.amount);
      if (!(amount > 0)) return send(res, 400, { error: 'Enter a correct amount.' });
      if (amount > remaining) return send(res, 400, { error: 'Only ₹' + remaining + ' is remaining for this month.' });
      const payment = { id: uid(), studentId: s.id, month, amount, date: new Date().toISOString() };
      state.fees.push(payment); await save();
      const nowPaid = paid + amount;
      return send(res, 200, { ok: true, payment, paid: nowPaid, remaining: s.monthlyFee - nowPaid, status: nowPaid >= s.monthlyFee ? 'paid' : 'partial' });
    }
    if (action === 'undoFee') {
      state.fees = state.fees.filter(f => f.id !== body.paymentId);
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'sendNotice') {
      const title = String(body.title || '').trim(), text = String(body.text || '').trim();
      if (!text) return send(res, 400, { error: 'Write the notice.' });
      state.notices.unshift({ id: uid(), title, text, date: new Date().toISOString(), by: staff.role === 'super' ? 'Super Admin' : staff.teacher.name });
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'deleteNotice') {
      state.notices = state.notices.filter(n => n.id !== body.noticeId);
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'markAttendance') {
      const s = state.students.find(x => x.id === body.studentId);
      if (!s) return send(res, 404, { error: 'Student not found.' });
      const date = String(body.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { error: 'Choose a date.' });
      if (!state.attendance[s.id]) state.attendance[s.id] = {};
      if (body.status === 'P' || body.status === 'A') state.attendance[s.id][date] = body.status;
      else delete state.attendance[s.id][date];
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'addMedia') {
      const src = String(body.src || '');
      if (!src) return send(res, 400, { error: 'Choose a photo or video.' });
      if (src.length > 4000000) return send(res, 400, { error: 'File is too big. Use a smaller photo or a video link.' });
      state.media.unshift({ id: uid(), type: body.type === 'video' ? 'video' : 'photo', src, caption: String(body.caption || ''), date: new Date().toISOString() });
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'deleteMedia') {
      state.media = state.media.filter(m => m.id !== body.mediaId);
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'deleteLeave') {
      state.leaves = state.leaves.filter(l => l.id !== body.leaveId);
      await save();
      return send(res, 200, { ok: true });
    }
    if (action === 'addResult') {
      const s = state.students.find(x => x.id === body.studentId);
      if (!s) return send(res, 404, { error: 'Student not found.' });
      const marks = Number(body.marks), total = Number(body.total);
      if (!String(body.subject || '').trim() || !(total > 0) || marks < 0 || marks > total) {
        return send(res, 400, { error: 'Fill subject and correct marks (marks cannot be more than total).' });
      }
      const photo = String(body.photo || '');
      if (photo.length > 4000000) return send(res, 400, { error: 'Photo is too big. Use a smaller photo.' });
      const r = { id: uid(), studentId: s.id, subject: String(body.subject).trim(), test: String(body.test || '').trim(), marks, total, date: String(body.date || ''), remark: String(body.remark || ''), photo };
      state.results.unshift(r); await save();
      return send(res, 200, { ok: true, result: r });
    }
    if (action === 'deleteResult') {
      state.results = state.results.filter(r => r.id !== body.resultId);
      await save();
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { error: 'Unknown action.' });
  } catch (e) {
    return send(res, 500, { error: String(e && e.message || e) });
  }
};
