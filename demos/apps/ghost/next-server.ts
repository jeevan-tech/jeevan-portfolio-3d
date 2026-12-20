export const NextResponse = { json: (b: unknown, i?: ResponseInit) => new Response(JSON.stringify(b), { ...i, headers: { 'Content-Type': 'application/json' } }) };
