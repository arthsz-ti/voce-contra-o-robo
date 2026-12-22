import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CAMPOS, CORES, LOCAIS, ROTULOS, conferir, gerarFicha, lerFicha, reconhecerCampo, sorteador } from "../publico/nucleo.js";

const casos = JSON.parse(readFileSync(new URL("casos.json", import.meta.url)));

test("lê as fichas de exemplo", () => {
  for (const { texto, dados } of casos) assert.deepEqual(lerFicha(texto).dados, dados, texto);
});

test("lê certo 20 mil fichas sorteadas e percebe todas as incompletas", () => {
  const sorte = sorteador(2027);
  for (let i = 1; i <= 20000; i++) {
    const ficha = gerarFicha(sorte, i);
    const { dados, duvida } = lerFicha(ficha.texto);
    if (ficha.certo) assert.deepEqual(dados, ficha.certo, ficha.texto);
    else assert.equal(duvida.length, 1, ficha.texto);
  }
});

test("a mesma semente gera as mesmas fichas", () => {
  const dez = () => { const s = sorteador(5); return Array.from({ length: 10 }, (_, i) => gerarFicha(s, i + 1)); };
  assert.deepEqual(dez(), dez());
});

test("reconhece cada campo com qualquer um dos nomes", () => {
  const tela = { objeto: { dica: "Ex.: Boné" }, hora: { dica: "Ex.: 14:20" }, cor: { opcoes: Object.keys(CORES) }, local: { opcoes: LOCAIS } };
  for (const campo of CAMPOS) for (const rotulo of ROTULOS[campo]) assert.equal(reconhecerCampo({ rotulo, ...tela[campo] }).campo, campo, rotulo);
});

test("a pessoa pode digitar a hora e o objeto do jeito dela", () => {
  const ficha = { certo: { objeto: "Guarda-chuva", cor: "Azul", local: "Catraca", hora: "09:00" } };
  const v = { cor: "Azul", local: "Catraca" };
  for (const hora of ["9h", "9", "09:00", "9:00", "0900", "900"]) assert.ok(conferir(ficha, { ...v, objeto: "guarda chuva", hora }), hora);
  assert.ok(!conferir(ficha, { ...v, objeto: "Guarda-chuva", hora: "9h10" }));
  assert.ok(!conferir({ certo: null }, { ...v, objeto: "Guarda-chuva", hora: "9h" }));
});
