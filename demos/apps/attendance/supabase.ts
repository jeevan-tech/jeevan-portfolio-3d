// A small in-memory stand-in for the Supabase client, covering the calls the project's API routes make. Everyone in it is invented.
type Row = Record<string, any>;
const H = 36e5, now = Date.now(), id = () => crypto.randomUUID(), iso = (t: number) => new Date(t).toISOString();
export const MANAGER = 'maya.rao@example.com', EMPLOYEE = 'arjun.mehta@example.com';
const SHIFTS: Record<string, [number, string, string]> = { 'Morning Shift': [5.5, '05:30', '13:30'], 'General Shift': [9, '09:00', '18:00'], 'Afternoon Shift': [13.5, '13:30', '22:30'], 'Night Shift': [21.5, '21:30', '05:30'] };
const people: [string, string, string][] = [['Arjun Mehta', 'Atlas', 'General Shift'], ['Lena Fischer', 'Atlas', 'Morning Shift'], ['Tomas Silva', 'Harbor', 'General Shift'], ['Aiko Tanaka', 'Harbor', 'Morning Shift'], ['Noah Bennett', 'Helpdesk', 'Afternoon Shift'], ['Zara Ali', 'Helpdesk', 'General Shift'], ['Ines Duarte', 'Answers', 'Night Shift'], ['Owen Clarke', 'Answers', 'Morning Shift'], ['Priya Nair', 'Atlas', 'Afternoon Shift']];
const mail = (n: string) => n.toLowerCase().replace(' ', '.') + '@example.com';
const users: Row[] = [{ id: id(), Title: 'Maya Rao', UserEmail: MANAGER, ManagerEmail: 'board@example.com', ProjectName: 'Atlas', Shift: 'General Shift', ShiftChangeRequest: null, Password: 'demo', current_streak: 21, inventory: [] },
  ...people.map(([Title, ProjectName, Shift], i) => ({ id: id(), Title, UserEmail: mail(Title), ManagerEmail: MANAGER, ProjectName, Shift, Password: 'demo', current_streak: i ? (i * 5) % 17 : 12, inventory: i ? [] : ['late_pass', 'friday_pass', 'remote_day'], last_redemption: null,
    ShiftChangeRequest: i === 3 ? { RequestedShift: 'General Shift', Comments: 'Evening classes start next month.', Status: 'Pending' } : null }))];
const day0 = new Date(); day0.setHours(0, 0, 0, 0);
const logs: Row[] = [];
people.forEach(([name, , shift], i) => { for (let d = i ? 0 : 2; d < 13; d++) {
  const base = new Date(day0); base.setDate(base.getDate() - d); if ((d && [0, 6].includes(base.getDay())) || (i * 7 + d * 3) % 11 === 10) continue;
  const office = (i * 3 + d) % 4 !== 0, start = d ? +base + (SHIFTS[shift][0] + ((i * 13 + d * 7) % 5) / 12) * H : Math.max(+day0 + 6e4 * i, now - (1 + i * 0.35) * H), auto = d > 0 && (i + d) % 9 === 8, end = d ? start + (auto ? 11 : 8 + ((i + d) % 4) / 4) * H : 0;
  if (end > now) continue;
  logs.push({ id: id(), UserEmail: mail(name), EmployeeName: name, ManagerEmail: MANAGER, LocationStatus: office ? 'Corporate Network' : 'External Network', IPAddress: office ? '198.51.100.' + (20 + i) : '203.0.113.' + (40 + i), CheckInTime: iso(start), CheckOutTime: d ? iso(end) : null, ManagerComment: i === 4 && d === 1 ? 'Covered the late handover, thank you.' : '', ValidShift: d > 0 && !auto, scheduled_shift: { start: SHIFTS[shift][1], end: SHIFTS[shift][2] }, is_auto_checked_out: auto, last_active_ping: iso(d ? end : now - 6e5), external_approval_status: office ? 'N/A' : d > 2 ? 'Approved' : 'Pending', SelfieIn: null, SelfieOut: null });
} });
const ago = (h: number) => iso(now - h * H), faqTeams = ['Helpdesk', 'Answers'];
const analytics: Row[] = ['Atlas', 'Harbor', 'Helpdesk', 'Answers'].map((project_name, k) => {
  const faq = faqTeams.includes(project_name);
  const total_volume = [5, 4, 3, 2, 1, 0].map((m, j) => { const dt = new Date(day0.getFullYear(), day0.getMonth() - m, 1), n = 90 + k * 34 + ((j * 29 + k * 17) % 41), pc = Math.round(n * (0.56 + k * 0.045 + j * 0.03)), esc = Math.round((n - pc) * 0.45), cs = Math.round(n * 0.3), ds = Math.round(n * (0.06 - j * 0.006));
    return { month: dt.toLocaleString('en', { month: 'short', year: 'numeric' }), total_bugs: faq ? 0 : n, total_faqs: faq ? n : 0, pc_handled: pc, dev_handled: n - pc, escalated: esc, routed: esc, pc_handled_pct: pc / n, dev_routed_pct: esc / n, dev_handled_pct: (n - pc) / n, ...(faq ? { csat: cs, dsat: ds, csat_pct: cs / (cs + ds) } : {}) }; });
  const sum = (f: string) => total_volume.reduce((a: number, r: any) => a + r[f], 0);
  return { id: id(), project_name, uploaded_at: ago(30 + k), total_volume, taxonomy: [{ name: 'PC Handled', value: sum('pc_handled') }, { name: 'Dev Handled', value: sum('dev_handled') }], defects: total_volume.map((r) => ({ name: r.month, date: r.month, month: r.month, bugs: r.total_bugs || r.total_faqs, resolutions: r.pc_handled, employee: 'All' })), escalation_categories: [],
    escalated_bugs_list: faq ? [] : [['Login loop after password reset', 'Needs a change to the session service'], ['Report export times out', 'Query plan needs an index'], ['Wrong totals in weekly email', 'Timezone bug in the scheduler']].map(([bug_type, reason], i) => ({ bug_id: String(4100 + k * 100 + i), bug_type, reason, doc_link: 'Yes', training: i === 1 ? 'Yes' : 'No' })) };
});
const ticket = (i: number, who: string, product_sector: string, custom_category: string, type: string, count: number, h: number) => ({ id: id(), Title: 'SYSTEM TICKET STORE', UserEmail: `SYSTEM_TICKET_FAQ-${1000 + i}`, ManagerEmail: 'SYSTEM', ProjectName: 'SYSTEM_TICKET', Shift: '', ShiftChangeRequest: { ticket_id: `FAQ-${1000 + i}`, assigned_agent_id: mail(who), agent_name: who, product_sector, type, custom_category, action_taken: i % 3 ? 'Handled by PC (Resolved)' : 'Escalated to Dev Team', count, note: '', status: 'Active', created_at: ago(h) } });
users.push(ticket(1, 'Arjun Mehta', 'Atlas', 'UI Freeze', 'Bug', 3, 0.3), ticket(2, 'Lena Fischer', 'Atlas', 'Billing Glitch', 'Bug', 2, 0.6), ticket(3, 'Zara Ali', 'Helpdesk', 'Auth-Token-Refresh', 'FAQ', 6, 0.4), ticket(4, 'Tomas Silva', 'Harbor', 'UI Freeze', 'Bug', 4, 0.9), ticket(5, 'Owen Clarke', 'Answers', 'Billing Glitch', 'FAQ', 5, 26), ticket(6, 'Aiko Tanaka', 'Harbor', 'Auth-Token-Refresh', 'Bug', 1, 50));
const db: Record<string, Row[]> = { users, logs, project_analytics: analytics, redemptions: [],
  tasks: [['Arjun Mehta', 'Atlas', 'Write the handover note for the export bug', 'Pending', 3], ['Arjun Mehta', 'Atlas', 'Review Lena’s runbook', 'Completed', 30], ['Zara Ali', 'Helpdesk', 'Merge the duplicate login questions', 'Pending', 8], ['Tomas Silva', 'Harbor', 'Test the new report index', 'Pending', 20]].map(([n, p, Title, Status, h]: any) => ({ id: id(), AssigneeEmail: mail(n), ManagerEmail: MANAGER, ProductFilter: p, Title, Status, CreatedAt: ago(h) })),
  notifications: [{ id: id(), UserEmail: EMPLOYEE, Message: 'New Task Assigned: "Write the handover note for the export bug"', IsRead: false, CreatedAt: ago(3) }],
  qna: [['Lena Fischer', 'Is the Harbor release still on for Thursday?', 5], ['Maya Rao', 'Yes, at 14:00. Please finish the handover notes first.', 4.6], ['Zara Ali', 'Helpdesk is ready on our side.', 2]].map(([n, Message, h]: any) => ({ id: id(), SenderEmail: mail(n), SenderName: n, Message, CreatedAt: ago(h) })) };
