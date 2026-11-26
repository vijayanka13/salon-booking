/**
 * Proves the double-booking guard: registers N users and fires N booking
 * requests for the SAME slot at the same instant. Exactly one must get 201,
 * the rest 409.
 *
 * Usage (API running, seed done):
 *   node src/scripts/raceTest.js [date YYYY-MM-DD] [slot HH:mm] [N]
 *   e.g. node src/scripts/raceTest.js 2026-12-01 11:00 10
 */
const BASE = process.env.API_URL || 'http://localhost:5000/api';
const [date, slot = '11:00', n = '10'] = process.argv.slice(2);

async function post(path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

(async () => {
  if (!date) {
    console.error('Usage: node src/scripts/raceTest.js <YYYY-MM-DD> [HH:mm] [N]');
    process.exit(1);
  }
  const services = await (await fetch(`${BASE}/services?limit=1`)).json();
  const serviceId = services.data[0]?._id;
  if (!serviceId) throw new Error('No services found. Run npm run seed first.');

  const stamp = Date.now();
  const tokens = [];
  for (let i = 0; i < Number(n); i++) {
    const r = await post('/auth/register', {
      name: `Racer ${i}`,
      email: `racer${i}.${stamp}@test.dev`,
      password: 'Password123',
    });
    if (r.status !== 201) throw new Error(`Register failed: ${r.body.message}`);
    tokens.push(r.body.token);
  }

  console.log(`Firing ${n} simultaneous bookings for ${date} ${slot}…`);
  const results = await Promise.all(tokens.map((t) => post('/appointments', { serviceId, date, slot }, t)));

  const tally = results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  console.log('Status counts:', tally);
  console.log(tally[201] === 1 ? '✅ PASS: exactly one booking succeeded' : '❌ FAIL: expected exactly one 201');
  // Note: the register calls count toward the auth rate limit (10 failed / 15 min, successes skipped).
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
