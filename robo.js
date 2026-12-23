// O robô só enxerga a tela: lê o texto, procura os campos, preenche e clica.
// Ele não recebe a resposta certa nem conversa com as regras do balcão.
import { lerFicha, reconhecerCampo } from "./nucleo.js";

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Robo {
  constructor(raiz, { passo = 130, mao = null, contar = () => {} } = {}) {
    Object.assign(this, { raiz, passo, mao, contar, ligado: false, contornos: 0 });
    this.conhecidos = new Set();
    if (mao) mao.style.transitionDuration = `${Math.min(passo * 0.6, 500)}ms`;
  }

  async ir(alvo, texto) {
    if (texto) this.contar(texto);
    if (!this.passo) return;
    if (this.mao && alvo) {
      const a = alvo.getBoundingClientRect();
      const b = this.mao.parentElement.getBoundingClientRect();
      this.mao.style.transform = `translate(${a.left - b.left + Math.min(a.width * 0.6, 150)}px,${a.top - b.top + a.height * 0.45}px)`;
    }
    await esperar(this.passo);
  }

  async fecharAviso() {
    const aviso = this.raiz.querySelector(".aviso");
    if (aviso.hidden) return;
    const botao = aviso.querySelector("button");
    await this.ir(botao, "Apareceu um aviso. Vou fechar.");
    botao.click();
    this.contornos++;
  }

  procurarCampos() {
    const achados = {};
    for (const label of this.raiz.querySelectorAll("label")) {
      const controle = this.raiz.querySelector(`#${label.htmlFor}`);
      const r = reconhecerCampo({
        rotulo: label.textContent,
        opcoes: [...(controle.options ?? [])].map((o) => o.text),
        dica: controle.placeholder ?? "",
      });
      if (r) achados[r.campo] = { ...r, controle, rotulo: label.textContent };
    }
    return achados;
  }

  // Se os campos mudaram desde a última olhada, para e procura de novo.
  async notarMudanca() {
    const tela = [...this.raiz.querySelectorAll("label")].map((l) => l.textContent).join();
    const mudou = this.tela && this.tela !== tela;
    this.tela = tela;
    if (!mudou) return;
    this.contornos++;
    await this.ir(this.raiz.querySelector(".campos"), "A tela mudou. Procurando os campos de novo.");
  }

  async umaFicha() {
    const texto = this.raiz.querySelector(".texto");
    const { dados, duvida } = lerFicha(texto.textContent);
    await this.ir(texto, "Lendo a ficha.");
    await this.fecharAviso();
    if (duvida.length) {
      const botao = this.raiz.querySelector(".duvida");
      await this.ir(botao, `Não tenho certeza sobre: ${duvida.join(", ")}. Não vou inventar.`);
      await this.fecharAviso();
      if (this.ligado) botao.click();
      return;
    }
    for (const campo of Object.keys(dados)) {
      if (!this.ligado) return;
      await this.fecharAviso();
      await this.notarMudanca();
      let alvo = this.procurarCampos()[campo];
      const novo = alvo.como !== "nome" && !this.conhecidos.has(alvo.rotulo);
      if (novo) {
        this.conhecidos.add(alvo.rotulo);
        this.contornos++;
        await this.ir(alvo.controle, `"${alvo.rotulo}"? Pelo que o campo aceita, é ${campo}.`);
      }
      await this.ir(alvo.controle, `${alvo.rotulo}: ${dados[campo]}`);
      if (!this.ligado) return;
      alvo = this.procurarCampos()[campo]; // a tela pode ter mudado no caminho
      alvo.controle.value = dados[campo];
      alvo.controle.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const botao = this.raiz.querySelector(".guardar");
    await this.ir(botao, "Guardando.");
    await this.fecharAviso();
    if (this.ligado) botao.click();
  }

  async trabalhar(limite = Infinity) {
    this.ligado = true;
    for (let i = 0; i < limite && this.ligado && !this.raiz.classList.contains("fim"); i++) {
      await this.umaFicha();
      if (!this.passo && i % 10 === 9) await esperar(0); // deixa a tela respirar
    }
    this.ligado = false;
  }

  parar() { this.ligado = false; }
}
