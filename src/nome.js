(function (raiz, fabrica) {
  var N = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null));
  if (typeof module === "object" && module.exports) module.exports = N;
  else raiz.Nome = N;
})(this, function (Idioma) {
// Nome que se arruma (regra 105). O nome sai em NFC e sem invisível; o aviso some quando a pessoa volta a digitar,
// é anunciado (role="status") e o Desfazer devolve o foco ao campo. Limite: maiúscula de até 3 letras ("ANA") vale como sigla.
const MINUSCULAS = new Set(['da', 'das', 'de', 'di', 'do', 'dos', 'du', 'e']);
const MAIUSCULAS = new Set(['ltda', 'me', 'epp', 'eireli', 'mei', 's/a', 'sa', 'cia', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii', 'ix', 'xi']);
const INVISIVEL = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/gu;   // a mesma lista de src/armazenamento.js e do banco
const ESPACO = /[  ᠎ -   　\t\r\n]/g;
const limparNome = (t) => String(t ?? '').replace(ESPACO, ' ').replace(INVISIVEL, '').normalize('NFC').replace(/ {2,}/g, ' ').trim();

const inicial = (p) => p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1);

function arrumarPalavra(p, primeira) {
  if (MAIUSCULAS.has(p) && !primeira) return p.toLocaleUpperCase('pt-BR');
  if (MINUSCULAS.has(p) && !primeira) return p;
  // ana-clara -> Ana-Clara; d'ávila -> D'Ávila
  return p.split(/([-'’])/).map((pedaco, i) => (i % 2 ? pedaco : inicial(pedaco))).join('');
}

function arrumarNome(texto) {
  const limpo = limparNome(texto);
  const letras = limpo.replace(/[^\p{L}]/gu, '');
  if (!letras) return limpo;
  const tudoGrande = letras === letras.toLocaleUpperCase('pt-BR');
  const tudoPequeno = letras === letras.toLocaleLowerCase('pt-BR');
  if (!tudoGrande && !tudoPequeno) return limpo;                    // a pessoa escolheu: não mexe
  if (tudoGrande && letras.length <= 3) return limpo;               // sigla curta ("ONG", "BB"): não mexe
  return limpo.toLocaleLowerCase('pt-BR').split(' ').map((p, i) => arrumarPalavra(p, i === 0)).join(' ');
}

// Na tela: arruma ao sair do campo e oferece Desfazer, que devolve o que a pessoa digitou.
function ligarCampoNome(campo, aviso) {
  let digitado = null, arrumado = null, mantido = false;           // mantido: a pessoa desfez; vale até ela mudar o texto
  let apertouEm = -Infinity, esperando = 0;
  const doc = campo.ownerDocument;
  doc.addEventListener('pointerdown', () => { apertouEm = Date.now(); }, true);   // o blur de quem aperta outro botão vem logo depois: o aviso não pode empurrar esse botão entre o apertar e o soltar
  aviso.setAttribute('role', 'status');
  const apagarAviso = () => { aviso.replaceChildren(); digitado = null; clearTimeout(esperando); esperando = 0; };
  function mostrarAviso() {
    esperando = 0;
    if (digitado === null) return;
    aviso.append(Idioma.t('nome.arrumei') + ' ');
    const desfazer = campo.ownerDocument.createElement('button');
    desfazer.type = 'button'; desfazer.textContent = Idioma.t('nome.desfazer');
    desfazer.addEventListener('click', () => { campo.value = digitado; mantido = true; apagarAviso(); campo.focus(); });
    aviso.append(desfazer);
  }
  campo.addEventListener('blur', () => {
    if (mantido || campo.value === arrumado) return;                // desfeito, ou entrou e saiu sem mexer: o aviso e o Desfazer ficam
    apagarAviso();
    const antes = campo.value, novo = arrumarNome(antes);
    campo.value = novo; arrumado = novo;
    if (novo === limparNome(antes)) return;                         // só espaço ou invisível mudou: sem aviso
    digitado = antes.trim();
    if (Date.now() - apertouEm > 1000) { mostrarAviso(); return; }
    const ir = () => { clearTimeout(esperando); doc.removeEventListener('click', ir); if (esperando) mostrarAviso(); };   // apertou outro botão: o aviso espera o clique dele (ou 1 s)
    doc.addEventListener('click', ir); esperando = setTimeout(ir, 1000);
  });
  campo.addEventListener('input', () => { mantido = false; arrumado = null; apagarAviso(); });   // texto novo: o Desfazer velho não vale mais
}
  return { arrumarNome, limparNome, ligarCampoNome };
});
