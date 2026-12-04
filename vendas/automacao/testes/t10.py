import sys, os, json
from playwright.sync_api import sync_playwright
H, S = sys.argv[1], sys.argv[2]
B = json.load(open(H + '/dados/rows_vendas_2.json', encoding='utf-8'))
V = [r for r in B if r['etapa'] == 'Contrato Finalizado']
coord = lambda r: ' - '.join(x.strip() for x in __import__('re').split(r'\s*-\s*', r['equipe'] or '')[1:]).strip() or '(sem coordenador)'
O2 = ['Cadastro Manual', 'WhatsApp']; E1 = sorted({r['equipe'] for r in V}, key=lambda e: -sum(1 for r in V if r['equipe'] == e))[:2]
exp_or = sum(1 for r in V if r['origem'] in O2)
exp_or_eq = sum(1 for r in V if r['origem'] in O2 and r['equipe'] in E1)
K = lambda pg: pg.locator('#vrPane .vr-k b').first.inner_text()
def pick(pg, k, vals):
    ms = pg.locator(f'#vrPane .vr-ms[data-k={k}]'); ms.locator('summary').click(); pg.wait_for_timeout(100)
    for v in vals:
        ms.locator(f'.vr-mol input[value="{v}"]').check(); pg.wait_for_timeout(150)
    ms.locator('summary').click(); pg.wait_for_timeout(100)
with sync_playwright() as p:
    b = p.chromium.launch()
    for f in ['funilvendas', 'funilvendas_2', 'funilvendas_3', 'funilvendas_4']:
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); pg.set_default_timeout(120000); e = []
        pg.on('pageerror', lambda x: e.append(str(x)))
        pg.goto('file:///' + H + '/' + f + '.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(2500)
        if not pg.locator('[data-vr]').first.is_visible(): pg.locator('button[aria-label="Abrir menu"]').first.click(); pg.wait_for_timeout(400)
        pg.locator('[data-vr]').first.click(); pg.wait_for_timeout(400)
        r = {'listas': pg.locator('#vrPane .vr-ms').count(), 'voltar visivel': pg.locator('#vrPane .vr-hd > .vr-x').is_visible()}
        pick(pg, 'origem', O2); r['2 origens'] = (int(K(pg)), exp_or)
        pick(pg, 'equipe', E1); r['+2 equipes'] = (int(K(pg)), exp_or_eq)
        r['resumo'] = pg.locator('#vrPane .vr-ms[data-k=equipe] summary').inner_text()
        pg.locator('#vrPane .vr-cl').click(); pg.wait_for_timeout(200)
        # selecionar todos os visíveis + limpar (corretor, pesquisando)
        ms = pg.locator('#vrPane .vr-ms[data-k=responsavel]'); ms.locator('summary').click(); pg.keyboard.type('silva'); pg.wait_for_timeout(150)
        vis = ms.locator('.vr-mol label:visible').count(); ms.locator('[data-ms=all]').click(); pg.wait_for_timeout(200)
        r['todos corretores "silva"'] = (vis, ms.locator('summary').inner_text())
        ms.locator('[data-ms=none]').click(); pg.wait_for_timeout(200); r['limpar'] = ms.locator('summary').inner_text()
        pg.keyboard.press('Escape')
        # coordenador e faixa de renda existem
        r['coord opções'] = pg.locator('#vrPane .vr-ms[data-k=coord] .vr-mol label').count()
        r['busca livre'] = None
        pg.locator('#vrPane .vr-busca').fill('zzzzzz'); pg.wait_for_timeout(200); r['busca livre'] = K(pg); pg.locator('#vrPane .vr-busca').fill(''); pg.wait_for_timeout(200)
        # tipos de gráfico
        tipos = {}
        for c in ['emp', 'mes', 'equipe', 'corretor', 'origem', 'faixa']:
            sel = pg.locator(f'#vrPane select.vr-ct[data-c={c}]')
            opts = sel.locator('option').count(); ok = True
            for v in [o for o in sel.locator('option').evaluate_all('a=>a.map(o=>o.value)') if o != 'pad']:
                pg.locator(f'#vrPane select.vr-ct[data-c={c}]').select_option(v); pg.wait_for_timeout(120)
                svg = pg.locator(f'#vrPane select.vr-ct[data-c={c}]').evaluate("s=>s.closest('.vr-ch').querySelectorAll('svg .vr-hit,svg rect,svg path').length")
                if not svg: ok = False
            tipos[c] = (opts, ok)
        r['tipos'] = tipos
        r['botao padrao visivel'] = pg.locator('#vrPane .vr-pad').is_visible()
        pg.locator('#vrPane select.vr-ct[data-c=origem]').select_option('pie'); pg.wait_for_timeout(150)
        pg.locator('#vrPane select.vr-ct[data-c=equipe]').select_option('tree'); pg.wait_for_timeout(150)
        pg.locator('#vrPane select.vr-ct[data-c=emp]').select_option('donut'); pg.wait_for_timeout(150)
        pg.locator('#vrPane select.vr-ct[data-c=mes]').select_option('line'); pg.wait_for_timeout(150)
        # clicar fatia da pizza filtra
        pg.locator('#vrPane select.vr-ct[data-c=origem]').evaluate("s=>s.closest('.vr-ch').querySelector('.vr-hit path').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(200)
        r['clique fatia'] = (K(pg), pg.locator('#vrPane .vr-ms[data-k=origem] summary').inner_text()[:25])
        if f == 'funilvendas_2':
            for i, y in enumerate([0, 700, 1300]):
                pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(150); pg.screenshot(path=os.path.join(S, f'ct{i}.png'))
        pg.locator('#vrPane .vr-pad').click(); pg.wait_for_timeout(200)
        r['apos padrao'] = (pg.locator('#vrPane .vr-pad').is_visible(), pg.locator('#vrPane select.vr-ct[data-c=origem]').input_value())
        print(f, r, 'erros', e[:2]); ctx.close()
    b.close()
