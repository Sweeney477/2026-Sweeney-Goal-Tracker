"""Use fictional local-only data; run NEXT_PUBLIC_VISUAL_REVIEW=1 VISUAL_REVIEW_DATE=2027-01-04 npm run dev -- --hostname 127.0.0.1 --port 3187."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('GOAL_BROWSER_EXECUTABLE'), headless=True, args=['--no-sandbox'])
    for label,width,height in [('mobile',390,844),('desktop',1440,1000)]:
        page=browser.new_page(viewport={'width':width,'height':height}, device_scale_factor=1)
        errors=[]
        page.on('pageerror', lambda error: errors.append(str(error)))
        response=page.goto('http://127.0.0.1:3187/goal/dashboard', wait_until='networkidle', timeout=90000)
        assert response.status == 200
        expect(page.get_by_role('heading',name='Today',exact=True)).to_be_visible()
        expect(page.get_by_role('heading',name='Your priorities')).to_be_visible()
        expect(page.get_by_role('heading',name='This week')).to_be_visible()
        expect(page.get_by_test_id('priority-row')).to_have_count(3)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=f'/tmp/goal-editorial-{label}.png',full_page=True,animations='disabled')
        # Test a real goal's button and native dialog. Save a counted day in the mock backend.
        page.get_by_role('button',name='Log Work on a project').click()
        dialog=page.get_by_role('dialog')
        expect(dialog).to_be_visible()
        expect(dialog.get_by_role('heading',name='Log Work on a project')).to_be_visible()
        if label=='mobile':
            dialog.get_by_role('button',name='Mark day complete').click()
            expect(dialog).not_to_be_visible(timeout=12000)
            expect(page.get_by_text('1 / 4 days',exact=True)).to_be_visible(timeout=12000)
            page.reload(wait_until='networkidle')
            expect(page.get_by_text('1 / 4 days',exact=True)).to_be_visible()
        else:
            # A second fictional browser sees the prior saved reading. Saving the same day is idempotent.
            expect(page.get_by_text('1 / 4 days',exact=True)).to_be_visible()
            dialog.get_by_role('button',name='Mark day complete').click()
            expect(dialog).not_to_be_visible(timeout=12000)
            expect(page.get_by_text('1 / 4 days',exact=True)).to_be_visible(timeout=12000)
            page.get_by_role('button',name='Log Read 20 pages').click()
            expect(dialog).to_be_visible()
            dialog.get_by_role('button',name='Cancel').click()
            expect(dialog).not_to_be_visible()
        assert not errors, errors
        print('PASS',label,'editorial layout and direct logging dialog')
        page.close()
    browser.close()
