"""Run against an isolated local server with CHROME set to the Chromium executable."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height in [(667,375),(844,390),(1440,900)]:
  p=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<900,reduced_motion='reduce')
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto('http://127.0.0.1:8787/',wait_until='networkidle',timeout=90000)
  p.get_by_text('Learn by playing',exact=False).click()
  for n in range(6):
   p.get_by_text(f'Step {n+1} / 6').wait_for()
   if n==5:
    assert 'Expected damage 1300' in p.locator('.training').inner_text()
    assert 'Return damage 650' in p.locator('.training').inner_text()
   button=p.locator('.training .primary')
   rect=button.bounding_box()
   assert rect['x']>=0 and rect['x']+rect['width']<=width and rect['y']+rect['height']<=height,rect
   if width<900:button.tap()
   else:button.click()
  print(width,p.locator('.training').inner_text())
  p.get_by_text('Back to menu').click()
  for i in range(2):
   p.get_by_text('Start duel vs bot').click()
   for _ in range(3):p.locator('.cell.legal').first.evaluate('e=>e.click()')
   if i==0 and width<900:
    chip=p.locator('.hud.mine .anc-hp')
    chip.dispatch_event('pointerdown',dict(pointerType='touch',clientX=100,clientY=200))
    p.locator('.tip').wait_for(state='visible',timeout=5000)
    p.wait_for_timeout(800)
    assert p.locator('.tip').is_visible()
    assert 'Ancient' in p.locator('.tip').inner_text()
    chip.dispatch_event('pointerup',dict(pointerType='touch'))
   p.get_by_text('Tips on').click()
   p.get_by_text('Tips off').wait_for()
   if i==0:
    p.get_by_text('Help',exact=True).click()
    p.get_by_text('Skip tutorial').click()
    p.reload(wait_until='networkidle')
  assert not errors,errors
  print('tips reset and help available',width)
  p.close()
 browser.close()
