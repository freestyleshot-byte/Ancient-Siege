"""Run on disposable DB only. Start game server with DB_PATH=:memory: first."""
from playwright.sync_api import sync_playwright
import secrets,time,sys,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 def player(phone=False):
  p=b.new_page(viewport=dict(width=844 if phone else 1440,height=390 if phone else 900),reduced_motion='reduce',has_touch=phone)
  p.on('pageerror',lambda err:print('ERROR',err))
  p.goto('http://127.0.0.1:8787/',wait_until='networkidle',timeout=90000)
  p.get_by_placeholder('Username').fill('test'+secrets.token_hex(4))
  p.get_by_placeholder('Password · 12+ characters').fill(secrets.token_hex(16))
  p.get_by_text('Register',exact=True).click()
  p.get_by_text('I saved it').click(timeout=90000)
  print('signed up',phone)
  return p
 pages=[player()]
 if 'pvp' in sys.argv:
  pages.append(player(True))
  pages[0].get_by_text('Create room').click()
  text=pages[0].get_by_text('share this code').inner_text()
  pages[1].get_by_placeholder('CODE').fill(text.split()[1].strip(':'))
  pages[1].get_by_text('Join',exact=True).click()
 else:pages[0].get_by_text('Earn packs vs selected bot').click()
 for p in pages:
  for _ in range(3):p.locator('.cell.legal').first.evaluate('e=>e.click()')
 start=time.time()
 while time.time()-start<600:
  for p in pages:
   action=p.evaluate("""()=>{
    const q=x=>document.querySelector(x)
    if(q('.modal')?.innerText.includes('Confirm attack')){q('.modal .primary').click();return 'attack'};if(q('.modal'))return 'done'
    let e=q('.choices button.atk,.choices button:not(.ghost)')||q('.cell.hl.tgt')||q('.cell.hl')||
     (q('.controls .phase')&&(q('.hand .card:not(.dim):not(.spell)')||q('.controls .primary')))
    if(e){e.click();return e.className}
    return 'idle'
   }""")
  if action=='done':break
  if int(time.time()-start)%20==0: print(action,p.locator('body').inner_text()[:120])
  pages[0].wait_for_timeout(220)
 for p in pages:
  p.get_by_text('Back to menu',exact=True).wait_for()
  p.get_by_text('Packs earned:').wait_for()
  print(p.locator('.modal').inner_text())
  p.get_by_text('Back to menu').click()
  p.get_by_text('Open pack (0)',exact=True).wait_for(state='detached')
  p.get_by_text('Open pack (').click()
  p.get_by_text('Opened ·').wait_for()
  p.get_by_text('Collection & deck').click()
  p.get_by_text('Save deck').click()
  p.get_by_text('Deck saved').wait_for()
  print('pack and deck verified')
 b.close()
