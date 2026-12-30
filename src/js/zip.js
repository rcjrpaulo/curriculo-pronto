// Gerador de arquivo ZIP mínimo (sem compressão, método "store"), suficiente para montar um .docx.
// Funciona no navegador e no Node, sem dependência.

let TABELA_CRC = null;

function tabelaCrc() {
  if (TABELA_CRC) return TABELA_CRC;
  TABELA_CRC = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    TABELA_CRC[n] = c >>> 0;
  }
  return TABELA_CRC;
}

export function crc32(bytes) {
  const t = tabelaCrc();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function utf8(texto) {
  return new TextEncoder().encode(texto);
}

function dataDos(d) {
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const dia = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { hora, dia };
}

// arquivos: [{ nome: 'word/document.xml', dados: Uint8Array | string }]
export function criarZip(arquivos, quando = new Date()) {
  const { hora, dia } = dataDos(quando);
  const entradas = arquivos.map((a) => {
    const dados = typeof a.dados === 'string' ? utf8(a.dados) : a.dados;
    return { nome: utf8(a.nome), dados, crc: crc32(dados) };
  });

  const tamanhoLocais = entradas.reduce((s, x) => s + 30 + x.nome.length + x.dados.length, 0);
  const tamanhoCentral = entradas.reduce((s, x) => s + 46 + x.nome.length, 0);
  const saida = new Uint8Array(tamanhoLocais + tamanhoCentral + 22);
  const v = new DataView(saida.buffer);
  let pos = 0;
  const deslocamentos = [];

  for (const x of entradas) {
    deslocamentos.push(pos);
    v.setUint32(pos, 0x04034b50, true);
    v.setUint16(pos + 4, 20, true); // versão necessária
    v.setUint16(pos + 6, 0x0800, true); // nomes em UTF-8
    v.setUint16(pos + 8, 0, true); // sem compressão
    v.setUint16(pos + 10, hora, true);
    v.setUint16(pos + 12, dia, true);
    v.setUint32(pos + 14, x.crc, true);
    v.setUint32(pos + 18, x.dados.length, true);
    v.setUint32(pos + 22, x.dados.length, true);
    v.setUint16(pos + 26, x.nome.length, true);
    v.setUint16(pos + 28, 0, true);
    saida.set(x.nome, pos + 30);
    saida.set(x.dados, pos + 30 + x.nome.length);
    pos += 30 + x.nome.length + x.dados.length;
  }

  const inicioCentral = pos;
  entradas.forEach((x, i) => {
    v.setUint32(pos, 0x02014b50, true);
    v.setUint16(pos + 4, 20, true);
    v.setUint16(pos + 6, 20, true);
    v.setUint16(pos + 8, 0x0800, true);
    v.setUint16(pos + 10, 0, true);
    v.setUint16(pos + 12, hora, true);
    v.setUint16(pos + 14, dia, true);
    v.setUint32(pos + 16, x.crc, true);
    v.setUint32(pos + 20, x.dados.length, true);
    v.setUint32(pos + 24, x.dados.length, true);
    v.setUint16(pos + 28, x.nome.length, true);
    v.setUint16(pos + 30, 0, true); // extra
    v.setUint16(pos + 32, 0, true); // comentário
    v.setUint16(pos + 34, 0, true); // disco
    v.setUint16(pos + 36, 0, true); // atributos internos
    v.setUint32(pos + 38, 0, true); // atributos externos
    v.setUint32(pos + 42, deslocamentos[i], true);
    saida.set(x.nome, pos + 46);
    pos += 46 + x.nome.length;
  });

  v.setUint32(pos, 0x06054b50, true);
  v.setUint16(pos + 4, 0, true);
  v.setUint16(pos + 6, 0, true);
  v.setUint16(pos + 8, entradas.length, true);
  v.setUint16(pos + 10, entradas.length, true);
  v.setUint32(pos + 12, pos - inicioCentral, true);
  v.setUint32(pos + 16, inicioCentral, true);
  v.setUint16(pos + 20, 0, true);
  return saida;
}

// Leitor simples, usado nos testes para conferir o que foi gravado.
export function lerZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fim = bytes.length - 22;
  if (v.getUint32(fim, true) !== 0x06054b50) throw new Error('fim do ZIP não encontrado');
  const total = v.getUint16(fim + 10, true);
  let pos = v.getUint32(fim + 16, true);
  const dec = new TextDecoder();
  const arquivos = [];
  for (let i = 0; i < total; i++) {
    if (v.getUint32(pos, true) !== 0x02014b50) throw new Error('diretório central corrompido');
    const crc = v.getUint32(pos + 16, true);
    const tamanho = v.getUint32(pos + 24, true);
    const tamNome = v.getUint16(pos + 28, true);
    const local = v.getUint32(pos + 42, true);
    const nome = dec.decode(bytes.subarray(pos + 46, pos + 46 + tamNome));
    const tamNomeLocal = v.getUint16(local + 26, true);
    const tamExtraLocal = v.getUint16(local + 28, true);
    const inicio = local + 30 + tamNomeLocal + tamExtraLocal;
    const dados = bytes.subarray(inicio, inicio + tamanho);
    arquivos.push({ nome, dados, crc, crcConfere: crc32(dados) === crc });
    pos += 46 + tamNome + v.getUint16(pos + 30, true) + v.getUint16(pos + 32, true);
  }
  return arquivos;
}
