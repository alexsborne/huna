import sys, os
from playwright.sync_api import sync_playwright
H, S = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(); e = []
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); pg.set_default_timeout(120000); pg.on('pageerror', lambda x: e.append(str(x)))  # páginas de ~5 MB passam de 30 s às vezes
    k = {}
    for f in ['funilvendas', 'funilvendas_5']:
        pg.goto('file:///' + H + '/' + f + '.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(2500)
        tabs = pg.eval_on_selector_all('.tab', 'a=>a.map(t=>t.dataset.tab||t.dataset.vr)')
        k[f] = []
        for i, t in enumerate(tabs):
            pg.locator('.tab').nth(i).click(); pg.wait_for_timeout(700)
            k[f].append(pg.evaluate("()=>[...document.querySelectorAll('.panel.on .kpi, .panel.on td, #vrPane .vr-k b')].slice(0,400).map(x=>x.textContent.trim()).join('|')"))
            if f == 'funilvendas_5': pg.screenshot(path=os.path.join(S, f'v5_{i}.png'))
    print('tema', pg.evaluate('document.documentElement.dataset.theme'), 'abas', len(k['funilvendas_5']))
    print('valores iguais por aba:', [a == b2 for a, b2 in zip(k['funilvendas'], k['funilvendas_5'])], 'erros', e[:3]); b.close()
