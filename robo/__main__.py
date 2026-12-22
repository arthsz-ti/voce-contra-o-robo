"""Robô que registra as fichas no navegador, como uma pessoa faria.

    python -m robo                       50 fichas, com a tela mudando no caminho
    python -m robo --ver                 mostra o navegador trabalhando
    python -m robo --fichas 200 --bagunca 0
"""

import argparse
import csv
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from robo.leitor import CAMPOS, ler_ficha, reconhecer_campo

RAIZ = Path(__file__).resolve().parent.parent
TELA = "#tela-pessoa"


class _Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def servir_site() -> ThreadingHTTPServer:
    servidor = ThreadingHTTPServer(("127.0.0.1", 0), partial(_Silencioso, directory=RAIZ / "publico"))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return servidor


def fechar_aviso(page: Page) -> bool:
    botao = page.locator(f"{TELA} .aviso button")
    if not botao.is_visible():
        return False
    botao.click()
    return True


def procurar_campos(page: Page) -> dict[str, str]:
    """Olha os campos que estão na tela agora e diz o seletor de cada um."""
    na_tela = page.locator(f"{TELA} .campo").evaluate_all(
        """campos => campos.map(c => {
            const controle = c.querySelector('input, select');
            return {
                id: controle.id,
                rotulo: c.querySelector('label').textContent,
                opcoes: [...(controle.options ?? [])].map(o => o.text),
                dica: controle.placeholder ?? '',
            };
        })"""
    )
    achados = {reconhecer_campo(c["rotulo"], c["opcoes"], c["dica"]): f"#{c['id']}" for c in na_tela}
    if faltam := [campo for campo in CAMPOS if campo not in achados]:
        raise RuntimeError(f"Não encontrei na tela: {', '.join(faltam)}")
    return achados


def registrar(page: Page) -> dict:
    """Registra a ficha que está na tela e conta o que fez."""
    avisos = fechar_aviso(page)
    numero = page.locator(f"{TELA} .numero").inner_text()
    leitura = ler_ficha(page.locator(f"{TELA} .texto").inner_text())
    if leitura.duvida:
        page.locator(f"{TELA} .duvida").click()
        situacao = f"separada: conferir {', '.join(leitura.duvida)}"
    else:
        for campo, seletor in procurar_campos(page).items():
            controle = page.locator(seletor)
            if campo in ("cor", "local"):
                controle.select_option(leitura.dados[campo])
            else:
                controle.fill(leitura.dados[campo])
        page.locator(f"{TELA} .guardar").click()
        situacao = "registrada"
    return {"ficha": numero, **leitura.dados, "situacao": situacao, "aviso_fechado": "sim" if avisos else ""}


def trabalhar(fichas: int, semente: int, bagunca: int, ver: bool = False) -> tuple[list[dict], dict[str, int]]:
    """Devolve o que o robô fez e o placar que o próprio sistema contou."""
    servidor = servir_site()
    try:
        with sync_playwright() as p:
            navegador = p.chromium.launch(headless=not ver, slow_mo=120 if ver else 0)
            page = navegador.new_page()
            endereco = f"http://127.0.0.1:{servidor.server_port}/"
            page.goto(f"{endereco}?treino={fichas}&semente={semente}&bagunca={bagunca}", wait_until="domcontentloaded")
            page.locator(f"{TELA} .texto").wait_for()
            linhas = [registrar(page) for _ in range(fichas)]
            placar = page.evaluate("({...document.body.dataset})")
            navegador.close()
    finally:
        servidor.shutdown()
        servidor.server_close()
    return linhas, {chave: int(valor) for chave, valor in placar.items()}


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m robo", description="Registra fichas de achados e perdidos.")
    parser.add_argument("--fichas", type=int, default=50)
    parser.add_argument("--semente", type=int, default=7, help="a mesma semente gera as mesmas fichas")
    parser.add_argument("--bagunca", type=int, default=5, help="muda a tela a cada N fichas; 0 desliga")
    parser.add_argument("--ver", action="store_true", help="mostra o navegador trabalhando")
    parser.add_argument("--saida", type=Path, default=Path("relatorio.csv"))
    args = parser.parse_args()
    if args.fichas < 1 or args.bagunca < 0:
        parser.error("use pelo menos 1 ficha e uma bagunça de 0 para cima")
    try:  # confere antes de trabalhar, para não perder o serviço no fim
        args.saida.parent.mkdir(parents=True, exist_ok=True)
        args.saida.open("a").close()
    except OSError as erro:
        parser.error(f"não consigo gravar em {args.saida}: {erro.strerror}")

    inicio = time.perf_counter()
    linhas, placar = trabalhar(args.fichas, args.semente, args.bagunca, args.ver)
    segundos = time.perf_counter() - inicio

    with args.saida.open("w", newline="", encoding="utf-8-sig") as arquivo:
        tabela = csv.DictWriter(arquivo, fieldnames=linhas[0].keys(), delimiter=";")
        tabela.writeheader()
        tabela.writerows(linhas)

    print(f"{args.fichas} fichas em {segundos:.1f} s")
    print(f"  registradas: {args.fichas - placar['separadas'] - placar['erros']}")
    print(f"  separadas para uma pessoa conferir: {placar['separadas']}")
    print(f"  erros: {placar['erros']}")
    print(f"Relatório em {args.saida}")
    return 1 if placar["erros"] else 0


if __name__ == "__main__":
    sys.exit(main())
