# Você contra o robô

Você e um robô trabalham nos achados e perdidos de um metrô inventado. Mesma tela, mesmas fichas, 45 segundos. São quatro níveis, do fácil ao impossível. Uma explicação em três passos aparece antes da primeira partida. E você pode atrapalhar: trocar os campos de lugar, mudar os nomes deles ou abrir um aviso na frente.

**[Jogar agora](https://arthsz-ti.github.io/voce-contra-o-robo/)**

![O jogo no meio de uma partida](docs/jogo.png)

## O que tem de interessante aqui

- **O robô só usa a tela.** Ele lê o texto, procura os campos, preenche e clica. Não recebe a resposta certa nem fala com o sistema por trás.
- **Ele aguenta mudança.** Procura o campo pelo nome. Se o nome mudou, descobre qual é pelo que o campo aceita: uma lista que tem "Azul" é a cor, um exemplo com números é a hora.
- **Ele não inventa.** Se a ficha não diz a cor, ou cita dois lugares, vai para uma pessoa conferir.
- **A velocidade é escolha sua.** Nos níveis normais ele espera entre uma ação e outra para dar jogo. No fim da partida, dá para ver o mesmo robô sem nenhuma pausa.
- **São dois robôs.** Um em JavaScript, que joga contra você, e um em Python com Playwright, que abre o navegador e faz o serviço sozinho.

## Rodar no seu computador

```bash
python -m http.server 8000 -d publico
```

Abra http://localhost:8000. O jogo não tem dependências nem etapa de build.

## Robô em Python

```bash
pip install -r requirements.txt
python -m playwright install chromium
python -m robo --ver
```

| Opção | O que faz |
| --- | --- |
| `--ver` | Mostra o navegador trabalhando |
| `--fichas 200` | Quantas fichas registrar (padrão: 50) |
| `--bagunca 3` | Muda a tela a cada 3 fichas; 0 desliga (padrão: 5) |
| `--semente 7` | A mesma semente gera as mesmas fichas |

No fim ele mostra o placar contado pelo próprio sistema e grava `relatorio.csv`, com o motivo de cada ficha separada. Se houver erro, termina com código 1.

## Como está organizado

| Arquivo | Papel |
| --- | --- |
| `publico/nucleo.js` | Gera as fichas, lê o texto e reconhece campos. Não usa a tela |
| `publico/balcao.js` | O sistema de achados e perdidos |
| `publico/robo.js` | O robô que joga contra você |
| `robo/leitor.py` | A leitura das fichas em Python |
| `robo/__main__.py` | O robô que controla o navegador |
| `testes/casos.json` | Fichas de exemplo que os dois robôs precisam ler igual |

## Testes

```bash
pip install -r requirements-dev.txt
node --test testes/*.mjs
pytest
```

Um dos testes sorteia 20 mil fichas e confere se o robô lê todas e percebe cada uma que veio incompleta. Outro põe o robô em Python para trabalhar com a tela mudando a cada duas fichas.

## Limites

O leitor entende as frases deste jogo, não qualquer texto livre. A estação, os objetos e as fichas são inventados.

---

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="publico/assinatura-clara.svg">
  <img src="publico/assinatura.svg" alt="Arthur S." height="36">
</picture>

Feito por [Arthur Saraiva](https://github.com/arthsz-ti)
