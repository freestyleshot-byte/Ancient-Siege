// Copy this file to scripts/ in the Phase 1 checkout. Use Node 24 with --import tsx.
import { ARCHETYPE_DECKS as decks } from '../sim/archetypes.ts'
import { validateDeck } from '../engine/deck.ts'
import { playDuel } from '../sim/duel.ts'
import { BOTS } from '../sim/bots.ts'
import { appendFileSync, readFileSync, existsSync } from 'node:fs'

const edits = {
 goodstuff:{'the-pursuer':'undead-soldier','darkwraith':'undead-bowman','taurus-demon':'bog-shambler'},
 undead:{'divine-blessing':'power-within','corruption':'undead-dragon','bonewheels':'undead-bowman'},
 demons:{'stray-demon':'darkwraith','demon-firesage':'knight-mordred','bloathead':'crystal-knight'}
}
const which=process.argv[2]
const single=process.argv[3]==='single'
if(single){
 if(which==='undead')edits.undead={'bonewheels':'undead-bowman'}
 else if(which==='demons')edits.demons={'bloathead':'crystal-knight'}
 else throw Error('Single-swap trials only cover undead and demons')
}
if (!Object.hasOwn(edits,which))throw Error('Choose goodstuff, undead or demons')
const test=decks[which].map(k=>edits[which][k]??k)
const errors=validateDeck(test)
if(errors.length)throw Error(errors.join(' / '))
const output='results/proposal-'+which+(single?'-single':'')+'.jsonl'
const done=new Set(existsSync(output)?readFileSync(output,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).seed):[])
let i=0
for(let r=0;r<30;r++)for(const a in decks)for(const b in decks)if(a<b)for(const seat of [0,1]){
 const seed=100000+7919*i++
 if(r%6===5||![a,b].includes(which)||done.has(seed))continue
 const names=seat?[b,a]:[a,b]
 const candidate=names.indexOf(which)
 const result=playDuel(seed,names.map(k=>k===which?test:decks[k]),[BOTS.greedy,BOTS.greedy])
 if(result.winner===null)throw Error('Unfinished '+seed)
 appendFileSync(output,JSON.stringify({seed,names,win:result.winner,candidate})+'\n')
}
