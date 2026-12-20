import { loadPyodide } from './py/pyodide.mjs';
const boot = (async () => {
  const py = await loadPyodide({ indexURL: new URL('./py/', import.meta.url).href });
  postMessage({ step: 'Starting the Skill Up server', p: 80 });
  py.unpackArchive(await (await fetch('./apexhire.zip')).arrayBuffer(), 'zip');
  py.runPython(`
import os, sys, json
sys.path.insert(0, os.getcwd())
# Browser Python ships without OpenSSL, so supply the one call the project needs from it.
import hashlib, hmac
if not hasattr(hashlib, 'pbkdf2_hmac'):
    def pbkdf2_hmac(name, password, salt, iterations, dklen=None):
        base, out, i = hmac.new(password, digestmod=name), b'', 1
        dklen = dklen or base.digest_size
        while len(out) < dklen:
            h = base.copy(); h.update(salt + i.to_bytes(4, 'big')); u = h.digest(); t = int.from_bytes(u, 'big')
            for _ in range(iterations - 1):
                h = base.copy(); h.update(u); u = h.digest(); t ^= int.from_bytes(u, 'big')
            out += t.to_bytes(base.digest_size, 'big'); i += 1
        return out[:dklen]
    hashlib.pbkdf2_hmac = pbkdf2_hmac
from apexhire import auth
auth.PBKDF2_ITERATIONS = 2000  # throwaway guest account that lives only in this tab
from apexhire.api import handle
from apexhire.db import init_db
DB = '/tmp/apexhire.db'
init_db(DB)
def call(method, path, body, auth):
    status, payload = handle(DB, method, path.split('?')[0], body.encode(), auth)
    return json.dumps([status, json.dumps(payload)])
`);
  postMessage({ step: 'Almost there', p: 95 });
  return py.globals.get('call');
})();
boot.then(() => postMessage({ ready: true }), (e) => postMessage({ error: String(e.message || e).split('\n').slice(-2).join(' ') }));
onmessage = async ({ data }) => { const f = await boot; const [status, payload] = JSON.parse(f(data.method, data.path, data.body, data.auth ?? undefined)); postMessage({ id: data.id, status, payload }); };
