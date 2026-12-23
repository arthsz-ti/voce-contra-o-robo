// O "sistema" de Achados e Perdidos. A pessoa e o robô usam a mesma tela.
import { CAMPOS, CORES, LOCAIS, ROTULOS, conferir } from "./nucleo.js";
import { desenho } from "./desenhos.js";

const AVISOS = ["Sua sessão está quase acabando.", "Há uma atualização do sistema.", "Lembrete: beba água."];
let contador = 0;

export class Balcao {
  constructor(raiz, { proxima, aoMudar = () => {} }) {
    this.raiz = raiz;
    this.proxima = proxima;
    this.aoMudar = aoMudar;
    this.id = `b${++contador}`;
    this.ordem = [...CAMPOS];
    this.rotulos = Object.fromEntries(CAMPOS.map((c) => [c, ROTULOS[c][0]]));
    raiz.innerHTML = `
      <p class="ficha"><span class="numero"></span><span class="texto"></span></p>
      <form autocomplete="off" novalidate><div class="campos"></div>
        <div class="botoes"><button class="guardar" type="submit">Guardar</button>
        <button class="duvida" type="button">Falta informação</button></div></form>
      <p class="retorno" aria-live="polite"></p>
      <div class="prateleira"></div>
      <div class="aviso" role="alertdialog" aria-label="Aviso do sistema" hidden><p></p><button type="button">Fechar aviso</button></div>`;
    this.$ = (s) => raiz.querySelector(s);
    this.$("form").addEventListener("submit", (e) => { e.preventDefault(); this.guardar(); });
    this.$(".duvida").addEventListener("click", () => this.separar());
    this.$(".aviso button").addEventListener("click", () => { this.$(".aviso").hidden = true; });
    this.zerar();
  }

  zerar() {
    this.certas = 0; this.erros = 0; this.separadas = 0;
    this.$(".prateleira").innerHTML = "";
    this.$(".aviso").hidden = true;
    this.dizer("");
    this.desenharCampos();
    this.chamarProxima();
  }

  desenharCampos() {
    const antes = this.valores?.() ?? {};
    const opcoes = (lista) => `<option value="">Escolha</option>${lista.map((o) => `<option>${o}</option>`).join("")}`;
    const controle = {
      objeto: (id) => `<input id="${id}" name="objeto" placeholder="Ex.: Boné">`,
      cor: (id) => `<select id="${id}" name="cor">${opcoes(Object.keys(CORES))}</select>`,
      local: (id) => `<select id="${id}" name="local">${opcoes(LOCAIS)}</select>`,
      hora: (id) => `<input id="${id}" name="hora" placeholder="Ex.: 14:20">`,
    };
    this.$(".campos").innerHTML = this.ordem.map((c) =>
      `<div class="campo"><label for="${this.id}-${c}">${this.rotulos[c]}</label>${controle[c](`${this.id}-${c}`)}</div>`).join("");
    for (const c of CAMPOS) if (antes[c]) this.campo(c).value = antes[c];
  }

  campo(c) { return this.$(`[name=${c}]`); }
  valores() { return this.campo("objeto") ? Object.fromEntries(CAMPOS.map((c) => [c, this.campo(c).value])) : {}; }

  chamarProxima() {
    this.ficha = this.proxima();
    this.raiz.classList.toggle("fim", !this.ficha);
    this.$(".numero").textContent = this.ficha ? `Ficha ${this.ficha.numero}` : "Fim";
    this.$(".texto").textContent = this.ficha ? this.ficha.texto : "Acabaram as fichas.";
    this.$("form").reset();
  }

  guardar() {
    if (!this.ficha || !this.$(".aviso").hidden) return;
    const v = this.valores();
    if (CAMPOS.some((c) => !v[c].trim())) return this.dizer("Preencha os quatro campos.", "ruim");
    if (conferir(this.ficha, v)) {
      this.certas++;
      this.porNaPrateleira(this.ficha.certo);
      this.dizer("Guardado.", "bom");
    } else {
      this.erros++;
      this.dizer(this.ficha.certo ? "Saiu diferente da ficha." : "Essa ficha estava incompleta.", "ruim");
    }
    this.seguir();
  }

  separar() {
    if (!this.ficha || !this.$(".aviso").hidden) return;
    if (this.ficha.certo) { this.erros++; this.dizer("Essa ficha estava completa.", "ruim"); }
    else { this.certas++; this.separadas++; this.dizer("Certo, separada para alguém conferir.", "bom"); }
    this.seguir();
  }

  seguir() { this.chamarProxima(); this.aoMudar(this); }

  porNaPrateleira({ objeto, cor }) {
    const p = this.$(".prateleira");
    p.insertAdjacentHTML("afterbegin", desenho(objeto, CORES[cor].hex));
    while (p.children.length > 24) p.lastElementChild.remove();
  }

  dizer(texto, tipo = "") {
    const r = this.$(".retorno");
    r.textContent = texto;
    r.className = `retorno ${tipo}`;
  }

  // As três formas de atrapalhar.
  trocarLugares() {
    this.ordem = [this.ordem[2], this.ordem[0], this.ordem[3], this.ordem[1]];
    this.desenharCampos();
  }
  mudarNomes() {
    for (const c of CAMPOS) {
      const lista = ROTULOS[c];
      this.rotulos[c] = lista[(lista.indexOf(this.rotulos[c]) + 1) % lista.length];
    }
    this.desenharCampos();
  }
  abrirAviso() {
    this.$(".aviso p").textContent = AVISOS[Math.floor(Math.random() * AVISOS.length)];
    this.$(".aviso").hidden = false;
  }
}
