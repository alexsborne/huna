"""Monta dados/contatos.tsv (nome \t celular \t email) a partir de painéis já publicados.

Por que existe: desde dez/2026 o login usado pela atualização na nuvem recebe "acesso
negado" (HTTP 403) em /users/edit/<id> do Imobmeet, a única tela que mostra o celular do
corretor. Na nuvem não há o contatos.tsv do computador local (ele nunca é commitado), então
o celular saía vazio em todos os cadastros. Os painéis publicados pelo computador local
(antes da nuvem) trazem esse celular por corretor; este script reaproveita esses valores.

Uso: python contatos_publicados.py <destino/contatos.tsv> <painel.html> [<painel.html> ...]
Não apaga nada do destino: só acrescenta corretores que ainda não estão lá, ou preenche o
celular/e-mail que estiver vazio. Não imprime nomes nem telefones (logs do Actions são públicos).
"""
import json
import re
import sys
import unicodedata
from pathlib import Path


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode('ascii')
    return re.sub(r'\s+', ' ', s).lower().strip()


ROW = re.compile(r'"responsavel":"((?:[^"\\]|\\.)*)"[^{}]*?"resp_tel":"((?:[^"\\]|\\.)*)","resp_email":"((?:[^"\\]|\\.)*)"')


def main():
    destino = Path(sys.argv[1])
    contatos = {}
    if destino.exists():
        for linha in destino.read_text(encoding='utf-8').splitlines():
            p = (linha.split('\t') + ['', '', ''])[:3]
            if p[0].strip():
                contatos[norm(p[0])] = p
    antes = sum(1 for c in contatos.values() if c[1])
    for arq in sys.argv[2:]:
        html = Path(arq).read_text(encoding='utf-8')
        for achado in ROW.findall(html):
            nome, tel, email = (json.loads('"' + x + '"') for x in achado)
            if not nome or (not tel and not email):
                continue
            c = contatos.setdefault(norm(nome), [nome, '', ''])
            c[1] = c[1] or tel
            c[2] = c[2] or email
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text('\n'.join('\t'.join(c) for c in sorted(contatos.values())) + '\n', encoding='utf-8')
    depois = sum(1 for c in contatos.values() if c[1])
    print('contatos.tsv: {} corretores, {} com celular (antes: {})'.format(len(contatos), depois, antes))


if __name__ == '__main__':
    main()