/** Demo control: pretend the open shift started earlier. */
export const skipHours = (email: string, h: number) => { const l = db.logs.find((x) => x.UserEmail === email && !x.CheckOutTime); if (l) l.CheckInTime = iso(+new Date(l.CheckInTime) - h * H); return !!l; };
class Query {
  private f: ((r: Row) => boolean)[] = []; private o?: [string, boolean]; private n = Infinity; private one = false; private op = 'select'; private body: any;
  constructor(private t: string) { db[t] ??= []; }
  select() { return this; } insert(b: any) { this.op = 'insert'; this.body = b; return this; } update(b: any) { this.op = 'update'; this.body = b; return this; } delete() { this.op = 'delete'; return this; }
  eq(k: string, v: any) { this.f.push((r) => r[k] === v); return this; } gte(k: string, v: any) { this.f.push((r) => r[k] >= v); return this; } lte(k: string, v: any) { this.f.push((r) => r[k] <= v); return this; }
  like(k: string, v: string, fl = '') { const re = new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', fl); this.f.push((r) => re.test(r[k] ?? '')); return this; } ilike(k: string, v: string) { return this.like(k, v, 'i'); }
  order(k: string, o?: { ascending?: boolean }) { this.o = [k, o?.ascending !== false]; return this; } limit(n: number) { this.n = n; return this; } single() { this.one = true; return this; }
  private run() {
    const T = db[this.t]; let rows: Row[];
    if (this.op === 'insert') { rows = [this.body].flat().map((b: Row) => ({ id: id(), CreatedAt: iso(Date.now()), uploaded_at: iso(Date.now()), ...(this.t === 'tasks' ? { Status: 'Pending' } : {}), ...b })); T.push(...rows); }
    else { rows = T.filter((r) => this.f.every((g) => g(r))); if (this.op === 'update') rows.forEach((r) => Object.assign(r, this.body)); if (this.op === 'delete') db[this.t] = T.filter((r) => !rows.includes(r)); }
    if (this.o) { const [k, up] = this.o; rows = [...rows].sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (up ? 1 : -1)); }
    const data = structuredClone(rows.slice(0, this.n)); return { data: this.one ? data[0] ?? null : data, error: null };
  }
  then(ok: any, no?: any) { return Promise.resolve().then(() => this.run()).then(ok, no); }
}
export const supabase = { from: (t: string) => new Query(t) };
