// Password hashing (scrypt with a random salt). Passwords themselves are never stored.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
const run = (pw, salt) => new Promise((ok, no) => scrypt(pw.normalize('NFKC'), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 80 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export const auth = {
  async hash(pw) { const salt = randomBytes(16); return `${salt.toString('base64')}.${(await run(pw, salt)).toString('base64')}`; },
  async verify(pw, stored) { const [salt, key] = String(stored).split('.').map(x => Buffer.from(x, 'base64')); return key?.length === 32 && timingSafeEqual(await run(pw, salt), key); },
};
