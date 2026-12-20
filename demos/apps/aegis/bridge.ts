// The FastAPI service's behaviour, replayed in the browser. Responses were recorded from the real API;
// state changes and the SHA-256 audit chain follow services/api/app/core and /routes.
import rec from './recorded.json';
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const t: any = clone(rec.telemetry), recA: any = rec;
const streams = new Set<any>();
const now = () => new Date().toISOString();
let tip: string = t.meta_ai_agents.at(-1)?.entry_hash ?? '0'.repeat(64);
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const publish = (type: string, data: unknown) => streams.forEach((s) => s.emit(type, { type, timestamp: now(), data }));
async function append(entry: any) { const prev = tip; tip = await sha(prev + JSON.stringify(entry)); t.kpis.audit_entries_count++; return { prev, hash: tip }; }
function recount() {
  const open = t.incidents.filter((i: any) => i.status === 'OPEN').length, deg = t.partners.filter((p: any) => p.status !== 'healthy').length, q = t.meta_ai_agents.filter((a: any) => a.verdict === 'QUARANTINED').length;
  Object.assign(t.kpis, { open_incidents_count: open, degraded_partners_count: deg, quarantined_agents_count: q, autonomous_mttr_sec: open ? 2.6 : 1.2 });
  const L = Object.fromEntries(t.layers.map((l: any) => [l.id, l]));
  L.L2.status = q ? 'degraded' : 'healthy'; L.L2.metrics.quarantined_ai = String(q);
  L.L3.status = open ? 'critical' : deg ? 'degraded' : 'healthy';
  Object.assign(L.L3.metrics, { active_rails: `${12 - deg}/12 Healthy`, degraded_nodes: String(deg), open_incidents: String(open) });
  L.L4.metrics.audit_entries = String(t.kpis.audit_entries_count);
}
const find = (id: string) => t.incidents.find((i: any) => i.id === id);
async function route(path: string, body: any) {
  let m;
  if (path === '/telemetry') return clone(t);
  if (path === '/partners/probe') {
    const list = t.partners.filter((p: any) => body.partner_id === 'all' || p.id === body.partner_id);
    const results = list.map((p: any) => { p.latency_ms = Math.max(4, Math.round(p.latency_ms + (Math.random() - 0.5) * 8)); p.updated_at = now(); return { partner_id: p.id, name: p.name, latency_ms: p.latency_ms, mtls_verified: true, checksum_ok: p.status === 'healthy', status: p.status, circuit_state: p.circuit_state }; });
    publish('PROBE_COMPLETED', { probed: results.length }); return { probed_count: results.length, results, executed_at: now() };
  }
  if (path === '/chaos/inject') {
    const i = (body.incident_id ? [body.incident_id] : ['INC-9041', 'INC-9042', 'INC-9044', 'INC-9043']).map(find).find((x: any) => x?.status === 'RESOLVED') ?? find(body.incident_id ?? 'INC-9041');
    i.status = 'OPEN'; i.resolved_at = null;
    const p = t.partners.find((x: any) => x.id === (i.partner_id ?? 'swift-gpi'));
    Object.assign(p, { status: 'degraded', circuit_state: 'HALF-OPEN', latency_ms: Math.max(p.latency_ms, 185), active_alert: `Chaos Fault Active (${i.id}): ${i.title}`, updated_at: now() });
    if (i.id === 'INC-9044') { const a = t.meta_ai_agents.find((x: any) => x.agent_id === 'agent-gl-classifier'); if (a) { const h = await append(a.proposed_payload); Object.assign(a, { verdict: 'QUARANTINED', prev_state_hash: h.prev, entry_hash: h.hash, rollback_executed_at: null }); } }
    recount(); const e = { incident_id: i.id, severity: i.severity, title: i.title, partner_id: p.id, circuit_state: p.circuit_state }; publish('FAULT_INJECTED', e); return e;
  }
  if ((m = path.match(/^\/incidents\/([^/]+)\/remediate$/))) {
    const i = find(m[1]); i.status = 'RESOLVED'; i.resolved_at = now();
    const p = t.partners.find((x: any) => x.id === i.partner_id), after = recA.afterRemediate.partners.find((x: any) => x.id === i.partner_id);
    if (p && after) Object.assign(p, after, { updated_at: now() });
    const h = await append({ remediate: i.id, at: now() }); recount(); publish('INCIDENT_REMEDIATED', { incident_id: i.id });
    return { ...recA.remediate[i.id], audit_entry_hash: h.hash };
  }
  if ((m = path.match(/^\/incidents\/([^/]+)\/execute-sql$/))) return { ...recA.sql[m[1]], execution_ms: +(0.4 + Math.random()).toFixed(2) };
  if ((m = path.match(/^\/meta-ai\/rollback\/(.+)$/))) {
    const id = decodeURIComponent(m[1]), a = t.meta_ai_agents.find((x: any) => x.agent_id === id), t0 = performance.now();
    const h = await append({ rollback: id, at: now() }); Object.assign(a, { verdict: 'ROLLED_BACK', rollback_executed_at: now(), prev_state_hash: h.prev, entry_hash: h.hash });
    const ms = +(performance.now() - t0).toFixed(2) || 0.1, r = recA.rollback[id]; recount(); publish('ROLLBACK_EXECUTED', { agent_id: id });
    return { ...r, rollback_latency_ms: ms, message: String(r.message).replace(/[\d.]+ms/, `${ms}ms`), audit_entry_hash: h.hash, prev_state_hash: h.prev };
  }
  if (path === '/deflect') return recA.deflect[body.scenario];
  return null;
}
const real = window.fetch.bind(window);
window.fetch = async (input: any, init?: RequestInit) => {
  const url = String(input?.url ?? input), k = url.indexOf('/__aegis/api/v1'); if (k < 0) return real(input, init);
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 180));
  const out = await route(url.slice(k + 15), init?.body ? JSON.parse(String(init.body)) : {});
  return new Response(JSON.stringify(out ?? { detail: 'Not found' }), { status: out ? 200 : 404, headers: { 'Content-Type': 'application/json' } });
};
(window as any).EventSource = class extends EventTarget {
  onopen: any; onerror: any; timer: any;
  constructor() { super(); streams.add(this); setTimeout(() => { this.onopen?.(); this.emit('CONNECTED', { type: 'CONNECTED', timestamp: now() }); }, 200); this.timer = setInterval(() => this.emit('HEARTBEAT', { type: 'HEARTBEAT', timestamp: now() }), 12000); }
  emit(type: string, data: unknown) { this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) })); }
  close() { clearInterval(this.timer); streams.delete(this); }
};
