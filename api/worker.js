// 竹间光影 · 勘误服务：收来访者的勘误，存进 D1；给作者的审核页；给 AI 助手的管理接口。
import REVIEW from './review.html';

const ORIGINS = new Set([
  'https://haowengu-hub.github.io',
  'https://zhujian-museum.guihw24.workers.dev',
  'http://127.0.0.1:8768', 'http://localhost:8768',
  'http://127.0.0.1:8811', 'http://localhost:8811',
]);
const FIELDS = ['name', 'era', 'cat', 'mus', 'excavationLocation', 'culture', 'craft', 'color'];
const STATUS = ['new', 'notified', 'accepted', 'rejected'];

let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS reports(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      obj_key TEXT, obj_name TEXT, obj_img TEXT,
      changes TEXT, note TEXT, evidence TEXT,
      who TEXT, pub INTEGER DEFAULT 0, contact TEXT,
      ip TEXT, page TEXT,
      status TEXT DEFAULT 'new',
      ai_opinion TEXT, ai_reason TEXT, notified_at TEXT,
      decided_at TEXT, decided_by TEXT, final TEXT, decision_note TEXT,
      applied_at TEXT)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS reports_status ON reports(status)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS shots(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS shots_report ON shots(report_id)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)`),
  ]);
  ready = true;
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

function cors(req) {
  const o = req.headers.get('Origin');
  const h = { 'Vary': 'Origin' };
  if (o && ORIGINS.has(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type,X-KW-Key';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
const json = (req, data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req), ...extra },
});
const clip = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');

function cleanChanges(c) {
  if (!c || typeof c !== 'object') return {};
  const out = {};
  for (const f of FIELDS) {
    const v = c[f];
    if (!v || typeof v !== 'object') continue;
    if (f === 'craft') {
      const arr = x => (Array.isArray(x) ? x.map(t => clip(String(t), 20)).filter(Boolean).slice(0, 12) : []);
      const from = arr(v.from), to = arr(v.to);
      if (JSON.stringify(from) !== JSON.stringify(to)) out[f] = { from, to };
    } else if (f === 'color') {
      const arr = x => (Array.isArray(x) ? x.slice(0, 8).map(t => ({
        hex: /^#[0-9a-fA-F]{6}$/.test(t && t.hex) ? t.hex.toLowerCase() : '',
        cn: clip(String((t && t.cn) || ''), 12),
        s: Math.max(0, Math.min(1, +((t && t.s) || 0))) || 0,
      })).filter(t => t.hex) : []);
      const from = arr(v.from), to = arr(v.to);
      if (JSON.stringify(from.map(t => t.hex)) !== JSON.stringify(to.map(t => t.hex))) out[f] = { from, to };
    } else {
      const from = clip(String(v.from ?? ''), 200), to = clip(String(v.to ?? ''), 200);
      if (to !== from) out[f] = { from, to };
    }
  }
  return out;
}

async function isAdmin(req, env) {
  const k = req.headers.get('X-KW-Key') || '';
  return !!k && !!env.ADMIN_HASH && (await sha(k)) === env.ADMIN_HASH;
}

async function api(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (!env.DB) return json(req, { error: '勘误服务暂时不可用' }, 503);
  await init(env.DB);
  const db = env.DB, p = url.pathname;

  // —— 来访者送出勘误 ——
  if (p === '/api/report' && req.method === 'POST') {
    let b;
    try { b = await req.json(); } catch { return json(req, { error: '格式不对' }, 400); }
    if (b.hp) return json(req, { ok: true });                     // 隐藏输入框被填了：机器提交，假装收下
    const changes = cleanChanges(b.changes);
    const note = clip(b.note, 2000), evidence = clip(b.evidence, 1000);
    if (!Object.keys(changes).length && !note) return json(req, { error: '还没有改动' }, 400);
    const ip = await sha((req.headers.get('CF-Connecting-IP') || '') + '|' + (env.ADMIN_HASH || '').slice(0, 16));
    const since = new Date(Date.now() - 864e5).toISOString();
    const n = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE ip=? AND created_at>?').bind(ip, since).first('n');
    if (n >= 20) return json(req, { error: '今天送出的勘误已经很多了，明天再来吧' }, 429);
    const who = clip(b.who, 30);
    // 依据照片：前端已压到 560KB 以内，这里只收 base64 图，最多三张、合计 1.5MB
    let budget = 1_500_000;
    const shots = (Array.isArray(b.shots) ? b.shots : [])
      .filter(s => typeof s === 'string' && s.length <= 600_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s))
      .slice(0, 3).filter(s => (budget -= s.length) >= 0);
    const now = new Date().toISOString();
    const ins = await db.prepare(`INSERT INTO reports(created_at,obj_key,obj_name,obj_img,changes,note,evidence,who,pub,contact,ip,page)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
      now, clip(b.key, 40), clip(b.name, 80), clip(b.img, 40),
      JSON.stringify(changes), note, evidence, who, who && b.pub ? 1 : 0, clip(b.contact, 120), ip, clip(b.page, 200),
    ).run();
    const rid = ins.meta && ins.meta.last_row_id;
    if (rid && shots.length) await db.batch(shots.map(s =>
      db.prepare('INSERT INTO shots(report_id,data,created_at) VALUES(?,?,?)').bind(rid, s, now)));
    return json(req, { ok: true });
  }

  // —— 勘误致谢页 ——
  if (p === '/api/thanks' && req.method === 'GET') {
    const rows = (await db.prepare(`SELECT who,pub,obj_name,decided_at FROM reports WHERE status='accepted' ORDER BY decided_at`).all()).results;
    const people = new Map(); let anon = 0;
    for (const r of rows) {
      if (r.pub && r.who) {
        const x = people.get(r.who) || { name: r.who, items: [], first: r.decided_at };
        if (r.obj_name && !x.items.includes(r.obj_name)) x.items.push(r.obj_name);
        people.set(r.who, x);
      } else anon++;
    }
    return json(req, { people: [...people.values()], anon, total: rows.length }, 200, { 'Cache-Control': 'public, max-age=300' });
  }

  // —— 以下只给作者和 AI 助手 ——
  if (p.startsWith('/api/admin/')) {
    if (!(await isAdmin(req, env))) return json(req, { error: '密码不对' }, 401);
    if (p === '/api/admin/reports' && req.method === 'GET') {
      const st = (url.searchParams.get('status') || '').split(',').filter(s => STATUS.includes(s));
      const q = st.length
        ? db.prepare(`SELECT * FROM reports WHERE status IN (${st.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 500`).bind(...st)
        : db.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT 500');
      const nshot = new Map((await db.prepare('SELECT report_id, COUNT(*) AS n FROM shots GROUP BY report_id').all())
        .results.map(r => [r.report_id, r.n]));
      const rows = (await q.all()).results.map(r => ({ ...r, changes: JSON.parse(r.changes || '{}'), final: r.final ? JSON.parse(r.final) : null, nshot: nshot.get(r.id) || 0 }));
      return json(req, { reports: rows });
    }
    if (p === '/api/admin/update' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      const id = +b.id; if (!id) return json(req, { error: '缺 id' }, 400);
      const set = [], val = [];
      const put = (k, v) => { set.push(k + '=?'); val.push(v); };
      if (b.status !== undefined) { if (!STATUS.includes(b.status)) return json(req, { error: '状态不对' }, 400); put('status', b.status); }
      for (const k of ['ai_opinion', 'ai_reason', 'notified_at', 'decided_at', 'decided_by', 'decision_note', 'applied_at'])
        if (b[k] !== undefined) put(k, b[k] === null ? null : clip(String(b[k]), 4000));
      if (b.final !== undefined) put('final', b.final === null ? null : JSON.stringify(cleanChanges(b.final)));
      if (b.pub !== undefined) put('pub', b.pub ? 1 : 0);
      if (!set.length) return json(req, { error: '没有要改的' }, 400);
      await db.prepare(`UPDATE reports SET ${set.join(',')} WHERE id=?`).bind(...val, id).run();
      return json(req, { ok: true });
    }
    // 只数一下待处理有几条、最新的是第几号，给审核页轮询用，不必每次拉全表
    if (p === '/api/admin/count' && req.method === 'GET') {
      const r = await db.prepare(`SELECT COUNT(*) AS todo, MAX(id) AS maxid FROM reports WHERE status IN ('new','notified')`).first();
      return json(req, { todo: r.todo || 0, maxid: r.maxid || 0 });
    }

    // 照片单独取，不然审核列表每次要拖好几兆
    if (p === '/api/admin/shots' && req.method === 'GET') {
      const id = +url.searchParams.get('id');
      if (!id) return json(req, { error: '缺 id' }, 400);
      const rows = (await db.prepare('SELECT data FROM shots WHERE report_id=? ORDER BY id').bind(id).all()).results;
      return json(req, { shots: rows.map(r => r.data) });
    }
    if (p === '/api/admin/meta') {
      if (req.method === 'GET') return json(req, { meta: Object.fromEntries((await db.prepare('SELECT k,v FROM meta').all()).results.map(r => [r.k, r.v])) });
      const b = await req.json().catch(() => ({}));
      if (!b.k) return json(req, { error: '缺 k' }, 400);
      await db.prepare('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(clip(b.k, 60), clip(String(b.v ?? ''), 4000)).run();
      return json(req, { ok: true });
    }
  }
  return json(req, { error: '没有这个接口' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { return json(req, { error: '服务出错了，请稍后再试' }, 500); }
    }
    if (url.pathname === '/review' || url.pathname === '/review/')
      return new Response(REVIEW, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    return env.ASSETS.fetch(req);
  },
};
