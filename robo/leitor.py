"""Entende o texto das fichas e os campos da tela. Não depende do navegador."""

import re
import unicodedata
from dataclasses import dataclass, field

OBJETOS = [
    "Guarda-chuva", "Violão", "Boné", "Skate", "Patinho",
    "Livro", "Câmera", "Mochila", "Chave", "Caneca",
]
CORES = {
    "Azul": ("azul",),
    "Vermelho": ("vermelho", "vermelha"),
    "Amarelo": ("amarelo", "amarela"),
    "Verde": ("verde",),
    "Roxo": ("roxo", "roxa"),
    "Rosa": ("rosa",),
    "Preto": ("preto", "preta"),
}
LOCAIS = ["Plataforma 1", "Plataforma 2", "Bilheteria", "Catraca", "Escada rolante", "Vagão 4"]
CAMPOS = ("objeto", "cor", "local", "hora")

APELIDOS = {
    "objeto": ("objeto", "item", "o que e"),
    "cor": ("cor", "coloracao"),
    "local": ("local", "lugar", "onde estava"),
    "hora": ("hora", "horario", "que horas"),
}


@dataclass
class Leitura:
    dados: dict[str, str | None]
    duvida: list[str] = field(default_factory=list)


def normalizar(texto: str) -> str:
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if not unicodedata.combining(c))
    return " ".join(sem_acento.lower().split())


def _unico(texto: str, opcoes: dict[str, tuple[str, ...]]) -> str | None:
    """A única opção citada no texto. None se não houver nenhuma ou houver mais de uma."""
    achadas = [
        nome for nome, termos in opcoes.items()
        if any(re.search(rf"(?<![a-z0-9]){re.escape(t)}(?![a-z0-9])", texto) for t in termos)
    ]
    return achadas[0] if len(achadas) == 1 else None


def ler_hora(texto: str) -> str | None:
    t = normalizar(texto)
    horas = [(int(h), int(m or 0)) for h, m in re.findall(r"(?<!\d)(\d{1,2})[h:](\d{2})?(?!\d)", t)]
    horas += [(int(h), 30) for h in re.findall(r"(?<!\d)(\d{1,2}) e meia", t)]
    if len(horas) != 1:
        return None
    hora, minuto = horas[0]
    return f"{hora:02}:{minuto:02}" if hora < 24 and minuto < 60 else None


def ler_ficha(texto: str) -> Leitura:
    t = normalizar(texto)
    dados = {
        "objeto": _unico(t, {o: (normalizar(o),) for o in OBJETOS}),
        "cor": _unico(t, CORES),
        "local": _unico(t, {lugar: (normalizar(lugar),) for lugar in LOCAIS}),
        "hora": ler_hora(texto),
    }
    return Leitura(dados, [campo for campo in CAMPOS if dados[campo] is None])


def reconhecer_campo(rotulo: str, opcoes: list[str], dica: str) -> str | None:
    """Descobre o que é um campo: primeiro pelo nome, depois pelo que ele aceita."""
    nome = normalizar(rotulo)
    for campo, apelidos in APELIDOS.items():
        if nome in apelidos:
            return campo
    aceitas = {normalizar(o) for o in opcoes}
    if "azul" in aceitas:
        return "cor"
    if "catraca" in aceitas:
        return "local"
    if any(c.isdigit() for c in dica):
        return "hora"
    return "objeto" if dica else None
