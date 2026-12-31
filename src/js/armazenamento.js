// Guarda os currículos no localStorage do navegador. Nada é enviado para servidor nenhum.
// O "storage" é injetado para os testes rodarem no Node com um objeto falso.

import { VERSAO_DADOS, gerarId, idValido, novoDocumento } from './modelo.js';

export const CHAVE = 'curriculo-pronto:curriculos:v1';
export const FORMATO_ARQUIVO = 'curriculo-pronto';
export const MAX_DOCUMENTOS = 30;
// Tamanho máximo do arquivo .json importado (30 currículos com foto cabem com folga).
export const LIMITE_ARQUIVO = 8_000_000;
// Prefixo único de tudo o que o site guarda. Em usuario.github.io/<repo>, vários sites dividem a
// mesma origem (e o mesmo localStorage): o prefixo evita colisão, e "apagar" só remove estas chaves.
const PREFIXO = 'curriculo-pronto:';

function estadoInicial() {
  const doc = novoDocumento();
  const docs = Object.create(null);
  docs[doc.id] = doc;
  return { versao: VERSAO_DADOS, ativo: doc.id, ordem: [doc.id], docs };
}

// Aceita o que vier do localStorage (inclusive lixo) e devolve um estado válido.
export function normalizarEstado(bruto) {
  if (!bruto || typeof bruto !== 'object' || !bruto.docs || typeof bruto.docs !== 'object') return estadoInicial();
  // Objetos sem protótipo: uma chave como "__proto__" vinda de fora vira só uma chave ignorada.
  const docs = Object.create(null);
  const ordem = [];
  const idsNaOrdem = Array.isArray(bruto.ordem) ? bruto.ordem.filter(id => typeof id === 'string').slice(0, 200) : [];
  const todos = [...idsNaOrdem, ...Object.keys(bruto.docs).slice(0, 200)];
  for (const id of todos) {
    if (ordem.length >= MAX_DOCUMENTOS) break;
    if (!idValido(id) || !Object.hasOwn(bruto.docs, id) || Object.hasOwn(docs, id)) continue;
    const original = bruto.docs[id];
    if (!original || typeof original !== 'object') continue;
    const doc = novoDocumento({ ...original, id });
    docs[doc.id] = doc;
    ordem.push(doc.id);
  }
  if (ordem.length === 0) return estadoInicial();
  const ativo = typeof bruto.ativo === 'string' && Object.hasOwn(docs, bruto.ativo) ? bruto.ativo : ordem[0];
  return { versao: VERSAO_DADOS, ativo, ordem, docs };
}

export function criarArmazenamento(storage) {
  return {
    carregar() {
      try {
        const texto = storage.getItem(CHAVE);
        if (!texto || typeof texto !== 'string') return { estado: estadoInicial(), novo: true };
        return { estado: normalizarEstado(JSON.parse(texto)), novo: false };
      } catch {
        return { estado: estadoInicial(), novo: true };
      }
    },
    // Devolve true se gravou. Falha (false) quando o navegador bloqueia ou o espaço acabou.
    salvar(estado) {
      try {
        storage.setItem(CHAVE, JSON.stringify(estado));
        return true;
      } catch {
        return false;
      }
    },
    // Apaga tudo o que este site guardou no navegador (currículos, fotos, rascunhos de carta e
    // de mensagem, preferências). Só mexe nas chaves do próprio site.
    apagarTudo() {
      try {
        const chaves = [];
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && k.startsWith(PREFIXO)) chaves.push(k);
        }
        for (const k of chaves) storage.removeItem(k);
        return true;
      } catch {
        return false;
      }
    },
  };
}

// ----- Operações sobre o estado (puras: devolvem um estado novo) -----

// Quantos currículos ainda cabem na lista.
export function vagas(estado) {
  return MAX_DOCUMENTOS - estado.ordem.length;
}

// Com a lista cheia devolve o mesmo estado: nunca apaga um currículo guardado para abrir espaço.
export function adicionarDocumento(estado, parcial = {}) {
  if (vagas(estado) <= 0) return estado;
  const doc = novoDocumento({ ...parcial, id: gerarId() });
  const ordem = [doc.id, ...estado.ordem];
  const docs = Object.create(null);
  docs[doc.id] = doc;
  for (const id of ordem) if (estado.docs[id]) docs[id] = estado.docs[id];
  return { ...estado, ativo: doc.id, ordem, docs };
}

export function duplicarDocumento(estado, id) {
  const original = estado.docs[id];
  if (!original) return estado;
  const copia = JSON.parse(JSON.stringify(original));
  return adicionarDocumento(estado, {
    ...copia,
    titulo: `${original.titulo} (cópia)`.slice(0, 80),
    criadoEm: undefined,
    atualizadoEm: undefined,
  });
}

export function removerDocumento(estado, id) {
  if (!estado.docs[id]) return estado;
  const ordem = estado.ordem.filter(x => x !== id);
  if (ordem.length === 0) return estadoInicial();
  const docs = Object.create(null);
  for (const x of ordem) docs[x] = estado.docs[x];
  return { ...estado, ativo: estado.ativo === id ? ordem[0] : estado.ativo, ordem, docs };
}

export function ativarDocumento(estado, id) {
  return estado.docs[id] ? { ...estado, ativo: id } : estado;
}

// ----- Arquivo .json (exportar e importar) -----

export function exportarArquivo(documentos) {
  const lista = Array.isArray(documentos) ? documentos : [documentos];
  return JSON.stringify(
    {
      formato: FORMATO_ARQUIVO,
      versao: VERSAO_DADOS,
      exportadoEm: new Date().toISOString(),
      curriculos: lista,
    },
    null,
    2
  );
}

// Lê o texto de um arquivo exportado e devolve a lista de documentos (com ids novos).
// Lança Error com mensagem em português se o arquivo não servir.
export function importarArquivo(texto) {
  if (typeof texto !== 'string') throw new Error('Este arquivo está vazio.');
  if (texto.length > LIMITE_ARQUIVO)
    throw new Error('Este arquivo é grande demais para ser um currículo exportado pelo site.');
  if (!texto.trim()) throw new Error('Este arquivo está vazio.');
  let bruto;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error('Este arquivo não é um .json válido.');
  }
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto))
    throw new Error('Este arquivo não tem um currículo dentro.');
  let lista;
  if (bruto.formato === FORMATO_ARQUIVO && Array.isArray(bruto.curriculos)) lista = bruto.curriculos;
  else if (bruto.curriculo && typeof bruto.curriculo === 'object') lista = [bruto];
  else throw new Error('Este arquivo não foi exportado pelo Currículo Pronto.');
  if (typeof bruto.versao === 'number' && bruto.versao > VERSAO_DADOS) {
    throw new Error('Este arquivo foi criado por uma versão mais nova do site. Atualize a página e tente de novo.');
  }
  const docs = lista
    .filter(d => d && typeof d === 'object' && d.curriculo && typeof d.curriculo === 'object')
    .slice(0, MAX_DOCUMENTOS)
    .map(d =>
      novoDocumento({
        titulo: d.titulo,
        modelo: d.modelo,
        cor: d.cor,
        foto: d.foto,
        curriculo: d.curriculo,
        id: gerarId(),
      })
    );
  if (docs.length === 0) throw new Error('Não encontrei nenhum currículo neste arquivo.');
  return docs;
}
