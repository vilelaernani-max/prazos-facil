// Nenhuma chave secreta no código, com uma busca automática em cada envio (segurança 3). AINDA NÃO PROVADO NO SERVIDOR: o `gitleaks-action` só roda de verdade no GitHub (e numa conta de organização ele pede licença), a busca no histórico inteiro (`gitleaks detect`) e a Push protection só se provam no repositório de verdade, e a troca da chave que vazou é trabalho de gente; aqui a busca é o código desta nota, rodada sobre arquivos de exemplo com chaves de mentira montadas na hora, e o arquivo `segredos.yml`, o `.gitignore` e o `.env.exemplo` são conferidos como texto. O código do Ernani é configuração, sem função para atacar; onde ele falha: (1) o `segredos.yml` usa `actions/checkout@v4` e `gitleaks-action@v2`, versões soltas, o que a regra 22 do próprio Ernani manda não fazer (uma versão nova maliciosa rodaria com as chaves do repositório): a nota 22 acusa, e quem copia a regra 3 deve prender as duas ao commit inteiro; (2) o texto da regra não diz o que a busca procura: sem um conferidor, um `.env` esquecido, uma chave de serviço do Supabase (o `eyJ...` com `role` igual a `service_role`) ou uma senha de banco numa URL passam sem ninguém olhar. Onde a descrição da regra e esta nota divergem, vale a nota: `buscarSegredos(arquivos)` recebe uma lista de `{ caminho, texto }` e devolve uma frase por achado, no formato `caminho:linha: tipo (começa com "abcd", 40 letras)`, mostrando no máximo 4 letras do segredo (nunca ele inteiro): chave da AWS, token do GitHub, chave de pagamento `live`, chave `sb_secret_` e `service_role` do Supabase, chave da API do Claude e parecidas, chave do Mercado Pago, chave da ElevenLabs (`sk_` e 48 letras hexadecimais), bloco de chave privada (inclusive o `PGP PRIVATE KEY BLOCK`), URL de banco com senha (`postgres`, `mysql`, `mariadb`, `mongodb`, `mongodb+srv`, `redis` e `amqp`), e atribuição de `senha`, `token`, `secret`, `api_key` ou `chave` com valor comprido que não é modelo, também sem aspas no começo da linha (`.env`, `export X=...` do `.envrc` e YAML como `service_role_key: ...`, só quando o valor tem um número no meio, para não acusar um nome de variável) (SEU, SUA, EXEMPLO, xxx, ..., a palavra SENHA sozinha); a chave publicável (`sb_publishable_`) e o `anon` do Supabase não são acusados; arquivo `.env` ou `.envrc` (menos `.env.exemplo`) e arquivo de chave (`.pem`, `.key`, `id_rsa`) são acusados só por existirem; um arquivo com mais de 2.000.000 de letras ou que não é texto é acusado como "não deu para conferir" (falha para o lado seguro); `conferirGitignore(texto)` pede `.env` ignorado e sem `!.env` depois; `conferirEnvExemplo(texto)` acusa `NOME=valor` com valor de verdade; `conferirWorkflowSegredos(texto)` pede o `gitleaks`, `fetch-depth: 0` (sem o histórico a busca não olha commit antigo), `push` e `pull_request`, `permissions` com `contents: read`, e acusa `continue-on-error: true`, `|| true` e `if: false`. Texto hostil volta como frase pronta, nunca como erro do motor. Limites conhecidos (heurística de texto, não leitura de YAML nem do histórico do Git): segredo sem formato conhecido e sem nome de campo (uma senha solta numa linha) não é achado; chave codificada, quebrada em duas linhas ou escondida em arquivo binário não é achada; o achado de atribuição pode ser falso positivo (leia a linha antes de trocar a chave); o `anon` do Supabase só é reconhecido se o payload decodificar. Não cobre: o histórico de commits, a licença do gitleaks, a Push protection e trocar a chave que vazou.
const MAX_ARQUIVOS_G3 = 20000;
const MAX_LETRAS_G3 = 2000000;
const MAX_ACHADOS_G3 = 200;
const MAX_YML_G3 = 20000;
const ILEGIVEL_G3 = 'Não deu para ler: passe uma lista de { caminho, texto } com até 20.000 arquivos de texto.';
const ILEGIVEL_TEXTO_G3 = 'Não deu para ler: o arquivo precisa ser um texto de até 20.000 letras.';
const MODELO_G3 = /^(?:SEU|SUA|EXEMPLO|xxx|\.\.\.|<|troque|coloque|\$\{|process\.env|import\.meta|%|\{\{|(?:SENHA|PASSWORD)$)/i;
const REGRAS_G3 = [
  ['chave de acesso da AWS', new RegExp('\\bA[KS]IA[0-9A-Z]{16}\\b'), 0],
  ['token do GitHub', new RegExp('\\bgh[pousr]_[A-Za-z0-9]{36,}'), 0],
  ['token do GitHub (fino)', new RegExp('\\bgithub_' + 'pat_[A-Za-z0-9_]{22,}'), 0],
  ['chave secreta de pagamento', new RegExp('\\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}'), 0],
  ['chave de API do Google', new RegExp('\\bAI' + 'za[0-9A-Za-z_-]{35}'), 0],
  ['segredo de webhook (whsec)', new RegExp('\\bwh' + 'sec_[A-Za-z0-9]{16,}'), 0],
  ['token do Slack', new RegExp('\\bxox[abprs]-[A-Za-z0-9-]{10,}'), 0],
  ['token do GitLab', new RegExp('\\bglpat-[A-Za-z0-9_-]{20,}'), 0],
  ['token do npm', new RegExp('\\bnpm_[A-Za-z0-9]{20,}'), 0],
  ['token de acesso do Supabase', new RegExp('\\bsbp_[0-9a-f]{40}\\b'), 0],
  ['token do Netlify', new RegExp('\\bnfp_[A-Za-z0-9]{30,}'), 0],
  ['chave do Asaas', new RegExp('\\$aact_[A-Za-z0-9_=-]{20,}'), 0],
  ['chave do SendGrid', new RegExp('\\bSG\\.[A-Za-z0-9_-]{16,}\\.[A-Za-z0-9_-]{16,}'), 0],
  ['token de bot do Telegram', new RegExp('\\b\\d{8,10}:[A-Za-z0-9_-]{35}\\b'), 0],
  ['senha do npm (.npmrc)', new RegExp('\\b_auth(?:Token)?\\s*=\\s*([^\\s$]{8,})'), 1],
  ['chave secreta do Supabase', new RegExp('\\bsb_secret_[A-Za-z0-9_-]{16,}'), 0],
  ['chave da API do Claude ou de IA', new RegExp('\\bsk-(?:ant-)?[A-Za-z0-9_-]{32,}'), 0],
  ['chave da ElevenLabs', new RegExp('\\bsk_[0-9a-f]{48}\\b'), 0],
  ['chave do Mercado Pago', new RegExp('\\bAPP_USR-[0-9A-Za-z-]{20,}'), 0],
  ['bloco de chave privada', new RegExp('-----BEG' + 'IN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----'), 0],
  ['senha dentro de endereço de banco', new RegExp('\\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\\+srv)?|redis|amqps?):\\/\\/[^\\s:@/]*:([^\\s@/]{3,})@'), 1],
  ['atribuição de senha ou chave com valor', /(?:senha|password|passwd|pwd|secret|token|api[_-]?key|chave)[\w-]{0,30}["'`]?\s*[:=]\s*["'`]([^"'`\n]{8,})["'`]/i, 1, (v, m) => (/^(?:senha|password|passwd|pwd)/i.test(m[0]) && /\d/.test(v)) || (v.length >= 16 && !/\s/.test(v))],   // senha: 8 letras com número, com espaço, entre aspas, apóstrofos ou crases; os outros nomes: 16 letras sem espaço
  ['atribuição sem aspas (.env, .envrc ou YAML) de senha ou chave com valor', /^\s*(?:export\s+)?[\w.-]{0,30}(?:senha|password|passwd|secret|token|api[_-]?key|chave|service[_-]?role|private[_-]?key|access[_-]?key)[\w.-]{0,30}\s*[:=]\s*(?=[A-Za-z0-9_+\/=.-]*\d)([A-Za-z0-9_+\/=.-]{16,})\s*(?:#.*)?$/i, 1]
];
const NOME_G3 = /^[a-z]*[_.:()-][a-z_.:()-]*$/;   // só minúsculas, sem número: nome de chave do aparelho (familia:tema-do-app, limpeza_pendente), não segredo
const JWT_G3 = /\beyJ[\w-]{10,}\.([\w-]{10,})\.[\w-]{5,}/g;
function textoOkG3(t) { return typeof t === 'string'; }
function mostrarG3(valor) { return '(começa com "' + valor.slice(0, 4) + '", ' + valor.length + ' letras)'; }
function serviceRoleG3(payload) {
  try {
    if (typeof atob !== 'function') return false;
    const b = payload.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4))).role === 'service_role';
  } catch (e) { return false; }
}
function buscarSegredosG3(arquivos) {
  const achados = [];
  try {
    if (!Array.isArray(arquivos) || arquivos.length > MAX_ARQUIVOS_G3) return [ILEGIVEL_G3];
    for (const a of arquivos) {
      if (achados.length >= MAX_ACHADOS_G3) { achados.push('... e mais achados (resolva estes e rode de novo)'); break; }
      const caminho = a && typeof a.caminho === 'string' ? a.caminho.replace(/\\/g, '/').slice(0, 200) : '(sem caminho)', base = caminho.slice(caminho.lastIndexOf('/') + 1);
      if ((/^\.env(?:rc|\..+)?$/.test(base) || /\.env$/i.test(base)) && !/\.(?:exemplo|example|sample|modelo)$/.test(base)) achados.push(caminho + ': arquivo .env no repositório (as chaves ficam só nos segredos do Netlify, do GitHub ou do Supabase)');
      if (/\.(?:pem|key|p12|pfx|jks|keystore|p8|ppk)$/i.test(base) || /^id_(?:rsa|dsa|ecdsa|ed25519)$/.test(base) || /^service[-_]?account.*\.json$/i.test(base)) achados.push(caminho + ': arquivo de chave no repositório');
      const texto = a ? a.texto : undefined;
      if (!textoOkG3(texto) || texto.length > MAX_LETRAS_G3) { achados.push(caminho + ': não deu para conferir (precisa ser texto de até 2.000.000 de letras)'); continue; }
      const linhas = texto.split(/\r?\n/);
      for (let i = 0; i < linhas.length; i++) {
        const l = linhas[i];
        if (l.length < 12) continue;
        for (const [tipo, re, grupo, filtro] of REGRAS_G3) {
          const m = re.exec(l);
          if (!m) continue;
          const valor = m[grupo] || m[0];
          if (grupo && (MODELO_G3.test(valor) || /^sb_publishable_/.test(valor) || NOME_G3.test(valor))) continue;
          if (filtro && !filtro(valor, m)) continue;
          achados.push(caminho + ':' + (i + 1) + ': ' + tipo + ' ' + mostrarG3(valor));
        }
        for (const m of l.matchAll(JWT_G3)) if (serviceRoleG3(m[1])) achados.push(caminho + ':' + (i + 1) + ': chave de serviço do Supabase (service_role) ' + mostrarG3(m[0]));
      }
    }
  } catch (e) { return [ILEGIVEL_G3]; }
  return achados;
}
function conferirGitignoreG3(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_YML_G3) return [ILEGIVEL_TEXTO_G3];
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const ultimo = (re) => { let r = -1; linhas.forEach((l, i) => { if (re.test(l)) r = i; }); return r; };
  const ignora = ultimo(/^\/?(?:\*\*\/)?(?:\.env|\.env\*|\*\.env)$/), nega = ultimo(/^!\/?(?:\*\*\/)?(?!\.env\.(?:exemplo|example|sample|modelo)$)(?:[\w*-]*\.env|\.env(?:\*|\.[\w.*-]*)?)$/);   // !.env, !.env*, !.env.production, !prod.env e !**/.env reabrem o .env (o .env.exemplo pode ser reaberto)
  const f = [];
  if (ignora < 0) f.push('falta .env no .gitignore'); else if (nega > ignora) f.push('o .gitignore libera o .env de novo (!.env)');
  if (ultimo(/^\/?\.env\.exemplo$/) >= 0 && ultimo(/^!\/?\.env\.exemplo$/) < 0) f.push('o .gitignore esconde o .env.exemplo (ele precisa ficar no repositório)');
  return f;
}
function conferirEnvExemploG3(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_YML_G3) return [ILEGIVEL_TEXTO_G3];
  const f = [];
  texto.split(/\r?\n/).forEach((l, i) => {
    const m = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/.exec(l);
    if (!m) return;
    const v = m[2].replace(/^(["'])(.*)\1$/, '$2');
    if (v !== '' && !MODELO_G3.test(v) && !/^sb_publishable_/.test(v)) f.push('linha ' + (i + 1) + ': ' + m[1] + ' tem valor (o .env.exemplo leva só os nomes) ' + mostrarG3(v));
  });
  return f;
}
function conferirWorkflowSegredosG3(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_YML_G3) return [ILEGIVEL_TEXTO_G3];
  const t = texto.split(/\r?\n/).map((l) => l.replace(/(?:^|\s)#.*$/, '').replace(/\s+$/, '')).filter((l) => l.trim()).join('\n');
  const f = [];
  if (!/gitleaks/i.test(t)) f.push('falta a busca de chaves (gitleaks)');
  if (!/^\s*(?:-\s*)?fetch-depth:\s*["']?0["']?\s*$/m.test(t)) f.push('falta fetch-depth: 0 no checkout (sem ele a busca não olha os commits antigos)');
  const gatilho = /^on:\s*(.*)$/m.exec(t), bloco = gatilho ? gatilho[0] + '\n' + t.slice(gatilho.index + gatilho[0].length).split(/\n(?=\S)/)[0] : '';
  for (const g of ['push', 'pull_request']) if (!new RegExp('(?:^|[\\s\\[,{])' + g + '(?![\\w-])').test(bloco)) f.push('falta rodar em ' + g);
  if (/pull_request_target/.test(bloco)) f.push('pull_request_target roda com segredos: use pull_request');
  const perm = /^permissions:[ \t]*(.*)$/m.exec(t), pbloco = perm ? perm[1] + '\n' + t.slice(perm.index + perm[0].length).split(/\n(?=\S)/)[0] : '';
  if (!perm || !(/contents:\s*read(?![\w-])/.test(pbloco) || /^read-all\s*$/.test(pbloco.trim()))) f.push('falta permissions com contents: read no topo');
  if (/continue-on-error:\s*(?!false(?![\w-]))\S/.test(t)) f.push('continue-on-error faz o envio passar mesmo com chave achada');
  if (/\|\|\s*(?:true|exit 0|:)(?![\w-])/.test(t)) f.push('o || true engole a falha da busca');
  if (/^\s*(?:-\s*)?if:\s*(?:\$\{\{\s*)?(?:false|0)(?![\w-])/m.test(t)) f.push('um passo com if: false nunca roda');
  return f;
}
