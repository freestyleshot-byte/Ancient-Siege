import { it, expect } from 'vitest';
import { Accounts, day, owned } from '../server/accounts';
import { basic } from '../cards/basic';
import { validateDeck } from '../engine/deck';
import { grant, pack, tier, count } from '../econ/packs';
import { rand } from '../engine/rng';
import { playDuel } from '../sim/duel';
import { BOTS } from '../sim/bots';
import { eligible, settle } from '../server/rewards';
import { randomUUID } from 'node:crypto';
import { Lobby, type Out } from '../server/rooms';

it('three legal decks with disjoint rare sets', () => {
  const rare = new Set<string>();
  for (const d of Object.values(basic)) {
    expect(validateDeck(d)).toEqual([]);
    const r = d.filter((id) => tier(id) !== 'common');
    expect(count(r.map(tier))).toEqual({ boss: 1, hero: 2, elite: 2 });
    r.forEach((id) => rare.add(id));
  }
  expect(rare.size).toBe(15);
});
it('approved rates and overflow', () => {
  const h = { rng: 555 },
    totals = { boss: 0, elite: 0, hero: 0, common: 0 };
  for (let i = 0; i < 10000; i++) {
    const cards = pack(() => rand(h));
    if (cards.length !== 5 || cards.slice(0, 4).some((id) => tier(id) !== 'common')) throw Error();
    totals[tier(cards[4])]++;
  }
  expect(Math.abs(totals.hero-600)).toBeLessThan(80);
  expect(Math.abs(totals.boss - 300)).toBeLessThan(60);
  expect(Math.abs(totals.elite - 9100)).toBeLessThan(100);
  expect(grant({ crow: 5 }, 'crow')).toBe(1);
  expect(grant({ 'gravelord-nyx': 1 }, 'gravelord-nyx')).toBe(40);
});
it('Vietnam midnight, independent of device clock', () => {
  expect(day(Date.parse('2026-01-01T16:59:59Z'))).toBe('2026-01-01');
  expect(day(Date.parse('2026-01-01T17:00Z'))).toBe('2026-01-02');
});
it('sessions, collection, single-use reset, replay, disconnects, cap and pairing', async () => {
  const db = new Accounts(':memory:');
  const password = 'testing-12345';
  const call = (op: string, data = {}, cookie = '') =>
    db.request({ op, name: 'alice', choice: 'Bastion', password, ...data }, cookie, 'local');
  const a = await call('signup');
  expect(a.profile!.stock).toEqual(count(basic.Bastion));
  expect(() => owned(a.profile!, basic.Legion)).toThrow();
  await expect(call('login', { password: 'bad' })).rejects.toThrow();
  const cookie = 'siege=' + (await call('login')).sid;
  expect(db.identity(cookie)).toBe('alice');
  await call('signup', { name: 'bob', choice: 'Legion' });
  const lobby = new Lobby(undefined, undefined, db);
  const msgs: Out[] = [];
  lobby.handle({ user: () => 'alice', send: (m) => msgs.push(m) }, { t: 'create', deck: basic.Legion });
  expect(msgs[0].t).toBe('error');
  const decks: [string[], string[]] = [basic.Bastion, basic.Legion];
  const r = playDuel(355, decks, [BOTS.greedy, BOTS.greedy]);
  expect(eligible(r.final, r.actions, false)).toBe(false);
  expect(eligible({ ...r.final, winReason: 'concede' }, r.actions, true)).toBe(false);
  expect(eligible(r.final, [], true)).toBe(false);
  const id = randomUUID();
  expect(settle(db, ['alice'], decks, r.actions, r.final, true, id)).toEqual([r.winner === 0 ? 3 : 1]);
  expect(() => db.reward(id, ['alice'], 0)).toThrow();
  expect(() => db.reward('self', ['alice', 'alice'], 0)).toThrow();
  db.reward('1', ['alice', 'bob'], 1);
  db.reward('2', ['bob', 'alice'], 1);
  expect(() => db.reward('3', ['alice', 'bob'], 1)).toThrow();
  for (let i = 0; i < 6; i++) db.reward('bot' + i, ['alice'], 0);
  expect(db.profile('alice').packs).toBe(10);
  expect((await call('open', {}, cookie)).cards).toHaveLength(5);
  expect(db.profile('alice').today).toBe(10);
  const p = db.profile('alice');
  p.dust = 20;
  db.save('alice', p);
  expect((await call('craft', { id: 'crow' }, cookie)).profile?.dust).toBe(0);
  const reset = await call('reset', { secret: a.recovery });
  expect(db.identity(cookie)).toBeUndefined();
  await expect(call('reset', { secret: a.recovery })).rejects.toThrow();
  await call('delete', { secret: password }, 'siege=' + reset.sid);
  expect(() => db.profile('alice')).toThrow();
  db.limit('a', 1, 60000);
  expect(() => db.limit('a', 1, 60000)).toThrow();
  db.db.close();
}, 120000);

it('keeps verified progress and a daily cap through database reopen', async()=>{
  const {mkdtempSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const dir=mkdtempSync(join(tmpdir(),'siege-test-'))
  const filename=join(dir,'test.sqlite')
  let db=new Accounts(filename)
  try{
    const password='test-only-passphrase'
    const r=await db.request({op:'signup',name:'keeper',password,choice:'Wilds'},'','loopback')
    db.reward('game',['keeper'],0)
    db.db.close()
    db=new Accounts(filename)
    expect(db.identity('siege='+r.sid)).toBe('keeper')
    expect(db.profile('keeper').today).toBe(3)
    expect(db.profile('keeper').packs).toBe(3)
    const p=db.profile('keeper')
    p.day='2020-01-01';db.save('keeper',p)
    expect(db.profile('keeper').today).toBe(0)
    expect(db.profile('keeper').packs).toBe(3)
    const changed=await db.request({op:'change',secret:password,password:'a-second-passphrase'},'siege='+r.sid,'loopback')
    expect(db.identity('siege='+r.sid)).toBeUndefined()
    await db.request({op:'logout'},'siege='+changed.sid,'loopback')
    expect(db.identity('siege='+changed.sid)).toBeUndefined()
  }finally{db.db.close();rmSync(dir,{recursive:true,force:true})}
},120000)
