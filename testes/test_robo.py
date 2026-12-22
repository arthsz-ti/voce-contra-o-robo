import json
from pathlib import Path

import pytest

from robo.__main__ import main, trabalhar
from robo.leitor import ler_ficha, reconhecer_campo

CASOS = json.loads((Path(__file__).parent / "casos.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("caso", CASOS, ids=lambda c: c["texto"][:35])
def test_le_a_ficha(caso):
    leitura = ler_ficha(caso["texto"])
    assert leitura.dados == caso["dados"]
    assert leitura.duvida == [campo for campo, valor in caso["dados"].items() if valor is None]


@pytest.mark.parametrize(
    ("rotulo", "opcoes", "dica", "campo"),
    [
        ("Horário", [], "", "hora"),
        ("Pintura", ["Escolha", "Azul"], "", "cor"),
        ("Cantinho", ["Escolha", "Catraca"], "", "local"),
        ("Momento", [], "Ex.: 14:20", "hora"),
        ("Coisa achada", [], "Ex.: Boné", "objeto"),
        ("Mistério", [], "", None),
    ],
)
def test_reconhece_o_campo(rotulo, opcoes, dica, campo):
    assert reconhecer_campo(rotulo, opcoes, dica) == campo


def test_termina_o_servico_com_a_tela_mudando():
    linhas, placar = trabalhar(fichas=40, semente=11, bagunca=2)
    separadas = [linha for linha in linhas if linha["situacao"] != "registrada"]
    assert placar == {"certas": 40, "erros": 0, "separadas": len(separadas)}
    assert separadas
    assert any(linha["aviso_fechado"] for linha in linhas)


def test_cria_a_pasta_do_relatorio(tmp_path, monkeypatch):
    saida = tmp_path / "nova" / "relatorio.csv"
    monkeypatch.setattr("sys.argv", ["robo", "--fichas", "2", "--saida", str(saida)])
    assert main() == 0
    assert len(saida.read_text(encoding="utf-8-sig").splitlines()) == 3


def test_avisa_antes_de_comecar_se_nao_der_para_gravar(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr("sys.argv", ["robo", "--saida", str(tmp_path)])
    with pytest.raises(SystemExit):
        main()
    assert "não consigo gravar" in capsys.readouterr().err
