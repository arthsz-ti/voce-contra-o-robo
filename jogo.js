import { gerarFicha, sorteador } from "./nucleo.js";
import { Balcao } from "./balcao.js";
import { Robo } from "./robo.js";

const $ = (id) => document.getElementById(id);
const DURACAO = 45;
// Pausa do robô em cada ação, em milissegundos. Uma ficha completa leva seis ações.
const NIVEIS = { facil: 2400, medio: 1650, dificil: 1050, impossivel: 130 };
const parametros = new URLSearchParams(location.search);

const fila = (semente, total = Infinity) => {
  const sorte = sorteador(semente);
  let n = 0;
  return () => (n < total ? gerarFicha(sorte, ++n) : null);
};

// ?treino=50&semente=7&bagunca=10 abre só o balcão, para o robô em Python.
if (parametros.has("treino")) {
  document.body.className = "treino";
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
  let robo;
  const nivel = () => document.querySelector("[name=nivel]:checked").value;
  try {
    const guardado = localStorage.getItem("nivel");
    if (Object.hasOwn(NIVEIS, guardado)) document.querySelector(`[value=${guardado}]`).checked = true;
  } catch { /* sem armazenamento, começa no fácil */ }

  const travar = (sim) => {
    $("tela-pessoa").inert = sim;
    document.querySelectorAll("#truques button").forEach((b) => { b.disabled = sim; });
  };

  const mostrarTempo = (s) => { $("tempo").textContent = `0:${String(s).padStart(2, "0")}`; };

  // A explicação vem antes da primeira partida, um passo por vez.
  const passos = [...document.querySelectorAll(".passo")];
  let passo = 0;
  function mostrarPasso(n) {
    passo = n;
    passos.forEach((p, i) => { p.hidden = i !== n; });
    $("onde").textContent = `Passo ${n + 1} de ${passos.length}`;
    $("voltar").hidden = n === 0;
    $("avancar").textContent = n === passos.length - 1 ? "Entendi, começar" : "Próximo";
  }
  function irPara(n) {
    mostrarPasso(n);
    scrollTo(0, 0);
    passos[n].querySelector("h2").focus({ preventScroll: true });
  }
  function explicar() {
    document.body.classList.add("explicando");
    $("resultado").hidden = true;
    passos.at(-1).append($("niveis"));
    irPara(0);
  }

  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

  async function preparar() {
    document.body.classList.remove("explicando");
    $("resultado").hidden = true;
    semente = Math.floor(Math.random() * 1e9);
    fp.trocar(); fr.trocar();
    pessoa.zerar(); maquina.zerar();
    robo = new Robo($("tela-robo"), { passo: NIVEIS[nivel()], mao: $("mao"), contar: (t) => { $("fala").textContent = t; } });
    try { localStorage.setItem("nivel", nivel()); } catch { /* só não lembra o nível */ }
    placar(); mostrarTempo(DURACAO);
    $("fala").textContent = "Pronto quando você estiver.";
    $("tela-pessoa").scrollIntoView({ block: "center" });
    $("contagem").hidden = false;
    for (const n of [3, 2, 1]) { $("contagem").textContent = n; await esperar(800); }
    $("contagem").hidden = true;
    comecar();
  }

  function comecar() {
    travar(false);
    jogando = true;
    fim = performance.now() + DURACAO * 1000;
    pessoa.$(".campos input").focus({ preventScroll: true });
    robo.trabalhar();
    relogio = setInterval(() => {
      const s = Math.max(0, Math.ceil((fim - performance.now()) / 1000));
      mostrarTempo(s);
      if (!s) terminar();
    }, 200);
  }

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
      `Você errou ${pessoa.erros} e o robô errou ${maquina.erros}.`,
      robo.contornos ? `Ele se virou com ${plural(robo.contornos, "surpresa", "surpresas")} na tela.` : "Dica: na próxima, tente atrapalhar o robô.",
      maquina.separadas ? `Ele separou ${plural(maquina.separadas, "ficha incompleta", "fichas incompletas")} em vez de inventar.` : "",
      nivel() === "impossivel" ? "" : "Ele jogou devagar de propósito. Quer ver a velocidade de verdade? Aperte \"Ver o robô sem freio\".",
    ].filter(Boolean).join(" ");
    $("resultado").querySelector(".acoes").before($("niveis"));
    $("freio").disabled = false;
    $("sem-freio").textContent = "";
    $("resultado").hidden = false;
    $("resultado").scrollIntoView({ block: "center" });
    $("de-novo").focus({ preventScroll: true });
  }

  // Mesma tela e mesmo robô, sem a pausa que existe só para dar para ver.
  async function semFreio() {
    const botoes = [$("freio"), $("de-novo"), $("rever")];
    botoes.forEach((b) => { b.disabled = true; });
    maquina.zerar(); placar();
    const veloz = new Robo($("tela-robo"), { passo: 0 });
    const t = performance.now();
    await veloz.trabalhar(500);
    const s = (performance.now() - t) / 1000;
    $("sem-freio").textContent = `500 fichas em ${s.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s neste aparelho, com ${plural(maquina.erros, "erro", "erros")}.`;
    botoes.slice(1).forEach((b) => { b.disabled = false; });
  }

  document.querySelectorAll("#truques button").forEach((b) => b.addEventListener("click", () => {
    maquina[b.dataset.truque]();
    b.disabled = true;
    setTimeout(() => { b.disabled = !jogando; }, 5000);
  }));
  $("avancar").addEventListener("click", () => (passo < passos.length - 1 ? irPara(passo + 1) : preparar()));
  $("voltar").addEventListener("click", () => irPara(passo - 1));
  $("rever").addEventListener("click", explicar);
  $("de-novo").addEventListener("click", preparar);
  $("freio").addEventListener("click", semFreio);
  mostrarTempo(DURACAO);
  travar(true);
}
