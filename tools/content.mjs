// Encrypts / decrypts the protected display texts (content.enc.js).
// The texts never live in this public repo in plain form; only the access code opens them.
//   node tools/content.mjs decrypt <code> > content.json     (edit the JSON)
//   node tools/content.mjs encrypt <code> content.json        (writes content.enc.js, delete the JSON)
// Format: base64(salt 16 | iv 12 | AES-GCM ciphertext), key = PBKDF2-SHA256(code, salt, 200000).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ITER = 200000;
const OUT = fileURLToPath(new URL('../content.enc.js', import.meta.url));
const norm = (c) => c.trim().toLowerCase();
const { subtle } = globalThis.crypto;

async function key(code, salt) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const [cmd, code, file] = process.argv.slice(2);
if (!code || !['encrypt', 'decrypt'].includes(cmd)) { console.error('usage: node tools/content.mjs encrypt <code> <file.json> | decrypt <code>'); process.exit(1); }

if (cmd === 'encrypt') {
  const json = JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, await key(code, salt), new TextEncoder().encode(json)));
  const all = Buffer.concat([salt, iv, ct]).toString('base64');
  writeFileSync(OUT, `// Protected display texts, encrypted with the access code. See tools/content.mjs.\nexport const ITER = ${ITER};\nexport default '${all}';\n`);
  console.error('wrote content.enc.js');
} else {
  const b64 = readFileSync(OUT, 'utf8').match(/default '([^']+)'/)[1];
  const all = Buffer.from(b64, 'base64');
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(16, 28) }, await key(code, all.subarray(0, 16)), all.subarray(28));
  console.log(JSON.stringify(JSON.parse(new TextDecoder().decode(pt)), null, 1));
}
