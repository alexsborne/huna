"""Sonda temporária: descobre onde o celular do corretor aparece na página /users/edit do Imobmeet.
Imprime só estrutura (nomes de campos e valores mascarados), nunca dados pessoais."""
import os, re, sys, json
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
    info = page.evaluate("""() => {
      const th = [...document.querySelectorAll('table thead th')].map(t => t.innerText.trim());
      const ids = [...document.querySelectorAll('table tbody tr a[href*="/users/edit/"]')].slice(0,3).map(a => a.getAttribute('href').split('/').pop());
      const hrefs = [...document.querySelectorAll('table tbody tr')].slice(0,1).map(tr => [...tr.querySelectorAll('a,button,[wire\\:click],[x-on\\:click],[@click]')].map(a => (a.tagName+' '+(a.getAttribute('href')||'')+' '+(a.getAttribute('wire:click')||'')+' '+(a.getAttribute('x-on:click')||'')+' '+a.innerText.trim().slice(0,20))));
      return {th, ids, hrefs};
    }""")
    print('colunas da listagem:', info['th'])
    print('links da 1a linha:', [mask(x) if '@' in x else x for x in info['hrefs'][0]] if info['hrefs'] else None)
    for uid in info['ids'][:1]:
        r = page.evaluate("""async (id) => {
          const h = await fetch('/users/edit/' + id, {credentials:'same-origin'}).then(x => x.text());
          const d = document.implementation.createHTMLDocument(''); d.body.innerHTML = h.replace(/<script[\\s\\S]*?<\\/script>/gi, '');
          const inputs = [...d.querySelectorAll('input,textarea,select')].map(e => ({n:e.name||'', id:e.id||'', wm:e.getAttribute('wire:model')||e.getAttribute('wire:model.defer')||e.getAttribute('wire:model.live')||'', v:(e.value||e.getAttribute('value')||'')}));
          const idx = []; let m; const re = /celular|telefone|phone|whats/gi;
          while ((m = re.exec(h)) && idx.length < 8) idx.push(h.slice(Math.max(0,m.index-80), m.index+120));
          return {len:h.length, inputs, ctx: idx, title: d.title, stub: h.length < 5000 ? h : ''};
        }""", uid)
        print('--- usuário', uid, 'html', r['len'], 'título', r['title'])
        for i in r['inputs']:
            print('   input', i['n'], i['id'], i['wm'], '=>', mask(i['v'])[:40])
        if r['stub']: print('   stub:', mask(r['stub']).replace('\n',' ')[:1700])
        for c in r['ctx']:
            print('   ctx:', mask(c).replace('\n',' '))
        # versão navegada (após o Livewire hidratar)
        A.goto_with_retry(page, A.IMOBMEET_BASE + '/users/edit/' + uid)
        page.wait_for_timeout(4000)
        print('   url navegada:', mask(page.url), 'h1:', page.evaluate("() => [...document.querySelectorAll('h1,h2')].map(h=>h.innerText.trim()).slice(0,3)"))
        vals = page.evaluate("""() => [...document.querySelectorAll('input,textarea')].map(e => [e.name||e.id||e.getAttribute('wire:model')||e.getAttribute('wire:model.defer')||'', e.value||''])""")
        for n, v in vals:
            print('   hidratado', n, '=>', mask(v)[:40])
        A.goto_with_retry(page, A.IMOBMEET_BASE + '/users')
        page.wait_for_timeout(2000)
    b.close()
