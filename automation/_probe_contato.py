"""Sonda temporária: procura onde o celular do corretor está acessível no Imobmeet.
Imprime só estrutura (rótulos, tamanhos, valores mascarados), nunca dados pessoais."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import atualizar as A
from playwright.sync_api import sync_playwright

def mask(s):
    return re.sub(r'[A-Za-zÀ-ÿ]', 'x', re.sub(r'\d', '9', s or ''))

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel='chrome')
    page = b.new_page()
    A.login(page, os.environ['IMOBMEET_USER'], os.environ['IMOBMEET_PASS'], A.IMOBMEET_BASE)
    A.goto_with_retry(page, A.IMOBMEET_BASE + '/users')
    page.wait_for_function("window.Livewire && Livewire.all().some(c => c.name === 'users.list-users')", timeout=30000)
    page.wait_for_timeout(3000)
    html = page.content()
    print('listagem: tamanho', len(html), 'ocorrências celular/telefone/whats:', len(re.findall(r'celular|telefone|whats', html, re.I)))
    for m in list(re.finditer(r'celular|telefone|whats', html, re.I))[:6]:
        print('   ctx:', mask(html[max(0, m.start()-100):m.start()+100]).replace('\n', ' '))
    uid = page.evaluate("() => document.querySelector('table tbody tr a[href*=\"/users/edit/\"]').getAttribute('href').split('/').pop()")
    cands = ['/users/edit/{}', '/users/{}', '/users/{}/edit', '/users/view/{}', '/users/show/{}', '/perfil', '/profile', '/meu-perfil', '/equipes', '/teams', '/corretores']
    for c in cands:
        url = c.format(uid)
        r = page.evaluate("""async (u) => { const x = await fetch(u, {credentials:'same-origin'}); const h = await x.text();
            const t = (h.match(/<title>([^<]*)<\\/title>/i)||['',''])[1];
            return {st: x.status, url: x.url.replace(location.origin,''), len: h.length, t, n: (h.match(/celular|telefone|whats/gi)||[]).length}; }""", url)
        print('url', url.replace(uid, 'ID'), '->', r['st'], mask(r['url']), r['len'], 'título:', r['t'], 'celular/telefone:', r['n'])
    # ficha de um lead: o responsável traz telefone?
    print('fim')
    b.close()
