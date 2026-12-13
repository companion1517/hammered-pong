// Hammered Pong leaderboard: one KV key holding the top scores. Not robust, on purpose.
const MAX = 100, KEY = 'board';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json', ...cors } });
const rank = (a, b) => b.pct - a.pct || a.passes - b.passes || b.sinks - a.sinks || a.t - b.t;
const PLATS = ['t45', 'av8', 'f18', 'g18', 'e2', 'c2', 'air'];
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const board = (await env.LB.get(KEY, 'json')) || [];
    if (req.method === 'GET') return json(board.slice(0, 50));
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    const last = +(await env.LB.get('rl:' + ip)) || 0;
    if (Date.now() - last < 4000) return json({ error: 'slow down' }, 429);
    let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    const name = String(b.name || '').replace(/[^\w .'\-!?#&]/g, '').trim().slice(0, 16);
    const n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
    if (!name) return json({ error: 'name' }, 400);
    const e = { name, plat: PLATS.includes(b.plat) ? b.plat : 't45', pct: n(b.pct, 0, 100), passes: n(b.passes, 1, 10), sinks: n(b.sinks, 0, 10), drinks: n(b.drinks, 0, 99), t: Date.now() };
    board.push(e); board.sort(rank); const top = board.slice(0, MAX);
    await env.LB.put(KEY, JSON.stringify(top));
    await env.LB.put('rl:' + ip, String(Date.now()), { expirationTtl: 60 });
    return json({ rank: top.indexOf(e) + 1, board: top.slice(0, 50) });
  }
};
