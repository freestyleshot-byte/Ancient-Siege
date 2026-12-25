"""Exercise an unscripted practice game on the shipped browser client."""
from playwright.sync_api import sync_playwright
import os,time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True,reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda error:errors.append(str(error)))
 p.goto('http://127.0.0.1:8787/',wait_until='networkidle',timeout=90000)
 p.get_by_text('Start duel vs bot').tap()
 for _ in range(3):
  p.locator('.cell.legal').first.evaluate('el=>el.click()')
 start=time.time()
 while time.time()-start<180:
  outcome=p.evaluate("""()=>{
    const q=x=>document.querySelector(x), all=x=>[...document.querySelectorAll(x)]
    if(q('.modal'))return q('.modal').innerText
    if(!q('.controls .phase'))return ''
    const click=e=>{e.click();return ''}
    let e=q('.choices button.atk,.choices button:not(.ghost)')||q('.cell.hl.tgt:not(.ally)')
    if(e)return click(e)
    const moves=all('.cell.hl')
    if(moves.length){
     const rank=e=>{const [c,r]=e.dataset.k.split('-').map(Number);return r+Math.abs(c-3)*0.4}
     return click(moves.sort((a,b)=>rank(a)-rank(b))[0])
    }
    const btn=txt=>all('.controls button').find(b=>b.textContent===txt)
    e=btn('End turn anyway')||q('.unit.ready')?.parentElement||q('.hand .card:not(.dim):not(.spell)')||btn('To Battle Phase')||q('.controls .primary')
    if(e)return click(e)
    return ''
  }""")
  if outcome:
   print(outcome)
   assert 'Expected damage' in outcome and 'Return damage' in outcome
   p.get_by_text('Confirm attack',exact=True).tap()
   p.locator('.combat-note').wait_for()
   print(p.locator('.combat-note').inner_text())
   assert not errors,errors
   break
  assert not errors,errors
  p.wait_for_timeout(250)
 else:raise RuntimeError('No attack offered')
 b.close()
