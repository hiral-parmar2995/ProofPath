const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '../data/resourcesCatalog.json');
const resources = JSON.parse(fs.readFileSync(file, 'utf8'));
const write = process.argv.includes('--write');

async function check(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, {
        method,
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': 'Mozilla/5.0 (ProofPathLinkChecker)' },
      });
      if (res.ok) return { ok: true, status: res.status };
      if (method === 'GET') return { ok: false, status: res.status };
    } catch (e) {
      if (method === 'GET') return { ok: false, status: e.name };
    }
  }
}

(async () => {
  const today = new Date().toISOString().slice(0, 10);
  let failed = 0;
  for (let i = 0; i < resources.length; i += 5) {
    const batch = resources.slice(i, i + 5);
    const results = await Promise.all(batch.map((r) => check(r.url)));
    batch.forEach((r, j) => {
      const { ok, status } = results[j];
      console.log(`${ok ? 'OK  ' : 'FAIL'} ${status}  ${r.id}  ${r.url}`);
      if (!ok) failed++;
      if (write) r.verifiedAt = ok ? today : null;
    });
  }
  if (write) fs.writeFileSync(file, JSON.stringify(resources, null, 2) + '\n');
  console.log(`\n${resources.length - failed}/${resources.length} reachable${write ? ' (verifiedAt updated)' : ''}`);
  process.exit(failed ? 1 : 0);
})();