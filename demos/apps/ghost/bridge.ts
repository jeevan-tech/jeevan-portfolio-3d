// Runs Ghost Market's own API routes in the page, against the in-memory store the project ships.
// Gemini is the one thing that cannot run here, so a scripted swarm answers in its place.
import { GET as list } from '@/app/api/simulations/route';
import { GET as detail } from '@/app/api/simulations/[id]/route';
import { GET as live } from '@/app/api/simulations/[id]/live/route';
import { POST as trigger } from '@/app/api/trigger/route';

const VOICES: Record<string, { s: string; steps: [string, string, string?][]; say: string }> = {
  Maya: { s: 'BOUNCED', steps: [['READ', 'On {h}. Is there a free or student plan? I have thirty dollars a month, total.'], ['SCROLL_DOWN', 'Still hunting for a price. Nothing above the fold.'], ['BOUNCE', 'If they hide the number, I assume I cannot afford it.']], say: 'I scrolled three screens on {h} and never saw a price. That is a no from me.' },
  Robert: { s: 'CONVERTED', steps: [['READ', 'Checking {h} for SOC 2, GDPR and an SLA before anything else.'], ['CLICK', 'Security page. Good, this is where I decide.', 'Security'], ['BUY', 'Enough here to take to procurement. Booking a call.']], say: 'Maya, at my level a missing price is normal. What I need is a contract and an SLA, and I found a path to both.' },
  Sofia: { s: 'BOUNCED', steps: [['READ', 'Looking for hidden fees on {h}.'], ['CLICK', 'Pricing, please.', 'Pricing'], ['BOUNCE', 'Too many conditions next to the number. I have been burned before.']], say: 'Robert, you have a procurement team. I have me. Show the total or lose me.' },
  Daniel: { s: 'TIMED_OUT', steps: [['READ', 'Skipping the hero on {h}. Where are the docs?'], ['CLICK', 'Opening the docs.', 'Docs'], ['READ', 'Reading the API reference. I will finish this tonight, not now.']], say: 'The docs are the real landing page. I got lost in them, in a good way, and ran out of time.' },
  Carol: { s: 'BOUNCED', steps: [['READ', 'Ten seconds. What does {h} do for my margin?'], ['BOUNCE', 'A slogan is not an answer. Closing the tab.']], say: 'I gave it ten seconds. Lead with one number I can repeat in a board meeting.' },
  Leo: { s: 'CONVERTED', steps: [['READ', 'Ooh, that button is very clickable.'], ['CLICK', 'Get started. No notes.', 'Get started'], ['BUY', 'Done. What did I buy? We will find out.']], say: 'I bought it. Carol, live a little.' },
  Beverly: { s: 'BOUNCED', steps: [['READ', 'I do not know half of these words.'], ['SCROLL_DOWN', 'Looking for a phone number or a chat.'], ['BOUNCE', 'Nobody to ask, so I will not risk it.']], say: 'Could somebody explain in plain words what it is? I would have stayed for a chat button.' },
  Alex: { s: 'TIMED_OUT', steps: [['READ', 'Who is behind {h}? Checking the about page.'], ['CLICK', 'About.', 'About'], ['READ', 'Names and dates look real. I still want one independent source.']], say: 'I could not disprove anything on {h}, which from me is close to praise.' },
  Aisha: { s: 'CONVERTED', steps: [['READ', 'Type scale is consistent, spacing is calm. Promising.'], ['SCROLL_DOWN', 'Contrast passes and the call to action is where I expect it.'], ['BUY', 'A team that cares about the page cares about the product.']], say: 'Beverly has a point about the wording, but the hierarchy on {h} is well made.' },
  Sam: { s: 'BOUNCED', steps: [['READ', 'Starting with the FAQ, then the blog, then reviews.'], ['CLICK', 'Opening the FAQ.', 'FAQ'], ['BOUNCE', 'My two questions are not answered. Back to the comparison sheet.']], say: 'I read everything. Two open questions is two too many before I pay.' },
};
const real = window.fetch.bind(window), req = (u: string, i?: RequestInit) => new Request(new URL(u, location.origin), i);
function gemini(prompt: string) {
  const url = prompt.match(/website: (\S+?)\.?\n/)?.[1] ?? 'the site', n = +(prompt.match(/swarm of (\d+) agents/)?.[1] ?? 10);
  if (!/CRO Simulator/.test(prompt)) throw new Error('use the built-in personas'); // route.ts falls back to its own cast
  let h = url; try { h = new URL(url).hostname.replace('www.', ''); } catch { /* keep as typed */ }
  const f = (s: string) => s.replaceAll('{h}', h), E = Object.entries(VOICES);
  const conversions = Math.round(n * 0.3), bounces = Math.round(n * 0.5);
  return JSON.stringify({ conversions, bounces, timed_out: n - conversions - bounces,
    outcomes: E.map(([name, v]) => ({ name, status: v.s, steps: v.steps.map(([action, t, target]) => ({ thought: f(t), action, target: target ?? '' })) })),
    debate: E.map(([name, v]) => ({ name, message: f(v.say) })),
    report: `## Executive Summary\n${n} ghost consumers visited ${h}. ${conversions} converted, ${bounces} bounced and ${n - conversions - bounces} ran out of time.\n\n## Key Friction Points\n1. **Price is hard to find** — budget personas left before seeing a number.\n2. **The first ten seconds** — the executive persona never learned what the product does.\n3. **Nobody to ask** — less technical visitors wanted a chat or a phone number.\n\n## Priority Recommendations\n1. **Put pricing in the main navigation.**\n2. **Open with one measurable outcome.**\n3. **Add a plain-language summary and a contact route.**\n\nThis in-browser demo uses a scripted swarm. The full project drives real browsers with Gemini.` });
}
window.fetch = async (input: any, init?: RequestInit) => {
  const url = String(input?.url ?? input);
  if (url.includes('generativelanguage.googleapis.com')) {
    try { return Response.json({ candidates: [{ content: { parts: [{ text: gemini(JSON.parse(String(init?.body)).contents[0].parts[0].text) }] } }] }); } catch { return new Response('stand-in', { status: 503 }); }
  }
  const m = url.match(/^\/api\/simulations(?:\/(\d+))?(\/live)?/);
  if (m) return m[1] ? (m[2] ? live : detail)(req(url), { params: Promise.resolve({ id: m[1] }) }) : list();
  if (url.startsWith('/api/trigger')) return trigger(req(url, init));
  return real(input, init);
};
