import { createRequire } from 'node:module';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { basic } from '../cards/basic';
import { validateDeck } from '../engine/deck';
import { count, grant, pack, rule, tier, type Stock } from '../econ/packs';
import { COPY_LIMIT } from '../econ/economy';
import { hasCard } from '../engine/cards';

type Profile = { stock: Stock; deck: string[]; dust: number; packs: number; today: number; day: string };
export const day = (now = Date.now()) => new Date(now + 7 * 3600000).toISOString().slice(0, 10);
const token = () => randomBytes(32).toString('base64url');
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
function derive(value: string, salt = token()) {
  return new Promise<string>((resolve, reject) =>
    scrypt(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 ** 2 }, (err, key) =>
      err ? reject(err) : resolve(salt + '.' + key.toString('hex')),
    ),
  );
}
function check(ok: unknown, message = 'Invalid request'): asserts ok {
  if (!ok) throw new Error(message);
}
export function owned(p: Profile, deck: string[]) {
  check(
    Array.isArray(deck) && deck.length === 43 && deck.every((id) => typeof id === 'string' && hasCard(id)),
    'Choose 40 cards plus 3 traps',
  );
  const errors = validateDeck(deck);
  check(!errors.length, errors.join(', '));
  for (const [id, n] of Object.entries(count(deck))) check(p.stock[id] >= n, 'Missing copies of ' + id);
}
export class Accounts {
  db: import('node:sqlite').DatabaseSync;
  busy = 0;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, pass TEXT, recovery TEXT, profile TEXT);
  CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, name TEXT REFERENCES users ON DELETE CASCADE, expiry INTEGER);
  CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY, until INTEGER, n INTEGER);
  CREATE TABLE IF NOT EXISTS paid(id TEXT PRIMARY KEY, pair TEXT, day TEXT);`);
  }
  limit(key: string, max: number, ms: number) {
    const now = Date.now();
    this.db.prepare('DELETE FROM limits WHERE until<=?').run(now);
    const r = this.db
      .prepare('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n')
      .get(digest(key), now + ms)!;
    check(Number(r.n) <= max, 'Too many attempts. Try later.');
  }
  identity(cookie = '') {
    const id = cookie.match(/(?:^|; *)siege=([\w-]+)/)?.[1];
    return id
      ? (this.db.prepare('SELECT name FROM sessions WHERE id=? AND expiry>?').get(digest(id), Date.now())?.name as
          string | undefined)
      : undefined;
  }
  profile(name: string) {
    const row = this.db.prepare('SELECT profile FROM users WHERE name=?').get(name);
    check(row, 'Sign in first');
    const p = JSON.parse(String(row.profile)) as Profile;
    if (p.day !== day()) {
      p.today = 0;
      p.day = day();
    }
    return p;
  }
  save(name: string, p: Profile) {
    this.db.prepare('UPDATE users SET profile=? WHERE name=?').run(JSON.stringify(p), name);
  }
  reward(id: string, names: string[], winner: number) {
    check(names.length === 1 || (names.length === 2 && names[0] !== names[1]));
    const pair = names.length === 2 ? [...names].sort().join('/') : '';
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const today = day();
      if (pair)
        check(
          Number(this.db.prepare('SELECT count(*) n FROM paid WHERE pair=? AND day=?').get(pair, today)!.n) < 2,
          'Daily pairing limit',
        );
      check(
        this.db.prepare('INSERT OR IGNORE INTO paid VALUES(?,?,?)').run(id, pair, today).changes,
        'Already claimed',
      );
      const amounts = names.map((name, i) => {
        const p = this.profile(name),
          n = Math.min(10 - p.today, i === winner ? 3 : 1);
        p.today += n;
        p.packs += n;
        this.save(name, p);
        return n;
      });
      this.db.exec('COMMIT');
      return amounts;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  async request(data: any, cookie: string, ip: string) {
    const { op, password, secret, choice, id, deck } = data;
    let name = this.identity(cookie);
    if (op === 'me' && !name) return {};
    if (op === 'logout') {
      this.db
        .prepare('DELETE FROM sessions WHERE id=?')
        .run(digest(cookie.match(/(?:^|; *)siege=([\w-]+)/)?.[1] ?? ''));
      return { sid: '' };
    }
    if (['signup', 'login', 'reset', 'change', 'delete'].includes(op)) {
      if (['signup', 'login', 'reset'].includes(op))
        name = String(data.name ?? '')
          .trim()
          .toLowerCase();
      check(name && /^[a-z0-9_]{3,24}$/.test(name), 'Username must be 3–24 letters, digits or underscores');
      this.limit('ip' + ip, 25, 900000);
      this.limit('user' + name, 10, 900000);
      if (op === 'signup') this.limit('new' + ip, 3, 86400000);
      check(this.busy < 2, 'Please retry shortly');
      this.busy++;
      try {
        const row = this.db.prepare('SELECT pass,recovery FROM users WHERE name=?').get(name);
        if (op !== 'signup') {
          const hash = String(op === 'reset' ? row?.recovery : row?.pass);
          const input = op === 'login' ? password : secret;
          check(typeof input === 'string' && input.length <= 256);
          const attempt = await derive(input, hash.split('.')[0]);
          check(row && timingSafeEqual(Buffer.from(hash), Buffer.from(attempt)), 'Invalid credentials');
        }
        if (['signup', 'reset', 'change'].includes(op))
          check(
            typeof password === 'string' && password.length >= 12 && password.length <= 256,
            'Use 12–256 characters',
          );
        const recovery = ['signup', 'reset'].includes(op) ? token() : undefined;
        const pass = ['signup', 'reset', 'change'].includes(op) ? await derive(password) : null;
        const recoveryHash = recovery ? await derive(recovery) : null;
        if (op === 'signup') {
          check(Object.hasOwn(basic, choice), 'Choose a basic deck');
          const initial = {
            stock: count(basic[choice]),
            deck: basic[choice],
            dust: 0,
            packs: 0,
            today: 0,
            day: day(),
          };
          check(
            this.db
              .prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)')
              .run(name, pass, recoveryHash, JSON.stringify(initial)).changes,
            'Name unavailable',
          );
        } else {
          check(
            this.db
              .prepare('SELECT 1 FROM users WHERE name=? AND pass=? AND recovery=?')
              .get(name, row!.pass, row!.recovery),
            'Please retry',
          );
          if (op === 'delete') {
            this.db.prepare('DELETE FROM users WHERE name=?').run(name);
            return { sid: '' };
          }
          if (pass) {
            this.db
              .prepare('UPDATE users SET pass=?,recovery=? WHERE name=?')
              .run(pass, recoveryHash ?? row!.recovery, name);
            this.db.prepare('DELETE FROM sessions WHERE name=?').run(name);
          }
        }
        const sid = token();
        this.db.prepare('DELETE FROM sessions WHERE expiry<=?').run(Date.now());
        this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(sid), name, Date.now() + 604800000);
        return { name, profile: this.profile(name), sid, recovery };
      } finally {
        this.busy--;
      }
    }
    check(name, 'Sign in first');
    const p = this.profile(name);
    let cards: string[] | undefined;
    if (op === 'open') {
      check(p.packs > 0, 'No unopened packs');
      p.packs--;
      cards = pack(() => randomInt(2 ** 32) / 2 ** 32);
      for (const key of cards) p.dust += grant(p.stock, key);
    } else if (op === 'craft') {
      check(hasCard(id) && String(tier(id)) !== 'ancient');
      const price = rule.craftCost![tier(id)];
      check(p.dust >= price && (p.stock[id] ?? 0) < COPY_LIMIT[tier(id)], 'Check cost or copy limit');
      p.dust -= price;
      grant(p.stock, id);
    } else if (op === 'save') {
      owned(p, deck);
      p.deck = deck;
    } else check(op === 'me');
    if (op !== 'me') this.save(name, p);
    return { name, profile: p, cards };
  }
}
