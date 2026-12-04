import sys, os
from playwright.sync_api import sync_playwright
H, S = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(); e = []
    for w in [1440, 400]:
        pg = b.new_page(viewport={'width': w, 'height': 900}); pg.set_default_timeout(120000); pg.on('pageerror', lambda x: e.append(str(x)))  # páginas de ~5 MB passam de 30 s às vezes
        pg.goto('file:///' + H + '/funilvendas.html'); pg.wait_for_timeout(2500)
        pg.screenshot(path=os.path.join(S, f'h{w}.png'))
        if w == 1440:
            print('sub', pg.locator('.t4h span').inner_text())
            pg.fill('#qTop', 'silva'); pg.wait_for_timeout(500)
            print('tab', pg.locator('.tab[aria-selected=true]').first.get_attribute('data-tab'), 'q', pg.input_value('#q'), 'linhas', pg.locator('.panel.on tbody tr').count())
            pg.locator('[data-vr]').first.click(); pg.wait_for_timeout(500); print('vr', pg.locator('#vrPane').is_visible())
            pg.select_option('#fTema', index=1); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(S, 'htema.png'))
            pg.evaluate('window.scrollTo(0,1500)'); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(S, 'hshrunk.png'))
    print('erros', e[:3]); b.close()
