// Regras do jogo, sem tela: gera as fichas, lê o texto delas e reconhece campos.

export const OBJETOS = [
  { nome: "Guarda-chuva", g: "m" }, { nome: "Violão", g: "m" },
  { nome: "Boné", g: "m" }, { nome: "Skate", g: "m" },
  { nome: "Patinho", g: "m" }, { nome: "Livro", g: "m" },
  { nome: "Câmera", g: "f" }, { nome: "Mochila", g: "f" },
  { nome: "Chave", g: "f" }, { nome: "Caneca", g: "f" },
];

export const CORES = {
  Azul: { m: "azul", f: "azul", hex: "#2f6bff" },
  Vermelho: { m: "vermelho", f: "vermelha", hex: "#e2352b" },
  Amarelo: { m: "amarelo", f: "amarela", hex: "#f5b400" },
  Verde: { m: "verde", f: "verde", hex: "#1f9d55" },
  Roxo: { m: "roxo", f: "roxa", hex: "#8a3fd1" },
  Rosa: { m: "rosa", f: "rosa", hex: "#f0609e" },
  Preto: { m: "preto", f: "preta", hex: "#3a3646" },
};

export const LOCAIS = ["Plataforma 1", "Plataforma 2", "Bilheteria", "Catraca", "Escada rolante", "Vagão 4"];

export const CAMPOS = ["objeto", "cor", "local", "hora"];

// Nomes que o robô já conhece para cada campo.
const APELIDOS = {
  objeto: ["objeto", "item", "o que e"],
  cor: ["cor", "coloracao"],
  local: ["local", "lugar", "onde estava"],
  hora: ["hora", "horario", "que horas"],
};

// Rótulos usados quando alguém muda os nomes da tela. O último de cada lista
// não está nos apelidos: ali o robô precisa olhar o campo para entender.
export const ROTULOS = {
  objeto: ["Objeto", "Item", "Coisa achada"],
  cor: ["Cor", "Coloração", "Pintura"],
  local: ["Local", "Onde estava", "Cantinho"],
  hora: ["Hora", "Horário", "Momento"],
};

export const normalizar = (t) =>
  String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// Sorteio com semente: a mesma semente gera sempre as mesmas fichas.
export function sorteador(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const minuscula = (t) => t[0].toLowerCase() + t.slice(1);
const doisDigitos = (n) => String(n).padStart(2, "0");
const naOuNo = (local) => (local.startsWith("Vagão") ? "no " : "na ") + minuscula(local);

function horaEscrita(h, m, sorte) {
  if (m === 0) return `${h}h`;
  if (m === 30 && h < 12 && sorte() < 0.6) return `${h} e meia da manhã`;
  return sorte() < 0.5 ? `${h}h${doisDigitos(m)}` : `${h}:${doisDigitos(m)}`;
}

export function gerarFicha(sorte, numero) {
  const um = (lista) => lista[Math.floor(sorte() * lista.length)];
  const objeto = um(OBJETOS);
  const cor = um(Object.keys(CORES));
  const local = um(LOCAIS);
  const h = 6 + Math.floor(sorte() * 16);
  const m = um([0, 10, 15, 20, 30, 40, 45, 50]);

  const certo = { objeto: objeto.nome, cor, local, hora: `${doisDigitos(h)}:${doisDigitos(m)}` };
  const artigo = objeto.g === "m" ? "um" : "uma";
  const coisa = `${artigo} ${minuscula(objeto.nome)}`;
  const pintada = `${coisa} ${CORES[cor][objeto.g]}`;
  const quando = horaEscrita(h, m, sorte);
  const onde = naOuNo(local);

  // De vez em quando a ficha vem com problema. O certo é não inventar.
  if (numero > 1 && sorte() < 0.14) {
    const outro = LOCAIS[(LOCAIS.indexOf(local) + 2) % LOCAIS.length];
    const texto = um([
      `Achei ${coisa} ${onde}, lá pelas ${quando}. Esqueci de anotar a cor.`,
      `Encontrei ${pintada} ${onde}. A hora borrou no papel.`,
      `Era ${pintada}, às ${quando}. Estava ${onde} ou ${naOuNo(outro)}?`,
    ]);
    return { numero, texto, certo: null };
  }

  const texto = um([
    `Achei ${pintada} ${onde}, às ${quando}.`,
    `Tinha ${pintada} ${onde}. Eram ${quando}.`,
    `Às ${quando} um passageiro entregou ${pintada} que estava ${onde}.`,
    `Deixaram ${pintada} ${onde} por volta das ${quando}.`,
  ]);
  return { numero, texto, certo };
}

const achar = (texto, opcoes) => opcoes.filter(([, termos]) =>
  termos.some((termo) => new RegExp(`(^|[^a-z0-9])${termo}($|[^a-z0-9])`).test(texto))).map(([nome]) => nome);

export function lerHora(texto) {
  const t = normalizar(texto);
  const horas = [];
  for (const [, h, m] of t.matchAll(/(?:^|\D)(\d{1,2})(?:h|:)(\d{2})?(?!\d)/g)) horas.push([+h, +(m || 0)]);
  for (const [, h] of t.matchAll(/(?:^|\D)(\d{1,2}) e meia/g)) horas.push([+h, 30]);
  if (horas.length !== 1) return null;
  const [h, m] = horas[0];
  return h < 24 && m < 60 ? `${doisDigitos(h)}:${doisDigitos(m)}` : null;
}

// Lê a ficha. Se faltar um dado, ou aparecer mais de uma resposta, diz qual.
export function lerFicha(texto) {
  const t = normalizar(texto);
  const unico = (lista) => (lista.length === 1 ? lista[0] : null);
  const dados = {
    objeto: unico(achar(t, OBJETOS.map((o) => [o.nome, [normalizar(o.nome)]]))),
    cor: unico(achar(t, Object.entries(CORES).map(([nome, c]) => [nome, [c.m, c.f]]))),
    local: unico(achar(t, LOCAIS.map((l) => [l, [normalizar(l)]]))),
    hora: lerHora(texto),
  };
  return { dados, duvida: CAMPOS.filter((c) => !dados[c]) };
}

// Descobre o que é um campo: primeiro pelo nome, depois pelo que ele aceita.
export function reconhecerCampo({ rotulo, opcoes = [], dica = "" }) {
  const r = normalizar(rotulo);
  for (const campo of CAMPOS) if (APELIDOS[campo].includes(r)) return { campo, como: "nome" };
  const o = opcoes.map(normalizar);
  if (o.includes("azul")) return { campo: "cor", como: "opções" };
  if (o.includes("catraca")) return { campo: "local", como: "opções" };
  if (/\d/.test(dica)) return { campo: "hora", como: "exemplo" };
  if (dica) return { campo: "objeto", como: "exemplo" };
  return null;
}

export function conferir(ficha, digitado) {
  if (!ficha.certo) return false;
  const hora = /^\d{3,4}$/.test(digitado.hora.trim())
    ? digitado.hora.trim().replace(/(\d{2})$/, ":$1") : digitado.hora;
  const horaLida = lerHora(/^\d{1,2}$/.test(hora.trim()) ? `${hora}h` : hora);
  const soLetras = (t) => normalizar(t).replace(/[^a-z]/g, "");
  return soLetras(digitado.objeto) === soLetras(ficha.certo.objeto)
    && digitado.cor === ficha.certo.cor && digitado.local === ficha.certo.local && horaLida === ficha.certo.hora;
}
