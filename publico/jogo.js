import { gerarFicha, sorteador } from "./nucleo.js";
import { Balcao } from "./balcao.js";
import { Robo } from "./robo.js";

const $ = (id) => document.getElementById(id);
const DURACAO = 45;
const parametros = new URLSearchParams(location.search);

const fila = (semente, total = Infinity) => {
  const sorte = sorteador(semente);
  let n = 0;
  return () => (n < total ? gerarFicha(sorte, ++n) : null);
};

// ?treino=50&semente=7&bagunca=10 abre só o balcão, para o robô em Python.
if (parametros.has("treino")) {
  document.body.classList.add("treino");
  const cada = +parametros.get("bagunca") || 0;
  const truques = ["trocarLugares", "mudarNomes", "abrirAviso"];
  let feitas = 0;
  const placar = () => {
    document.body.dataset.certas = b.certas;
    document.body.dataset.erros = b.erros;
    document.body.dataset.separadas = b.separadas;
  };
  const b = new Balcao($("tela-pessoa"), {
    proxima: fila(+parametros.get("semente") || 1, +parametros.get("treino")),
    aoMudar: () => {
      placar();
      if (cada && ++feitas % cada === 0 && b.ficha) b[truques[(feitas / cada - 1) % 3]]();
    },
  });
  placar();
} else {
  let semente = Math.floor(Math.random() * 1e9);
  let fim = 0, relogio = 0, jogando = false;
  const novaFila = () => { let f = fila(semente); return { chamar: () => f(), trocar: () => { f = fila(semente); } }; };
  const fp = novaFila(), fr = novaFila();
  const placar = () => { $("pontos-pessoa").textContent = pessoa.certas; $("pontos-robo").textContent = maquina.certas; };
  const pessoa = new Balcao($("tela-pessoa"), {
    proxima: fp.chamar,
    aoMudar: (b) => { placar(); if (jogando) b.$(".campos input, .campos select").focus({ preventScroll: true }); },
  });
  const maquina = new Balcao($("tela-robo"), { proxima: fr.chamar, aoMudar: placar });
  $("tela-robo").querySelectorAll("input,select,button").forEach((e) => { e.tabIndex = -1; });
  const robo = new Robo($("tela-robo"), { passo: 130, mao: $("mao"), contar: (t) => { $("fala").textContent = t; } });

  const travar = (sim) => {
    $("tela-pessoa").inert = sim;
    document.querySelectorAll("#truques button").forEach((b) => { b.disabled = sim; });
  };

  const mostrarTempo = (s) => { $("tempo").textContent = `0:${String(s).padStart(2, "0")}`; };

  function comecar() {
    semente = Math.floor(Math.random() * 1e9);
    fp.trocar(); fr.trocar();
    pessoa.zerar(); maquina.zerar();
    robo.contornos = 0; robo.conhecidos.clear();
    $("resultado").hidden = true; $("abertura").hidden = true;
    placar(); travar(false);
    jogando = true;
    fim = performance.now() + DURACAO * 1000;
    mostrarTempo(DURACAO);
    $("tela-pessoa").scrollIntoView({ block: "center" });
    pessoa.$(".campos input").focus({ preventScroll: true });
    robo.trabalhar();
    relogio = setInterval(() => {
      const s = Math.max(0, Math.ceil((fim - performance.now()) / 1000));
      mostrarTempo(s);
      if (!s) terminar();
    }, 200);
  }

  const duracao = (s) => (s < 90 ? `${Math.round(s)} segundos` : s < 5400 ? `${Math.round(s / 60)} minutos`
    : `${(s / 3600).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} horas`);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function terminar() {
    clearInterval(relogio);
    jogando = false;
    robo.parar(); travar(true);
    const p = pessoa.certas, r = maquina.certas, maior = Math.max(p, r, 1);
    $("manchete").textContent = p > r ? "Você ganhou do robô!" : p === r ? "Empate com o robô!" : "O robô ganhou.";
    $("barra-pessoa").style.width = `${(p / maior) * 100}%`;
    $("barra-robo").style.width = `${(r / maior) * 100}%`;
    $("total-pessoa").textContent = p;
    $("total-robo").textContent = r;
    $("conta").textContent = [
      p ? `Nesse ritmo, 500 fichas levariam ${duracao((500 * DURACAO) / p)} com você e ${duracao((500 * DURACAO) / Math.max(r, 1))} com ele.` : "",
      `Você errou ${pessoa.erros} e o robô errou ${maquina.erros}.`,
      robo.contornos ? `Ele se virou com ${plural(robo.contornos, "surpresa", "surpresas")} na tela.` : "Dica: na próxima, tente atrapalhar o robô.",
      maquina.separadas ? `E separou ${plural(maquina.separadas, "ficha incompleta", "fichas incompletas")} em vez de inventar.` : "",
    ].filter(Boolean).join(" ");
    $("freio").disabled = false;
    $("sem-freio").textContent = "";
    $("resultado").hidden = false;
    $("resultado").scrollIntoView({ block: "center" });
    $("de-novo").focus({ preventScroll: true });
  }

  // Mesma tela e mesmo robô, sem a pausa que existe só para dar para ver.
  async function semFreio() {
    $("freio").disabled = true; $("de-novo").disabled = true;
    maquina.zerar(); placar();
    const veloz = new Robo($("tela-robo"), { passo: 0 });
    const t = performance.now();
    await veloz.trabalhar(500);
    const s = (performance.now() - t) / 1000;
    $("sem-freio").textContent = `500 fichas em ${s.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s neste aparelho, com ${plural(maquina.erros, "erro", "erros")}.`;
    $("de-novo").disabled = false;
  }

  document.querySelectorAll("#truques button").forEach((b) => b.addEventListener("click", () => {
    maquina[b.dataset.truque]();
    b.disabled = true;
    setTimeout(() => { b.disabled = !jogando; }, 3000);
  }));
  $("comecar").addEventListener("click", comecar);
  $("de-novo").addEventListener("click", comecar);
  $("freio").addEventListener("click", semFreio);
  mostrarTempo(DURACAO);
  travar(true);
}
