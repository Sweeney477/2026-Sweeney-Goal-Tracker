import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('GOAL_BROWSER_EXECUTABLE'), headless=True, args=['--no-sandbox'])
  for label,width,height in [('mobile',390,844),('desktop',1440,1000)]:
    page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    response=page.goto('http://127.0.0.1:3187/goal/goals/new',wait_until='networkidle',timeout=90000)
    assert response.status==200, response.status
    page.get_by_label('Tracking method').select_option('latest')
    page.get_by_label('Starting value').fill('100')
    page.get_by_label('Target value').fill('80')
    page.get_by_label('Unit',exact=True).fill('units')
    assert page.get_by_text('Progress is measured from').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path=f'/tmp/goal-editor-{label}.png',full_page=True)
    page.get_by_label('Tracking method').select_option('count')
    assert page.get_by_text('One completed day counts once.').is_visible()
    assert page.get_by_label('Repeat every').is_visible()
    page.goto('http://127.0.0.1:3187/goal/dashboard',wait_until='networkidle',timeout=90000)
    assert page.get_by_role('heading',name='Your priorities',exact=True).is_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.screenshot(path=f'/tmp/goal-today-{label}.png',full_page=True)
    assert not errors, errors
    print(f'PASS: {label} new measurable goal controls and Today screen')
    page.close()
  browser.close()
