// Foto enviada perde a localização e os dados da câmera (privacidade 43). AINDA NÃO PROVADO NO SERVIDOR: a limpeza roda aqui, no aparelho, e é conferida com fotos montadas byte a byte; o SQL do arquivo de regras (nome sorteado e formato limpo na vitrine pública, painel `foto_publica_sem_limpeza`) e o redesenho de HEIC e WebP no navegador (`createImageBitmap`) não foram rodados num banco nem num celular real. Onde a descrição da regra e esta nota divergem, vale a nota: `tirarMetadadosJpeg`, `tirarMetadadosPng`, `temMetadados`, `nomeSorteado` e `nomeDeFotoOk` seguem os mesmos nomes; o que muda: (1) em vez de jogar `Error` com o texto do motor, cada função devolve `{ erro: "frase" }` (e `temMetadados` devolve `true` para o que não deu para ler, que conta como sujo); (2) tudo que vinha DEPOIS do fim do JPEG (`FFD9`) seguia junto, e é ali que celulares guardam uma segunda foto com o Exif inteiro (miniatura, foto em movimento): agora o arquivo termina no `FFD9`; (3) o JPEG com mais de uma varredura (progressivo) perdia a conta no primeiro `FFDA`, e um bloco de metadados entre duas varreduras ficava: agora a leitura continua marcador a marcador até o fim; (4) marcadores sem tamanho (`FFD0` a `FFD7`, `FF01`) e `FF` de enchimento desmontavam a leitura ("JPEG quebrado" em foto boa): agora são tratados; (5) a orientação do Exif era lida sem conferir o tamanho do bloco e podia devolver qualquer número (0, 99, 65535): agora só vale de 1 a 8, o resto vira 1, e um bloco curto ou que aponta para fora não derruba; (6) o PNG sem `IEND` passava como limpo: agora é "PNG cortado"; (7) `nomeSorteado` aceitava qualquer `conta` (`"../x"`): agora a pasta precisa ser um UUID, como a política do banco exige, e o identificador sorteado pode ser passado (`uuid`) para teste; (8) entrada que não é `Uint8Array`, vazia ou com mais de 30 MB volta como "Não deu para ler". A limpeza é por lista do que FICA, não do que sai (quem não está na lista sai, inclusive o que a nota não conhece): no JPEG ficam só os blocos da imagem (tabelas, quadro, varredura, `DRI`), o `APP0` JFIF de 16 bytes (sem miniatura) e o `APP14` Adobe de 14 bytes (sem ele o JPEG CMYK sai com as cores trocadas); saem Exif, XMP, ICC, Photoshop, o comentário, qualquer `APPn` e os marcadores `JPGn` e reservados; no PNG ficam os blocos de imagem (`IHDR`, `PLTE`, `IDAT`, `IEND`, qualquer bloco crítico de nome em maiúscula, `tRNS`, `gAMA`, `cHRM`, `sRGB`, `sBIT`, `bKGD`, `hIST`, `pHYs` e os de animação) e sai o resto (`tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`, `iCCP`, `sPLT` e qualquer bloco privado); o perfil de cor sai junto (a foto pode ficar um pouco diferente em tela de cor larga). `nomeDeFotoOk` agora confere `UUID/UUID.jpg` ou `.png` inteiro (antes só o final: `maria-silva/<uuid>.jpg` e `../../x/<uuid>.png` passavam), e `nomeSorteado` sem `randomUUID` (endereço sem https) devolve `{ erro }` em vez do erro do motor. A demonstração diz "use JPEG ou PNG" para o que não é um nem outro Limites conhecidos: a lista dos blocos que ficam foi montada de memória da especificação e de fotos montadas byte a byte, não de arquivos de câmeras reais; um JPEG com `APP0` JFIF com miniatura perde a miniatura (e a pré-visualização de alguns programas antigos); o PNG `iCCP` sai e a cor pode mudar em tela de cor larga. Não cobre: HEIC e WebP (o app redesenha em JPEG no navegador), o SQL, o painel, foto com localização escrita na própria imagem, e conferir o CRC do PNG.
const MAX_BYTES_P43 = 31457280;
const ILEGIVEL_P43 = 'Não deu para ler: a foto precisa ser um arquivo de até 30 MB.';
const UUID_P43 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BLOCOS_PNG_FICAM_P43 = ['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'bKGD', 'hIST', 'pHYs', 'acTL', 'fcTL', 'fdAT'];
const EXTENSAO_P43 = Object.freeze({ 'image/jpeg': 'jpg', 'image/png': 'png' });
function bytesOkP43(b) {
  try { return b instanceof Uint8Array && b.length >= 2 && b.length <= MAX_BYTES_P43; } catch (e) { return false; }
}
function juntarP43(partes) {
  let total = 0;
  for (const p of partes) total += p.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}
function orientacaoP43(d) {
  if (d[0] !== 0x45 || d[1] !== 0x78 || d[2] !== 0x69 || d[3] !== 0x66) return null;
  const t = d.subarray(6), le = t[0] === 0x49;
  if (!le && t[0] !== 0x4d) return null;
  const u16 = (o) => (le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]);
  const u32 = (o) => (le ? (t[o] | (t[o + 1] << 8) | (t[o + 2] << 16) | (t[o + 3] << 24)) >>> 0 : ((t[o] << 24) | (t[o + 1] << 16) | (t[o + 2] << 8) | t[o + 3]) >>> 0);
  const ifd = u32(4);
  const n = u16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : null; }
  }
  return null;
}
// Segmento que só guarda números (tabela de quantização, intervalo de reinício, número de linhas, condicionamento aritmético): o que passa do tamanho que o formato diz é lugar de esconder texto, e sai.
function aparaSegmentoP43(tipo, seg) {
  const d = seg.subarray(4);
  let util = d.length;
  if (tipo === 0xdd || tipo === 0xdc) util = Math.min(util, 2);
  else if (tipo === 0xcc) { let o = 0; while (o + 2 <= util && o < 16 && d[o] >> 4 <= 1 && (d[o] & 15) <= 3) o += 2; if (o > 0) util = o; }   // pares (tipo e tabela, valor): para no primeiro par que não pode ser de tabela
  else if (tipo === 0xdb) { let o = 0; while (o < util && d[o] >> 4 <= 1 && o + (d[o] >> 4 ? 129 : 65) <= util) o += d[o] >> 4 ? 129 : 65; if (o > 0) util = o; }   // sem nenhuma tabela inteira não há como saber onde acaba: fica como veio
  if (util === d.length) return seg;
  const novo = new Uint8Array(4 + util);
  novo.set(seg.subarray(0, 2)); novo[2] = (util + 2) >> 8; novo[3] = (util + 2) & 255; novo.set(d.subarray(0, util), 4);
  return novo;
}
function tirarMetadadosJpegP43(b) {
  if (!bytesOkP43(b)) return { erro: ILEGIVEL_P43 };
  if (b[0] !== 0xff || b[1] !== 0xd8) return { erro: 'Não é JPEG.' };
  const partes = [b.subarray(0, 2)], n = b.length;
  let i = 2, orientacao = 1, imagem = false, fim = false;
  while (!fim) {
    if (i + 2 > n) return { erro: 'JPEG cortado.' };
    if (b[i] !== 0xff) return { erro: 'JPEG quebrado.' };
    while (i + 1 < n && b[i + 1] === 0xff) i++;
    if (i + 2 > n) return { erro: 'JPEG cortado.' };
    const tipo = b[i + 1];
    if (tipo === 0xd9) { if (!imagem) return { erro: 'JPEG sem imagem.' }; partes.push(b.subarray(i, i + 2)); fim = true; break; }
    if (tipo === 0xd8) return { erro: 'JPEG quebrado.' };
    if (tipo === 0x01 || (tipo >= 0xd0 && tipo <= 0xd7)) { partes.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > n) return { erro: 'JPEG cortado.' };
    const tam = (b[i + 2] << 8) | b[i + 3];
    if (tam < 2 || i + 2 + tam > n) return { erro: 'JPEG cortado.' };
    const seg = b.subarray(i, i + 2 + tam);
    if (tipo === 0xe1) orientacao = orientacaoP43(seg.subarray(4)) || orientacao;
    const jfif = tipo === 0xe0 && seg.length === 18 && seg[4] === 0x4a && seg[5] === 0x46 && seg[6] === 0x49 && seg[7] === 0x46 && seg[8] === 0;
    const adobe = tipo === 0xee && seg.length === 16 && seg[4] === 0x41 && seg[5] === 0x64 && seg[6] === 0x6f && seg[7] === 0x62 && seg[8] === 0x65;
    if ((tipo >= 0xc0 && tipo <= 0xcf && tipo !== 0xc8) || (tipo >= 0xdb && tipo <= 0xdf) || tipo === 0xda || jfif || adobe) partes.push(aparaSegmentoP43(tipo, seg));
    i += 2 + tam;
    if (tipo === 0xda) {
      imagem = true;
      let j = i;
      while (j + 1 < n && !(b[j] === 0xff && b[j + 1] !== 0 && b[j + 1] !== 0xff && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j++;
      if (j + 1 >= n) return { erro: 'JPEG cortado.' };
      partes.push(b.subarray(i, j));
      i = j;
    }
  }
  const bytes = juntarP43(partes);
  return { bytes, orientacao, removidos: n - bytes.length };
}
function tirarMetadadosPngP43(b) {
  if (!bytesOkP43(b)) return { erro: ILEGIVEL_P43 };
  const ASSINATURA = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!ASSINATURA.every((x, k) => b[k] === x)) return { erro: 'Não é PNG.' };
  const partes = [b.subarray(0, 8)], n = b.length;
  let i = 8, iend = false;
  while (i + 12 <= n && !iend) {
    const tam = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const nome = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (i + 12 + tam > n) return { erro: 'PNG cortado.' };
    if (BLOCOS_PNG_FICAM_P43.includes(nome)) partes.push(b.subarray(i, i + 12 + tam));   // só os blocos que o desenho precisa; nome de bloco crítico que o formato não conhece (EXIF, TEXT, GPS1 em maiúscula) não é desenho: sai também
    i += 12 + tam;
    if (nome === 'IEND') iend = true;
  }
  if (!iend) return { erro: 'PNG cortado.' };
  const bytes = juntarP43(partes);
  return { bytes, removidos: n - bytes.length };
}
function temMetadadosP43(b) {
  if (!bytesOkP43(b)) return true;
  const r = b[0] === 0xff && b[1] === 0xd8 ? tirarMetadadosJpegP43(b) : b[0] === 137 && b[1] === 80 ? tirarMetadadosPngP43(b) : null;
  return r === null || r.erro !== undefined || r.removidos > 0;
}
function nomeSorteadoP43(conta, mimetype, uuid) {
  if (typeof conta !== 'string' || !UUID_P43.test(conta)) return { erro: 'A conta precisa ser um identificador sorteado (UUID).' };
  const ext = typeof mimetype === 'string' ? EXTENSAO_P43[mimetype] : undefined;
  if (ext === undefined || !Object.prototype.hasOwnProperty.call(EXTENSAO_P43, mimetype)) return { erro: 'Formato não aceito: use JPEG ou PNG.' };
  let id = uuid;
  if (id === undefined) { try { id = crypto.randomUUID(); } catch (e) { return { erro: 'Este aparelho não sorteia o nome: abra o app pelo endereço seguro (https).' }; } }
  if (typeof id !== 'string' || !UUID_P43.test(id)) return { erro: 'O identificador sorteado precisa ser um UUID.' };
  return { nome: conta + '/' + id + '.' + ext };
}
function nomeDeFotoOkP43(nome) {
  if (typeof nome !== 'string' || nome.length > 120) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png)$/.test(nome);
}
