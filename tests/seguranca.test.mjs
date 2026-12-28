// Leva 6 do molde 0.5.0 (segurança), parte 1: cabeçalhos (1), chave secreta no código (3), expressão regular que não trava (111) e security.txt (112).
// As notas são as do Repositório SoluFácil (tools/notas/, copiadas sem mudança de lógica em tests/apoio/seguranca/). Cada conferência roda no molde inteiro
// e contra exemplos com o defeito, montados em pedaços (a chave de mentira nunca fica inteira no arquivo; o `_headers` com defeito nasce de uma troca no do molde).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nota, semSufixo } from "./apoio/carregar-nota.mjs";
import { hostil, hostilCampos, ms1 } from "./apoio/valores-hostis.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const listar = (pasta, fora = []) => readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap((e) =>
  fora.includes(e.name) ? [] : e.isDirectory() ? listar(path.join(pasta, e.name), fora) : [path.join(pasta, e.name)]);
const igual = (a, b, msg) => assert.deepEqual(a, b, msg);

// ---------- Segurança 1: cabeçalhos de segurança ----------
const G1 = semSufixo(nota("seguranca", 1));
const H = ler("_headers");
const defeito = (de, para, texto = H) => { assert.ok(texto.includes(de), "a âncora do defeito não está no _headers do molde: " + de); return G1.conferirCabecalhos(texto.replace(de, para)); };
const sem = (linha) => H.split("\n").filter((l) => !l.includes(linha)).join("\n");
const CSP_DO_HTML = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(ler("index.html"))[1];
const BLOCO_TODOS = G1.lerCabecalhos(H).blocos.find((b) => b.caminho === "/*");   // o app herdeiro pode ter outros blocos (/sw.js, /index.html) antes ou depois do /*
const CSP_DO_HEADERS = BLOCO_TODOS.cab.find((c) => c[0] === "content-security-policy")[1];

test("1: o _headers do molde cumpre a regra (CSP, HSTS, nosniff, Referrer-Policy e Permissions-Policy)", () => {
  igual(G1.conferirCabecalhos(H), []);
});

test("1: o CSP do <meta> do index.html é o mesmo do _headers, só sem o frame-ancestors (que só vale em cabeçalho)", () => {
  assert.equal(CSP_DO_HEADERS, CSP_DO_HTML + "; frame-ancestors 'none'");
  assert.ok(!/frame-ancestors/.test(CSP_DO_HTML), "frame-ancestors no <meta> é ignorado pelo navegador");
  assert.ok(!/unsafe-inline|unsafe-eval/.test(CSP_DO_HTML));
  assert.ok(/(?:^|; )object-src 'none'(?:;|$)/.test(CSP_DO_HTML), "o <meta> também fecha o object-src");
});

test("1: cada defeito no _headers é acusado com a frase certa (exemplos montados por troca no arquivo do molde)", () => {
  const UMA_VEZ = (n) => n + ": aparece mais de uma vez (o navegador pode juntar ou ficar com o mais frouxo)";
  const CASOS = [
    ["sem o bloco /*", () => G1.conferirCabecalhos(H.replace("/*\n", "/app\n")), "falta o bloco /* (cabeçalhos para o site inteiro)"],
    ["linha sem recuo", () => G1.conferirCabecalhos(H.replace("\n  X-Content-Type-Options", "\nX-Content-Type-Options")), "linha de cabeçalho sem caminho ou sem recuo (some em silêncio): X-Content-Type-Options: nosniff"],
    ["cabeçalho repetido", () => G1.conferirCabecalhos(H.replace("/*\n", "/*\n  X-Content-Type-Options: nosniff\n")), UMA_VEZ("x-content-type-options")],
    ["sem CSP", () => G1.conferirCabecalhos(sem("Content-Security-Policy")), "falta Content-Security-Policy"],
    ["endereço de modelo sobrou", () => defeito("connect-src 'self'", "connect-src 'self' https://SEU-PROJETO.supabase.co"), "Content-Security-Policy: sobrou o endereço de modelo (SEU-PROJETO): troque pelo endereço de verdade"],
    ["sem default-src", () => defeito("default-src 'self'; ", ""), "Content-Security-Policy: falta default-src"],
    ["origem solta (https:) no connect-src", () => defeito("connect-src 'self'", "connect-src 'self' https:"), "Content-Security-Policy: connect-src aceita https: (origem solta)"],
    ["origem solta (*) no script-src", () => defeito("script-src 'self'", "script-src 'self' *"), "Content-Security-Policy: script-src aceita * (origem solta)"],
    ["origem solta (wss://*)", () => defeito("connect-src 'self'", "connect-src 'self' wss://*"), "Content-Security-Policy: connect-src aceita wss://* (origem solta)"],
    ["unsafe-inline no script-src", () => defeito("script-src 'self'", "script-src 'self' 'unsafe-inline'"), "Content-Security-Policy: script-src aceita 'unsafe-inline'"],
    ["unsafe-inline no style-src", () => defeito("style-src 'self'", "style-src 'self' 'unsafe-inline'"), "Content-Security-Policy: style-src aceita 'unsafe-inline'"],
    ["unsafe-eval no script-src", () => defeito("script-src 'self'", "script-src 'self' 'unsafe-eval'"), "Content-Security-Policy: script-src aceita 'unsafe-eval'"],
    ["unsafe-hashes no script-src", () => defeito("script-src 'self'", "script-src 'self' 'unsafe-hashes'"), "Content-Security-Policy: script-src aceita 'unsafe-hashes'"],
    ["blob: no script-src", () => defeito("script-src 'self'", "script-src 'self' blob:"), "Content-Security-Policy: script-src aceita blob:"],
    ["data: no script-src", () => defeito("script-src 'self'", "script-src 'self' data:"), "Content-Security-Policy: script-src aceita data:"],
    ["unsafe-inline no script-src-elem", () => defeito("; frame-ancestors", "; script-src-elem 'self' 'unsafe-inline'; frame-ancestors"), "Content-Security-Policy: script-src-elem aceita 'unsafe-inline'"],
    ["unsafe-inline no script-src-attr", () => defeito("; frame-ancestors", "; script-src-attr 'unsafe-inline'; frame-ancestors"), "Content-Security-Policy: script-src-attr aceita 'unsafe-inline'"],
    ["sem frame-ancestors", () => defeito("; frame-ancestors 'none'", ""), "Content-Security-Policy: falta frame-ancestors 'none' (ou 'self')"],
    ["frame-ancestors aberto", () => defeito("frame-ancestors 'none'", "frame-ancestors *"), "Content-Security-Policy: frame-ancestors precisa ser só 'none' ou 'self'"],
    ["frame-ancestors com site de fora", () => defeito("frame-ancestors 'none'", "frame-ancestors 'self' https://a.test"), "Content-Security-Policy: frame-ancestors precisa ser só 'none' ou 'self'"],
    ["sem base-uri", () => defeito("base-uri 'none'; ", ""), "Content-Security-Policy: falta base-uri (não herda do default-src)"],
    ["sem form-action", () => defeito("form-action 'none'; ", ""), "Content-Security-Policy: falta form-action (não herda do default-src)"],
    ["HSTS sem includeSubDomains", () => G1.conferirCabecalhos(H.replace(/;\s*includeSubDomains/i, "")), "Strict-Transport-Security: falta includeSubDomains"],
    ["HSTS com max-age repetido (o navegador ignora tudo)", () => defeito("max-age=31536000", "max-age=31536000; max-age=0"), "Strict-Transport-Security: max-age aparece mais de uma vez (o navegador ignora o cabeçalho inteiro)"],
    ["sem object-src", () => defeito("object-src 'none'; ", ""), "Content-Security-Policy: falta object-src 'none' (plugins e <object> não herdam o 'none')"],
    ["object-src 'self'", () => defeito("object-src 'none'", "object-src 'self'"), "Content-Security-Policy: falta object-src 'none' (plugins e <object> não herdam o 'none')"],
    ["script de http://", () => defeito("script-src 'self'", "script-src 'self' http://cdn.exemplo.test"), "Content-Security-Policy: script-src aceita http://cdn.exemplo.test (endereço sem https)"],
    ["script de todo um domínio de topo", () => defeito("script-src 'self'", "script-src 'self' https://*.com"), "Content-Security-Policy: script-src aceita https://*.com (origem solta)"],
    ["script de todo o .com.br", () => defeito("script-src 'self'", "script-src 'self' https://*.com.br"), "Content-Security-Policy: script-src aceita https://*.com.br (origem solta)"],
    ["script de qualquer host com porta", () => defeito("script-src 'self'", "script-src 'self' https://*:443"), "Content-Security-Policy: script-src aceita https://*:443 (origem solta)"],
    ["unsafe-inline no style-src-elem", () => defeito("; frame-ancestors", "; style-src-elem 'unsafe-inline'; frame-ancestors"), "Content-Security-Policy: style-src-elem aceita 'unsafe-inline'"],
    ["unsafe-inline no style-src-attr", () => defeito("; frame-ancestors", "; style-src-attr 'unsafe-inline'; frame-ancestors"), "Content-Security-Policy: style-src-attr aceita 'unsafe-inline'"],
    ["base-uri de outro site", () => defeito("base-uri 'none'", "base-uri https://outro.test"), "Content-Security-Policy: base-uri aceita https://outro.test (só 'none' ou 'self')"],
    ["form-action sem https", () => defeito("form-action 'none'", "form-action http://outro.test"), "Content-Security-Policy: form-action aceita http://outro.test (endereço sem https)"],
    ["bloco /index.html com CSP frouxo", () => G1.conferirCabecalhos("/index.html\n  Content-Security-Policy: default-src *\n" + H), "bloco /index.html: content-security-policy aqui se soma ao do /* e pode afrouxá-lo; deixe os cabeçalhos de segurança só no bloco /*"],
    ["bloco /app/* com HSTS fraco", () => G1.conferirCabecalhos(H + "/app/*\n  Strict-Transport-Security: max-age=0\n"), "bloco /app/*: strict-transport-security aqui se soma ao do /* e pode afrouxá-lo; deixe os cabeçalhos de segurança só no bloco /*"],
    ["sem HSTS", () => G1.conferirCabecalhos(sem("Strict-Transport-Security")), "falta Strict-Transport-Security"],
    ["HSTS de um dia", () => defeito("max-age=31536000", "max-age=86400"), "Strict-Transport-Security: max-age precisa ser 31536000 ou mais (1 ano)"],
    ["sem nosniff", () => G1.conferirCabecalhos(sem("X-Content-Type-Options")), "falta X-Content-Type-Options: nosniff"],
    ["nosniff trocado", () => defeito("nosniff", "sniff"), "falta X-Content-Type-Options: nosniff"],
    ["sem Referrer-Policy", () => G1.conferirCabecalhos(sem("Referrer-Policy")), "falta Referrer-Policy"],
    ["Referrer-Policy que vaza o endereço", () => defeito("strict-origin-when-cross-origin", "unsafe-url"), "Referrer-Policy: unsafe-url vaza o endereço inteiro"],
    ["sem Permissions-Policy", () => G1.conferirCabecalhos(sem("Permissions-Policy")), "falta Permissions-Policy"],
    ["Permissions-Policy sem microfone", () => G1.conferirCabecalhos(H.replace(/microphone=\([^)]*\),?\s*/, "")), "Permissions-Policy: não fala de microphone"],
    ["localização liberada para todos", () => G1.conferirCabecalhos(H.replace(/geolocation=\([^)]*\)/, "geolocation=*")), "Permissions-Policy: geolocation liberado para qualquer site"],
    ["câmera liberada para todos", () => G1.conferirCabecalhos(H.replace(/camera=\([^)]*\)/, "camera=*")), "Permissions-Policy: camera liberado para qualquer site"],
  ];
  for (const [nome, montar, frase] of CASOS) assert.ok(montar().includes(frase), nome + ": esperava \"" + frase + "\" e veio " + JSON.stringify(montar()));
  // o que passa: sem script-src o default-src 'self' vale; 'self' no frame-ancestors; Referrer-Policy mais estrita; HSTS maior; nomes em maiúsculas
  igual(defeito("script-src 'self'; ", ""), []);
  igual(defeito("frame-ancestors 'none'", "frame-ancestors 'self'"), []);
  igual(defeito("strict-origin-when-cross-origin", "no-referrer"), []);
  igual(defeito("max-age=31536000", "max-age=63072000"), []);
  igual(G1.conferirCabecalhos(H + "/sw.js\n  Cache-Control: no-cache\n"), [], "bloco /sw.js só com cache: legítimo, no fim");
  igual(G1.conferirCabecalhos("/sw.js\n  Cache-Control: no-cache\n" + H), [], "bloco /sw.js só com cache: legítimo, antes");
  igual(G1.conferirCabecalhos(H.replace(/camera=\([^)]*\)/, "camera=(self)")), [], "app com câmera");
  igual(defeito("form-action 'none'", "form-action 'self' https://formulario.outro.test"), [], "formulário para um site https");
  igual(defeito("nosniff", "NoSniff"), []);
  igual(defeito("img-src 'self' data: blob:", "img-src 'self' data: blob: https:"), [], "imagem pode vir de https:");
});

test("1: o arquivo ilegível (não é texto, passa de 20.000 letras) volta como frase, nunca como erro do motor", () => {
  const IL = "Não deu para ler: o arquivo de cabeçalhos precisa ser um texto de até 20.000 letras.";
  for (const t of [null, undefined, 5, {}, [], 5n, Symbol("x"), Object.create(null), "x".repeat(20001)]) igual(G1.conferirCabecalhos(t), [IL], typeof t);
  hostil("conferirCabecalhos", (t) => G1.conferirCabecalhos(t), [H]);
  assert.ok(ms1(() => G1.conferirCabecalhos("  x:".repeat(5000))) < 1500);
});

test("1: a resposta de verdade (objeto, Headers ou Map) é conferida com as mesmas regras; resposta sem cabeçalho é acusada", () => {
  const objeto = Object.fromEntries(BLOCO_TODOS.cab);
  igual(G1.conferirResposta(objeto), []);
  igual(G1.conferirResposta(new Headers(objeto)), []);
  igual(G1.conferirResposta(new Map(Object.entries(objeto))), []);
  assert.equal(G1.conferirResposta({}).length, 5, "sem nenhum: CSP, HSTS, nosniff, Referrer-Policy e Permissions-Policy");
  assert.deepEqual(G1.conferirResposta({ ...objeto, "referrer-policy": "unsafe-url" }), ["Referrer-Policy: unsafe-url vaza o endereço inteiro"]);
  for (const t of [null, undefined, 5, "x", 5n, Symbol("x")]) igual(G1.conferirResposta(t), ["Não deu para ler: os cabeçalhos da resposta precisam ser um objeto com nome e valor."], typeof t);
  hostil("conferirResposta", (t) => G1.conferirResposta(t), [objeto]);
});

// ---------- Segurança 3: nenhuma chave secreta no código ----------
const G3 = semSufixo(nota("seguranca", 3));
// Chaves de mentira montadas em pedaços: o arquivo de teste nunca leva uma chave inteira (a busca do molde varre este arquivo também).
const FALSAS = {
  aws: () => "AK" + "IA" + "ABCDEFGHIJKLMNOP",
  github: () => "gh" + "p_" + "Ab1".repeat(12),
  githubFino: () => "github_" + "pat_" + "Ab1".repeat(10),
  pagamento: () => "sk_" + "live_" + "Ab1Cd2Ef3Gh4Ij5Kl6",
  supabase: () => "sb_" + "secret_" + "Ab1Cd2Ef3Gh4Ij5Kl6",
  claude: () => "sk-" + "ant-api03-" + "Ab1Cd2Ef3".repeat(4),
  elevenlabs: () => "sk_" + "0123456789abcdef".repeat(3),
  mercadoPago: () => "APP_" + "USR-" + "1234567890-abcdef-123456",
  privada: () => "-----BEG" + "IN RSA PRIVATE KEY-----",
  bancoUrl: () => "postgres" + "://usuario:Segredo123@banco.exemplo.test:5432/app",
  atribuicao: () => "const senha = \"" + "Zq8vLm2pXw9rTn4k" + "\";",
  semAspas: () => "SERVICE_ROLE_KEY=" + "abcd1234efgh5678ijkl",
  google: () => "AI" + "zaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q",
  pagamentoTeste: () => "sk_" + "test_" + "Ab1Cd2Ef3Gh4Ij5Kl6",
  whsec: () => "wh" + "sec_" + "Ab1Cd2Ef3Gh4Ij5Kl6Mn7",
  slack: () => "xo" + "xb-" + "123456789012-AbCdEfGhIjKl",
  gitlab: () => "gl" + "pat-" + "Ab1Cd2Ef3Gh4Ij5Kl6Mn",
  npm: () => "np" + "m_" + "Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9St0Uv1Wx2",
  sbp: () => "sb" + "p_" + "0123456789abcdef".repeat(2) + "01234567",
  netlify: () => "nf" + "p_" + "Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9St0Uv1",
  asaas: () => "$a" + "act_prod_000MzkwODA2MWY2OGM3MWRlMDU2NWM3MzJlNzZmNGZhZGY6",
  sendgrid: () => "SG" + ".Ab1Cd2Ef3Gh4Ij5Kl6.Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8",
  telegram: () => "123456789:" + "AAAb1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9St0Uv1",
  senhaCurta: () => "const senha = \"" + "Segredo123" + "\";",
  senhaComEspaco: () => "const senha = \"" + "minha casa azul 1234567" + "\";",
  senhaCrase: () => "const senha = `" + "Zq8vLm2pXw9rTn4k" + "`;",
  pwd: () => "const pwd = '" + "Zq8vLm2pXw9r" + "';",
  npmrc: () => "//registry.npmjs.org/:_auth" + "Token=" + "abcd1234-efgh-5678",
  jwtServico: () => ["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9", Buffer.from('{"role":"service_role","iss":"supabase"}').toString("base64url"), "AbCdE12345"].join("."),
};
const achar = (caminho, texto) => G3.buscarSegredos([{ caminho, texto }]);

test("3: cada tipo de chave de mentira é achado no arquivo e mostra no máximo 4 letras dela", () => {
  const ESPERADO = { aws: "chave de acesso da AWS", github: "token do GitHub", githubFino: "token do GitHub (fino)", pagamento: "chave secreta de pagamento", supabase: "chave secreta do Supabase", claude: "chave da API do Claude ou de IA",
    elevenlabs: "chave da ElevenLabs", mercadoPago: "chave do Mercado Pago", privada: "bloco de chave privada", bancoUrl: "senha dentro de endereço de banco", atribuicao: "atribuição de senha ou chave com valor",
    semAspas: "atribuição sem aspas (.env, .envrc ou YAML) de senha ou chave com valor", jwtServico: "chave de serviço do Supabase (service_role)",
    google: "chave de API do Google", pagamentoTeste: "chave secreta de pagamento", whsec: "segredo de webhook (whsec)", slack: "token do Slack", gitlab: "token do GitLab", npm: "token do npm", sbp: "token de acesso do Supabase", netlify: "token do Netlify", asaas: "chave do Asaas",
    sendgrid: "chave do SendGrid", telegram: "token de bot do Telegram", senhaCurta: "atribuição de senha ou chave com valor", senhaComEspaco: "atribuição de senha ou chave com valor", senhaCrase: "atribuição de senha ou chave com valor", pwd: "atribuição de senha ou chave com valor", npmrc: "senha do npm (.npmrc)" };
  for (const [nome, tipo] of Object.entries(ESPERADO)) {
    const a = achar("src/x.js", "const a = 1;\n" + FALSAS[nome]() + "\n");
    assert.equal(a.length, 1, nome + ": " + JSON.stringify(a));
    assert.ok(a[0].startsWith("src/x.js:2: " + tipo + " (começa com \""), nome + ": " + a[0]);
    assert.ok(!a[0].includes(FALSAS[nome]()) && /\(começa com "[^"]{0,4}", \d+ letras\)/.test(a[0]), nome + " mostrou a chave inteira: " + a[0]);
  }
});

test("3: o que não é segredo passa: chave publicável, anon do Supabase, valor de modelo, linha curta e chave só em nome", () => {
  const anon = ["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9", Buffer.from('{"role":"anon","iss":"supabase"}').toString("base64url"), "AbCdE12345"].join(".");
  for (const t of ["const k = '" + "sb_" + "publishable_" + "Ab1Cd2Ef3Gh4Ij5Kl6" + "';", "const a = '" + anon + "';", 'const senha = "SEU_VALOR_AQUI_1234567";', 'api_key = "xxxxxxxxxxxxxxxxxxxx"', "SENHA=SENHA", 'token = "process.env.TOKEN_DO_APP"', "const chave = 1;", "x", "", "API_KEY=${API_KEY_DO_AMBIENTE_1}",
    'const CHAVE_TEMA = "familia:tema-do-app";', 'const CHAVE = "limpeza_pendente";', 'chave: "e2e-grupo"', 'token: "var(--cor-principal-x)"', 'senha: "Digite a sua senha"', 'const senha = "abc1";']) igual(achar("a.js", t), [], t);
});

test("3: arquivo .env, .envrc e de chave (.pem, .key, id_rsa) são acusados só por existirem; .env.exemplo não", () => {
  for (const [caminho, trecho] of [["prod.env", "arquivo .env no repositório"], ["config/staging.ENV", "arquivo .env no repositório"], ["app.jks", "arquivo de chave no repositório"], ["release.keystore", "arquivo de chave no repositório"], ["AuthKey_ABC.p8", "arquivo de chave no repositório"], ["a.ppk", "arquivo de chave no repositório"], ["serviceAccount.json", "arquivo de chave no repositório"], ["service-account-prod.json", "arquivo de chave no repositório"], [".env", "arquivo .env no repositório"], [".envrc", "arquivo .env no repositório"], ["pasta/.env.local", "arquivo .env no repositório"], ["chaves/servidor.pem", "arquivo de chave no repositório"], ["a/b.KEY", "arquivo de chave no repositório"], ["id_rsa", "arquivo de chave no repositório"], ["x.p12", "arquivo de chave no repositório"]]) assert.ok(achar(caminho, "ok")[0].includes(trecho), caminho);
  for (const c of [".env.exemplo", ".env.example", "env.js", "chave.txt", "monkey.js", "service.json", "google-services.json", "environment.js"]) igual(achar(c, "ok"), [], c);
  assert.ok(achar("pasta\\.env", "ok")[0].includes("arquivo .env"), "barra invertida do Windows");
});

test("3: texto que não é texto, arquivo enorme, lista torta e muitos achados voltam como frase, nunca como erro do motor", () => {
  const ILEGIVEL = "Não deu para ler: passe uma lista de { caminho, texto } com até 20.000 arquivos de texto.";
  igual(G3.buscarSegredos([{ caminho: "a.js", texto: 5 }]), ["a.js: não deu para conferir (precisa ser texto de até 2.000.000 de letras)"]);
  igual(G3.buscarSegredos([{ caminho: "a.js", texto: "x".repeat(2000001) }]), ["a.js: não deu para conferir (precisa ser texto de até 2.000.000 de letras)"]);
  igual(G3.buscarSegredos([null]), ["(sem caminho): não deu para conferir (precisa ser texto de até 2.000.000 de letras)"]);
  for (const t of [null, undefined, 5, "x", {}, new Array(20001).fill({ caminho: "a", texto: "" })]) igual(G3.buscarSegredos(t), [ILEGIVEL], typeof t);
  const muitos = G3.buscarSegredos(Array.from({ length: 300 }, (_, i) => ({ caminho: "a" + i + ".js", texto: FALSAS.aws() })));
  assert.equal(muitos.length, 201); assert.equal(muitos.at(-1), "... e mais achados (resolva estes e rode de novo)");
  hostil("buscarSegredos", (t) => G3.buscarSegredos(t), [[{ caminho: "a.js", texto: FALSAS.github() }]]);
  hostil("conferirGitignore", (t) => G3.conferirGitignore(t), [".env"]);
  hostil("conferirEnvExemplo", (t) => G3.conferirEnvExemplo(t), ["A="]);
  return hostilCampos("buscarSegredos", (c) => G3.buscarSegredos([{ caminho: "a.js", texto: "x", ...c }]), { caminho: "a.js", texto: "x" });
});

test("3: o .gitignore pede .env ignorado e sem !.env depois; o .env.exemplo leva só nomes", () => {
  igual(G3.conferirGitignore(ler(".gitignore")), [], "o .gitignore do molde ignora o .env");
  igual(G3.conferirGitignore("node_modules\n"), ["falta .env no .gitignore"]);
  igual(G3.conferirGitignore(".env\n!.env\n"), ["o .gitignore libera o .env de novo (!.env)"]);
  igual(G3.conferirGitignore(".env\n.env.exemplo\n"), ["o .gitignore esconde o .env.exemplo (ele precisa ficar no repositório)"]);
  igual(G3.conferirGitignore(".env\n.env.exemplo\n!.env.exemplo\n"), []);
  igual(G3.conferirGitignore("# .env\n"), ["falta .env no .gitignore"], "comentário não ignora");
  for (const reabre of ["!.env*", "!.env.production", "!**/.env", "!/.env", "!prod.env", "!.env.local"]) igual(G3.conferirGitignore(".env\n" + reabre + "\n"), ["o .gitignore libera o .env de novo (!.env)"], reabre);
  igual(G3.conferirGitignore("*.env\n!prod.env\n"), ["o .gitignore libera o .env de novo (!.env)"]);
  igual(G3.conferirGitignore(".env\n.env.exemplo\n!.env.exemplo\n!.env.example\n"), [], "reabrir só o modelo é certo");
  igual(G3.conferirGitignore("/.env\n"), []); igual(G3.conferirGitignore(".env*\n"), []);
  if (existsSync(path.join(RAIZ, ".env.exemplo"))) igual(G3.conferirEnvExemplo(ler(".env.exemplo")), []);
  igual(G3.conferirEnvExemplo("API_KEY=\nURL=SEU_ENDERECO\n"), []);
  assert.match(G3.conferirEnvExemplo("API_KEY=" + "Zq8vLm2pXw9rTn4k")[0], /^linha 1: API_KEY tem valor \(o \.env\.exemplo leva só os nomes\) \(começa com "Zq8v", 16 letras\)$/);
  assert.equal(G3.conferirEnvExemplo("export A='abc'\n").length, 1);
});

test("3: o workflow de busca de chaves: o certo passa e cada defeito é acusado com a frase certa (o molde não tem workflow: o exemplo é a prova)", () => {
  const BOM = ["name: segredos", "on: [push, pull_request]", "permissions:", "  contents: read", "jobs:", "  busca:", "    runs-on: ubuntu-latest", "    steps:", "      - uses: actions/checkout@0123456789abcdef0123456789abcdef01234567", "        with:", "          fetch-depth: 0", "      - uses: gitleaks/gitleaks-action@0123456789abcdef0123456789abcdef01234567", ""].join("\n");
  igual(G3.conferirWorkflowSegredos(BOM), []);
  const sem = (de, para = "") => { assert.ok(BOM.includes(de), "âncora: " + de); return G3.conferirWorkflowSegredos(BOM.replace(de, para)); };
  for (const [nome, achados, frase] of [
    ["sem gitleaks", sem("gitleaks/gitleaks-action@", "outra/acao@"), "falta a busca de chaves (gitleaks)"],
    ["sem histórico", sem("          fetch-depth: 0\n", ""), "falta fetch-depth: 0 no checkout (sem ele a busca não olha os commits antigos)"],
    ["só no push", sem("[push, pull_request]", "[push]"), "falta rodar em pull_request"],
    ["pull_request_target", sem("[push, pull_request]", "[push, pull_request, pull_request_target]"), "pull_request_target roda com segredos: use pull_request"],
    ["sem permissions", sem("permissions:\n  contents: read\n", ""), "falta permissions com contents: read no topo"],
    ["continue-on-error", sem("      - uses: gitleaks", "      - continue-on-error: true\n        uses: gitleaks"), "continue-on-error faz o envio passar mesmo com chave achada"],
    ["|| true", sem("jobs:", "jobs:\n  x:\n    run: gitleaks detect || true"), "o || true engole a falha da busca"],
    ["if: false", sem("      - uses: gitleaks", "      - if: false\n        uses: gitleaks"), "um passo com if: false nunca roda"]]) assert.ok(achados.includes(frase), nome + ": " + JSON.stringify(achados));
  igual(G3.conferirWorkflowSegredos(5), ["Não deu para ler: o arquivo precisa ser um texto de até 20.000 letras."]);
});

// A busca no molde inteiro. Achado que alguém leu à mão e viu que não é segredo entra aqui: [arquivo, começo do valor, motivo]; só vale para o arquivo e o começo citados.
// Hoje a lista está vazia: o molde não tem nenhum (os nomes de chave do aparelho, como familia:tema, a busca já não acusa).
const CONFERIDOS = [];
const IGNORADOS = ["node_modules", ".git", "test-results"];
// Binário ou grande demais para ler como texto: o NOME ainda é conferido (um .jks ou .p8 no repositório é achado), o conteúdo não.
const BINARIO = /\.(woff2?|ttf|otf|eot|png|ico|jpe?g|webp|gif|avif|zip|gz|pdf|mp[34]|webm|mov|apk|aab|jar|jks|keystore|p12|pfx|p8)$/i, GRANDE = 2000000;
// O que o git rastreia (mais o que é novo e não está no .gitignore): é isso que sobe, e não o que sobrou no disco (um .env local, ignorado, é o uso certo). Fora de um repositório, a pasta inteira.
const arquivosDoRepo = () => {
  try {
    const l = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\0").filter((f) => f && existsSync(path.join(RAIZ, f)));
    if (l.length) return l;
  } catch { /* sem git ou fora de repositório: plano B abaixo */ }
  return listar("", IGNORADOS);
};
const lerParaBusca = (f) => { const c = path.join(RAIZ, f); return { caminho: f.replace(/\\/g, "/"), texto: BINARIO.test(f) || statSync(c).size > GRANDE ? "" : readFileSync(c, "utf8") }; };
const achadosDoMolde = () => G3.buscarSegredos(arquivosDoRepo().map(lerParaBusca));
const semOsConferidos = (achados) => achados.filter((a) => !CONFERIDOS.some(([arq, ini]) => a.startsWith(arq + ":") && a.includes(ini)));
// Exceção da lista que não vale mais (o arquivo existe e já não há o achado). Arquivo que o app não tem não é erro: o molde leva exceções de arquivos que o app herdeiro pode ter apagado.
const conferidosVelhos = (lista, achados, existe) => lista.filter(([arq, ini, motivo]) => existe(arq) && !(achados.some((a) => a.startsWith(arq + ":") && a.includes(ini)) && motivo.length > 10)).map(([arq]) => arq);

test("3: o molde inteiro (o que o git rastreia) não tem chave secreta, .env nem arquivo de chave, e a lista de achados lidos à mão não tem exceção velha", () => {
  igual(semOsConferidos(achadosDoMolde()), []);
  igual(conferidosVelhos(CONFERIDOS, achadosDoMolde(), (a) => existsSync(path.join(RAIZ, a))), []);
});

test("3: a lista de exceções: arquivo que o app não tem não é erro, exceção que já não acha nada é; binário e arquivo grande entram só pelo nome", () => {
  const achados = ["src/a.js:3: atribuição de senha ou chave com valor (começa com \"abcd\", 20 letras)"], motivo = "lido à mão: nome de chave do aparelho";
  igual(conferidosVelhos([["tests/novidades.test.mjs", "abcd", motivo]], achados, () => false), [], "arquivo ausente");
  igual(conferidosVelhos([["src/a.js", "abcd", motivo]], achados, () => true), [], "exceção que ainda vale");
  igual(conferidosVelhos([["src/a.js", "zzzz", motivo]], achados, () => true), ["src/a.js"], "exceção que não acha mais nada");
  igual(conferidosVelhos([["src/a.js", "abcd", "curto"]], achados, () => true), ["src/a.js"], "sem motivo escrito");
  const grande = { caminho: "vendor/lib.min.js", texto: "" }, video = { caminho: "site/video.mp4", texto: "" };
  igual(G3.buscarSegredos([grande, video]), [], "binário e grande entram só pelo nome");
  assert.ok(BINARIO.test("a.mp4") && BINARIO.test("a.pdf") && BINARIO.test("a.apk") && BINARIO.test("a.ttf") && BINARIO.test("a.woff") && BINARIO.test("a.jks") && !BINARIO.test("a.js"));
});

test("3: um arquivo do molde com uma chave de mentira, ou um .env solto, derruba a conferência (exemplo com o defeito)", () => {
  const molde = achadosDoMolde().concat(G3.buscarSegredos([{ caminho: "src/novo.js", texto: "const k = '" + FALSAS.pagamento() + "';" }, { caminho: ".env", texto: "A=1" }]));
  assert.equal(semOsConferidos(molde).length, 2);
  assert.ok(semOsConferidos(molde)[0].startsWith("src/novo.js:1: chave secreta de pagamento"));
});

// ---------- Segurança 111: expressão regular que lê texto de fora não trava ----------
const G111 = semSufixo(nota("seguranca", 111));
const R = (p, fl) => G111.regexArriscada(p, fl);
const LENTOS = [["^(\\w+\\s?)+$", "a".repeat(40) + "!"], ["(a+)+$", "a".repeat(40) + "!"], ["^(a|a)+$", "a".repeat(40) + "!"], ["^.+.+.+.+x$", "a".repeat(600)], ["(.*)(.*)(.*)(.*)x", "a".repeat(600)], ["^[a-z]+[a-z]+[a-z]+[a-z]+!$", "a".repeat(600)], ["^\\w+\\s*\\w+\\s*\\w+\\s*\\w+!$", "a".repeat(600)]];
const SEGUROS = ["^\\w+(?:\\s\\w+)*\\s?$", "^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$", "^\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}$", "^\\s*(\\d+)\\s*[,;]\\s*(\\d+)\\s*$", "^[A-Za-zÀ-ÿ' -]{2,80}$", "^\\+?\\d[\\d\\s().-]{6,20}$", "^(?:\\d{1,3}\\.){3}\\d{1,3}$", "\\w+\\s\\w+", "^\\w+@\\w+$"];
const emContexto = (codigo, teto = 400) => { try { return { valor: vm.runInNewContext(codigo, {}, { timeout: teto }) }; } catch (e) { return { travou: /timed out/.test(e.message), erro: e.message }; } };

test("111: os padrões que travam são acusados, e os que travam de verdade travam num contexto com teto; os seguros passam", () => {
  for (const [p, t] of LENTOS) {
    assert.ok(R(p).length >= 1, "acusa o padrão que trava: " + p);
    assert.equal(emContexto("new RegExp(" + JSON.stringify(p) + ").test(" + JSON.stringify(t) + ")").travou, true, "o padrão acusado trava de verdade: " + p);
  }
  for (const p of SEGUROS) igual(R(p), [], "padrão seguro: " + p);
});

test("111: cada forma de risco tem a sua frase (repetição dentro de repetição, alternativas iguais, três repetições seguidas)", () => {
  assert.match(R("^(\\w+\\s?)+$")[0], /^\(\\w\+\\s\?\): repetição dentro de repetição que casa o mesmo texto de mais de um jeito$/);
  assert.match(R("^(a|a)+$")[0], /alternativas que começam igual dentro de uma repetição/);
  assert.match(R("(?:a|b|ab)+c")[0], /alternativas que começam igual/);
  assert.match(R("(a*)*")[0], /repetição dentro de repetição/);
  assert.match(R("^(\\w+\\s?){2,3}$")[0], /repetição dentro de repetição/, "repetição limitada em {2,3}");
  for (const p of ["^.*.*.*!$", "^[a-z]+[a-z]+[a-z]+!$", "^\\w*\\w*\\w*$", "^\\w+\\s*\\w+\\s*\\w+$", "^(.+)\\.(.+)\\.(.+)$", "^a{1,}a{1,}a{1,}a{1,}x"]) assert.match(R(p)[0], /3 ou mais repetições seguidas sobre as mesmas letras/, p);
  for (const p of ["^.*.*!$", "^\\w+\\s\\w+\\s\\w+$", "^(\\d+)-(\\w+)-(\\d+)$", "^a{3}a{3}a{3}$", "^a{0,100}a{0,100}a{0,100}a{0,100}x$", "(?=a+)(?=a+)(?=a+)b", "^$", "", "a|b", "^a+b+a+a+x$", "\\s+$"]) igual(R(p), [], "não acusa: " + p);
  assert.match(R("^a{0,101}a{0,101}a{0,101}a{0,101}x$")[0], /3 ou mais/, "mais de 100 vezes já conta como sem fim");
  for (const p of ["\\s*\\n\\s*", "\\s+\\n\\s*"]) assert.match(R(p)[0] ?? "", /3 ou mais repetições seguidas/, "repetição, letra que cabe nela e repetição de novo: " + p);
  igual(R("[^@\\s]+\\.[a-z]{2,}"), [], "a letra do meio não cabe na repetição seguinte: não acusa");
  assert.equal(G111.procurarRegexArriscada([{ caminho: "src/x.js", texto: "return s.replace(/\\s*\\n\\s*/g, ' ');" }]).achados.length, 1, "o padrão que gastava 9 s com 120.000 espaços é acusado no código");
});

test("111: o que não é padrão volta nulo sem travar (o `[` sem fechar prendia a análise num laço sem fim), e valor hostil nunca vira erro do motor", () => {
  for (const p of ["[abc", "[a\\", "(", "a)", "x{2,1}", "*a", "a**", "(?<n", "[z-a]", "(?", "a".repeat(1001)]) igual(R(p), null, "não é padrão: " + p);
  for (const p of ["\\", "[", "]", "{", "}"]) assert.ok(R(p) === null || Array.isArray(R(p)), p);
  for (const t of [null, undefined, 5, {}, [], 5n, Symbol("x"), NaN]) igual(R(t), null, typeof t);
  for (const t of ["[".repeat(5000), "(".repeat(5000), "(a+)".repeat(300) + "+", "a|".repeat(450), "(".repeat(300) + "a+" + ")+".repeat(300)]) assert.ok(ms1(() => R(t)) < 1500, "teto de tempo para analisar: " + t.slice(0, 12));
  hostil("regexArriscada", (a, b) => G111.regexArriscada(a, b), ["^(\\w+\\s?)+$", "g"]);
});

test("111: escaparRegex serve em qualquer opção (sem \\- que o u recusa) e casaComLimite corta o texto grande", () => {
  const esc = (t) => G111.escaparRegex(t);
  for (const t of ["a-b/c.d", "(a+)+", "[x]", "$^*+?.()|{}\\", "a b\n", "ação", "-", "--", "/", "x".repeat(5000)]) for (const fl of ["", "u", "v"]) {
    const re = new RegExp("^" + esc(t).padrao + "$", fl);
    assert.ok(re.test(t) && !re.test(t + "x"), "o termo escapado casa só com ele mesmo: " + JSON.stringify(t.slice(0, 12)) + " " + fl);
  }
  igual(esc("a-b/c").padrao, "a\\x2db\\/c");
  for (const t of [null, undefined, 5, {}, [], 5n, "x".repeat(5001)]) igual(esc(t), { erro: "Não deu para escapar: passe o texto digitado (até 5.000 letras)." }, typeof t);
  const c = (re, t, m) => G111.casaComLimite(re, t, m);
  igual(c(/a/, "aaa", 5), { casou: true }); igual(c(/b/, "aaa", 5), { casou: false });
  igual(c(/a/, "aaaaaa", 5), { casou: false, cortado: true }, "passou do limite: nem testa"); igual(c(/a/, "aaaaa", 5), { casou: true }, "no limite exato");
  const LIM = "Não deu para testar: o limite de letras tem de ser um número inteiro de 0 a 1.000.000 (o mesmo que o campo aceita).";
  for (const m of [undefined, null, NaN, "5", Infinity, -1, 1.5, 1000001]) igual(c(/a/, "aaa", m), { erro: LIM }, "limite: " + m);
  for (const re of [null, "a", 5, {}, { test: () => true }]) igual(c(re, "a", 5), { erro: "Não deu para testar: o primeiro valor tem de ser uma expressão regular." });
  igual(c(/a/, 5, 5), { erro: "Não deu para testar: o texto tem de ser texto." });
  const g = /a/g; igual(c(g, "a", 5), { casou: true }); igual(c(g, "a", 5), { casou: true }, "o lastIndex volta a zero");
  hostil("casaComLimite", (a, b, d) => G111.casaComLimite(a, b, d), [/a/g, "aaa", 5]);
});

test("111: a leitura do código acha literal e new RegExp, avisa do montado com variável, da linha enorme, do padrão grande e do teto de trabalho, e pula comentário", () => {
  const COD = ["const a = /^(\\w+\\s?)+$/;", "const b = new RegExp(`^(\\\\w+\\\\s?)+$`);", "x.replace(/(a+)+$/g, '');", "const c = cond ? /(a+)+$/ : 0;", "const d = new RegExp(termo, 'g');", "const e = new RegExp(escaparRegex(termo).padrao, 'g');", "const f = /^\\w+(?:\\s\\w+)*\\s?$/;", "// const g = /(a+)+$/;", "const h = a / b / c;", "const i = new RegExp(`^${nome}$`);", " * /(a+)+$/", "const j = new RegExp('^.+.+.+.+x$');"].join("\n");
  const P = G111.procurarRegexArriscada([{ caminho: "a.js", texto: COD }, { caminho: "b.js", texto: "const z = 1;" }]);
  igual(P.achados.map((x) => x.split(": ")[0]), ["a.js:1", "a.js:2", "a.js:3", "a.js:4", "a.js:12"], "as linhas acusadas");
  igual(P.avisos.map((x) => x.split(": ")[0]), ["a.js:5", "a.js:10"], "os avisos (new RegExp montado)");
  assert.match(P.avisos[0], /new RegExp montado com variável \(termo\)/);
  const L = G111.procurarRegexArriscada([{ caminho: "m.js", texto: "x".repeat(2001) + "\nconst a = /(a+)+$/;" }]);
  igual(L.avisos, ["m.js:1: linha com mais de 2.000 letras, não conferida"]); assert.equal(L.achados.length, 1, "a linha seguinte é lida");
  const GR = (n, extra = "") => "const a = /" + "(?:)".repeat(n) + extra + "/;";
  igual(G111.procurarRegexArriscada([{ caminho: "g.js", texto: GR(260) }]), { achados: [], avisos: ["g.js:1: padrão grande demais para conferir (mais de 1.000 letras)"] });
  igual(G111.procurarRegexArriscada([{ caminho: "g.js", texto: GR(247, "(a+)+$") }]).achados.length, 1, "até 1.000 letras é conferido");
  const ALTS = []; for (let c = 0x100; ALTS.join("|").length < 960; c++) ALTS.push(String.fromCharCode(c));
  const LINHA_ALT = "const r = /(?:" + ALTS.join("|") + ")+/;\n";
  const T = G111.procurarRegexArriscada([{ caminho: "alt.js", texto: LINHA_ALT.repeat(2000) }, { caminho: "outro.js", texto: "const a = /(a+)+$/;" }]);
  assert.match(T.avisos[0], /^alt\.js:\d+: a conferência parou aqui \(passou do teto de trabalho\); o que vem depois, neste arquivo e nos outros, não foi conferido$/); igual(T.achados, [], "o outro arquivo não foi conferido e o aviso diz isso");
  igual(G111.procurarRegexArriscada([{ caminho: "x.js", texto: "a".repeat(2000001) }, null, { caminho: "n.js" }, { caminho: "o.js", texto: 5 }]).avisos.length, 4);
  assert.equal(G111.procurarRegexArriscada([{ caminho: "a.js", texto: "const a = /(a+)+$/;\n".repeat(600) }]).achados.length, 501, "no máximo 500 achados e um aviso");
  for (const t of [null, undefined, 5, "x", {}, new Array(5001).fill({ caminho: "a", texto: "" })]) igual(G111.procurarRegexArriscada(t), { achados: ["Não deu para ler: passe uma lista de { caminho, texto } com até 5.000 arquivos de texto."], avisos: [] }, typeof t);
  igual(G111.regexDoCodigo(5), []); igual(G111.regexDoCodigo("const a = /(a+)+$/gi;"), [{ linha: 1, fonte: "(a+)+$", flags: "gi" }]);
  igual(G111.regexDoCodigo("const a = new RegExp(`a${b}c`);")[0].fonte, "a(?:x)c", "o ${} vira um pedaço qualquer");
  for (const n of [34, 60, 900]) assert.ok(ms1(() => G111.regexDoCodigo("new RegExp('" + "\\".repeat(n) + "x")) < 1500, "uma linha de barras não trava o leitor do código: " + n);
  hostil("procurarRegexArriscada", (a) => G111.procurarRegexArriscada(a), [[{ caminho: "a.js", texto: COD }]]);
  hostil("regexDoCodigo", (a) => G111.regexDoCodigo(a), [COD]);
});

// O molde: src/ e sw.js. A linha com `// regex-ok: motivo` foi lida à mão e fica fora da busca (o motivo é obrigatório).
const SEM_MARCADAS = (texto) => texto.split("\n").map((l) => (/\/\/ regex-ok: \S/.test(l) ? "" : l)).join("\n");
const arquivosDoApp = () => listar("src").concat(["sw.js"]).filter((f) => /\.m?js$/.test(f)).map((f) => ({ caminho: f.replace(/\\/g, "/"), texto: SEM_MARCADAS(ler(f)) }));

test("111: o código do molde (src/ e sw.js) não tem padrão arriscado nem new RegExp montado com variável", () => {
  const arquivos = arquivosDoApp();
  assert.ok(arquivos.length > 30, "leu o src do app (" + arquivos.length + " arquivos)");
  igual(G111.procurarRegexArriscada(arquivos), { achados: [], avisos: [] });
});

test("111: a linha com `// regex-ok:` só some da busca com o motivo escrito, e o padrão de e-mail do registro de erro (regex-ok) não trava com 200.000 letras", () => {
  const ruim = "const a = /(a+)+$/;";
  assert.equal(G111.procurarRegexArriscada([{ caminho: "a.js", texto: SEM_MARCADAS(ruim + " // regex-ok: lido à mão") }]).achados.length, 0);
  assert.equal(G111.procurarRegexArriscada([{ caminho: "a.js", texto: SEM_MARCADAS(ruim + " // regex-ok:") }]).achados.length, 1, "sem motivo não vale");
  assert.equal(G111.procurarRegexArriscada([{ caminho: "a.js", texto: SEM_MARCADAS(ruim) }]).achados.length, 1);
  const marcadas = listar("src").filter((f) => /\/\/ regex-ok: \S/.test(ler(f)));
  assert.deepEqual(marcadas.map((f) => f.replace(/\\/g, "/")), ["src/erro.js"], "só o registro de erro tem exceção, e ela corta o texto antes de trocar");
  const E = createRequire(import.meta.url)("../src/erro.js");
  for (const t of ["a".repeat(200000), "1".repeat(200000), "a.".repeat(100000)]) assert.ok(ms1(() => E.limparTexto(t, 2000)) < 1500, "limparTexto trava com " + t.slice(0, 4) + "…");
});

// ---------- Segurança 112: security.txt ----------
const G112 = semSufixo(nota("seguranca", 112));
const DIA = 86400000;
const SEC = ler(".well-known/security.txt");
// O security.txt do APP-MOLDE, com os <...> do modelo: os testes do herdeiro (preencher e acusar o que sobrou) partem dele, não do arquivo já preenchido deste app.
const SEC_MODELO = "# Achou uma falha de segurança? Escreva para o contato abaixo. Respondemos em até 5 dias úteis.\nContact: mailto:contato.<app>@gruposolufacil.com.br\nExpires: 2027-12-17T03:00:00Z\nPreferred-Languages: pt-BR, en\nCanonical: https://<dominio-do-app>/.well-known/security.txt\n";
const DOMINIO_SEC = /Canonical: https:\/\/([^/\s]+)\//.exec(SEC)[1];
// O molde ainda tem os <...> do CLAUDE.md: enquanto o título for "# <Nome oficial do app>", o contato e o endereço do security.txt podem ser o modelo. App novo troca os dois e a conferência passa a exigir os de verdade.
const MODELO = /^# <Nome oficial do app>/m.test(ler("CLAUDE.md"));
const EMAIL_DO_APP = /E-mail de contato: `([^`]+)`/.exec(ler("CLAUDE.md"))[1];
const CONTATOS = ["mailto:" + EMAIL_DO_APP];
const AGORA = () => Date.now(); // relógio-livre: a conferência de validade precisa do dia de hoje de verdade (é ela que acusa o arquivo vencido)
const AG = Date.UTC(2026, 11, 22, 15, 0, 0);
const iso = (t) => new Date(t).toISOString().replace(".000Z", "Z");
const com = (re, novo, texto = SEC) => { assert.ok(re.test(texto), "âncora do defeito não está no security.txt: " + re); return texto.replace(re, novo); };
const conf = (texto, o = {}) => G112.conferirSecurityTxt(texto, { agora: AG, contatos: CONTATOS, aviso: 0, ...o });
const exp = (v) => conf(com(/Expires: .*/, "Expires: " + v));
const ger = (o = {}) => G112.gerarSecurityTxt({ site: "https://dominio.test", contato: EMAIL_DO_APP, politica: "/seguranca", agora: AG, contatos: CONTATOS, ...o });

test("112: o security.txt do molde existe, tem o contato do app, está dentro do prazo (até 365 dias) e ainda não venceu", (t) => {
  const falhas = conf(SEC, { agora: AGORA() });
  assert.deepEqual(falhas, [], "renove com gerarSecurityTxt (tests/apoio/seguranca/seguranca-112.js) e troque o Expires");
  assert.ok(SEC.includes("Contact: mailto:" + EMAIL_DO_APP), "o contato é o e-mail de contato do CLAUDE.md");
  const vence = Date.parse(/Expires: (\S+)/.exec(SEC)[1]);
  const dias = Math.floor((vence - AGORA()) / DIA);
  if (dias < 30) t.diagnostic("security.txt vence em " + dias + " dia(s): publique de novo (gerarSecurityTxt) antes que a conferência passe a falhar");
  igual(sobraDoModelo(SEC, EMAIL_DO_APP, MODELO), [], "o app deixou de ser modelo: troque <app> e <dominio-do-app> do security.txt pelos de verdade");
  assert.equal(conf(SEC + "Policy: https://outro.test/seguranca\n").filter((x) => /Policy é de outro site/.test(x)).length, 1, "Policy de outro site é acusada mesmo com o <dominio-do-app> do modelo");
  assert.deepEqual(conf(SEC + "Policy: https://" + DOMINIO_SEC + "/seguranca\n"), [], "Policy do mesmo domínio do Canonical passa");
});

// Só o app que já não é modelo (o título do CLAUDE.md foi trocado) é cobrado pelo que sobrou de <...>; o molde, que ainda é modelo, nunca é obrigado a ter o <...>.
const sobraDoModelo = (sec, email, modelo) => (modelo ? [] : [/[<>]/.test(sec) && "sobrou <...> no security.txt", /[<>]/.test(email) && "sobrou <...> no e-mail de contato"].filter(Boolean));

test("112: um app herdeiro que preencheu o modelo (nome, contato e domínio) passa na conferência do arquivo e do ar; o <...> que sobra só é acusado quando o app deixou de ser modelo", async () => {
  const contatos = ["mailto:contato.meuapp@gruposolufacil.com.br"], preenchido = SEC_MODELO.replace(/<app>/g, "meuapp").replace(/<dominio-do-app>/g, "meuapp.com.br");
  igual(conf(preenchido, { contatos, site: "https://meuapp.com.br" }), []);
  igual(conf(preenchido + "Policy: https://meuapp.com.br/seguranca\n", { contatos, site: "https://meuapp.com.br", exigirPolicy: true }), [], "com a página de política que o herdeiro criar");
  igual(await G112.conferirNoAr("https://meuapp.com.br", { buscar: async () => new Response(preenchido, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } }), agora: AG, contatos }), []);
  igual(sobraDoModelo(SEC_MODELO, "contato.<app>@gruposolufacil.com.br", true), [], "o molde pode ter o <...>");
  igual(sobraDoModelo(SEC_MODELO, "contato.<app>@gruposolufacil.com.br", false), ["sobrou <...> no security.txt", "sobrou <...> no e-mail de contato"], "o app que já nomeou, não");
  igual(sobraDoModelo(preenchido, "contato.meuapp@gruposolufacil.com.br", false), []);
});

test("112: o arquivo gerado (validade à meia-noite de Brasília) confere sozinho, em qualquer dia e hora, inclusive na virada do ano e em fevereiro", () => {
  for (const [agora, dias, esperado] of [["2026-12-15T23:59:00-03:00", 1, "2026-12-17T03:00:00Z"], ["2026-12-16T00:00:00-03:00", 1, "2026-12-17T03:00:00Z"], ["2026-12-31T23:59:00-03:00", 1, "2027-01-02T03:00:00Z"], ["2027-02-28T23:59:00-03:00", 1, "2027-03-02T03:00:00Z"], ["2027-12-14T23:59:00-03:00", 365, "2028-12-13T03:00:00Z"], ["2026-12-31T23:30:00-03:00", 365, "2027-12-31T03:00:00Z"]]) {
    const a = Date.parse(agora), r = ger({ agora: a, dias });
    assert.equal(r.texto.match(/Expires: (\S+)/)[1], esperado, agora + " dias " + dias);
    assert.deepEqual(conf(r.texto, { agora: a }), [], "o arquivo gerado não se contradiz: " + agora);
  }
});

test("112: o gerador recusa site que não é https, contato de fora da lista, política de outro site, dias fora de 1 a 365, data ruim e idiomas sem pt-BR", () => {
  const erro = (o) => ger(o).erro;
  assert.match(erro({ site: "http://dominio.test" }), /o site tem de ser um endereço https/);
  assert.match(erro({ site: "https://u:s@dominio.test" }), /o site tem de ser um endereço https/);
  assert.match(erro({ contato: "vendas@outro.test" }), /o contato tem de ser um destes: mailto:/);
  assert.match(erro({ contato: EMAIL_DO_APP + "\nExpires: 2099-01-01T00:00:00Z" }), /o contato tem de ser/, "quebra de linha no contato não escreve outro campo");
  assert.match(erro({ politica: "https://evil.test/x" }), /caminho do próprio site/); assert.match(erro({ politica: "//evil.test" }), /caminho do próprio site/);
  for (const dias of [0, -1, 366, 1.5, NaN, "9"]) assert.match(erro({ dias }), /dias tem de ser um número inteiro de 1 a 365/, String(dias));
  for (const agora of [NaN, undefined, Infinity, "x"]) assert.match(erro({ agora }), /diga a data de hoje/, String(agora));
  assert.match(erro({ idiomas: ["en"] }), /com pt-BR dentro/); assert.match(erro({ idiomas: ["pt_BR"] }), /idiomas tem de ser/);
  assert.equal(ger({ dias: 1, agora: Date.parse("2026-12-15T23:59:00-03:00") }).texto.match(/Expires: (\S+)/)[1], "2026-12-17T03:00:00Z", "dias 1 às 23h59 vale até a meia-noite seguinte, não por um minuto");
  assert.match(G112.gerarSecurityTxt(null).erro, /passe \{ site, contato, politica, agora \}/);
  hostil("gerarSecurityTxt", (o) => G112.gerarSecurityTxt(o), [{ site: "https://dominio.test", contato: EMAIL_DO_APP, politica: "/seguranca", agora: AG, contatos: CONTATOS }]);
});

test("112: cada defeito do security.txt é acusado com a frase certa (exemplos montados por troca no arquivo do molde)", () => {
  const CASOS = [
    ["campo desconhecido", conf(SEC + "Foo: bar\n"), "linha 6: campo desconhecido Foo"],
    ["linha fora do formato", conf(SEC + "isto não é campo\n"), "linha 6: não é \"Campo: valor\""],
    ["valor vazio", conf(SEC + "Contact:\n"), "linha 6: não é \"Campo: valor\""],
    ["sem Contact", conf(com(/Contact: .*\n/, "")), "falta Contact"],
    ["Contact de outro endereço", conf(com(/Contact: .*/, "Contact: mailto:vendas@outro.test")), "linha 2: Contact tem de ser " + CONTATOS[0]],
    ["Contact com cópia escondida", conf(com(/Contact: .*/, "Contact: " + CONTATOS[0] + "?cc=x@y.test")), "linha 2: Contact tem de ser " + CONTATOS[0]],
    ["sem Expires", conf(com(/Expires: .*\n/, "")), "falta Expires"],
    ["Expires repetido", conf(SEC + "Expires: " + iso(AG + 100 * DIA) + "\n"), "Expires aparece mais de uma vez"],
    ["Expires com data que não existe", exp("2027-02-30T03:00:00Z"), "Expires fora do formato ou data que não existe (use 2027-12-01T03:00:00Z): 2027-02-30T03:00:00Z"],
    ["Expires com hora 24", exp("2027-06-01T24:00:00Z"), "Expires fora do formato ou data que não existe (use 2027-12-01T03:00:00Z): 2027-06-01T24:00:00Z"],
    ["Expires sem Z", exp("2027-06-01T03:00:00"), "Expires fora do formato ou data que não existe (use 2027-12-01T03:00:00Z): 2027-06-01T03:00:00"],
    ["Expires só com o dia", exp("2027-06-01"), "Expires fora do formato ou data que não existe (use 2027-12-01T03:00:00Z): 2027-06-01"],
    ["Expires vencido", exp("2020-01-01T03:00:00Z"), "security.txt venceu em 2020-01-01T03:00:00Z; publique de novo"],
    ["Expires agora exato", exp(iso(AG)), "security.txt venceu em " + iso(AG) + "; publique de novo"],
    ["Expires a mais de um ano", exp(iso(AG + 365 * DIA + 3600000)), "Expires a mais de 365 dias (" + iso(AG + 365 * DIA + 3600000) + "); use até 365 dias"],
    ["Expires perto de vencer (aviso de 30 dias)", conf(com(/Expires: .*/, "Expires: " + iso(AG + 5 * DIA)), { aviso: 30 }), "security.txt vence em 5 dia(s); publique de novo"],
    ["Policy sem https", conf(SEC + "Policy: http://dominio.test/seguranca\n"), "linha 6: Policy tem de ser https://"],
    ["sem Policy (quando o app exige)", conf(SEC, { exigirPolicy: true }), "falta Policy (a página que diz o que pode testar e o que não pode)"],
    ["Policy de outro site", conf(SEC.replace(/^Canonical: .*$/m, "Canonical: https://dominio.test/.well-known/security.txt") + "Policy: https://outro.test/seguranca\n"), "linha 6: Policy é de outro site (outro.test); tem de ser do site dominio.test"],
    ["Policy de outro site (com o site conferido)", conf(SEC + "Policy: https://outro.test/seguranca\n", { site: "https://dominio.test" }), "linha 6: Policy é de outro site (outro.test); tem de ser do site dominio.test"],
    ["Canonical sem https", conf(com(/Canonical: https/, "Canonical: http")), "linha 5: Canonical tem de ser https://"],
    ["Encryption sem https", conf(SEC + "Encryption: http://x.test/k\n"), "linha 6: Encryption tem de ser https://"],
    ["Acknowledgments sem https", conf(SEC + "Acknowledgments: ftp://x.test\n"), "linha 6: Acknowledgments tem de ser https://"],
    ["sem Preferred-Languages", conf(com(/Preferred-Languages: .*\n/, "")), "falta Preferred-Languages com pt-BR"],
    ["só em inglês", conf(com(/Preferred-Languages: .*/, "Preferred-Languages: en")), "falta Preferred-Languages com pt-BR"],
    ["Canonical de outro endereço (com o site conferido)", conf(com(/Canonical: .*/, "Canonical: https://outro.test/.well-known/security.txt"), { site: "https://dominio.test" }), "Canonical não é https://dominio.test/.well-known/security.txt"],
    ["site para conferir sem https", conf(SEC, { site: "http://dominio.test" }), "o site para conferir tem de ser um endereço https://"],
    ["com a marca BOM", conf("\ufeff" + SEC), "o arquivo começa com a marca BOM: salve em UTF-8 sem BOM, senão a primeira linha não é lida"],
    ["texto antes do bloco assinado (PGP)", conf("Contact: mailto:vendas@outro.test\n" + "-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\n" + SEC + "-----BEGIN PGP SIGNATURE-----\n\nabc\n-----END PGP SIGNATURE-----\n"), "há texto antes do bloco assinado (PGP): só vale o que está dentro da assinatura, e o resto engana quem lê"],
    ["texto depois da assinatura (PGP)", conf("-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\n" + SEC + "-----BEGIN PGP SIGNATURE-----\n\nabc\n-----END PGP SIGNATURE-----\nContact: mailto:vendas@outro.test\n"), "há texto depois da assinatura (PGP): só vale o que está dentro dela"],
    ["sem a data de hoje", G112.conferirSecurityTxt(SEC, { contatos: CONTATOS }), "Não deu para conferir: diga a data de hoje (agora, em milissegundos)."],
    ["arquivo grande demais", G112.conferirSecurityTxt("x".repeat(20001), { agora: AG }), "Não deu para ler: o arquivo security.txt precisa ser um texto de até 20.000 letras."],
  ];
  for (const [nome, achados, frase] of CASOS) assert.ok(achados.includes(frase), nome + ": esperava \"" + frase + "\" e veio " + JSON.stringify(achados));
  // o que passa: quebra de linha do Windows, comentário, nome em minúsculas, sem quebra no fim, campos opcionais
  for (const [nome, texto] of [["CRLF", SEC.replace(/\n/g, "\r\n")], ["comentário e linha vazia", "# a\n\n# b\n" + SEC], ["nome em minúsculas", SEC.replace("Contact:", "contact:")], ["sem quebra no fim", SEC.replace(/\n$/, "")], ["Encryption e Hiring", SEC + "Encryption: https://x.test/k\nHiring: https://x.test/v\n"], ["pt só", SEC.replace("pt-BR, en", "pt")], ["Contact em maiúsculas", SEC.replace(CONTATOS[0], CONTATOS[0].toUpperCase())]]) igual(conf(texto), [], nome);
  // Expires: o limite de 365 dias e o de 30 dias são exatos
  igual(exp(iso(AG + 365 * DIA)), [], "exatamente 365 dias");
  igual(conf(com(/Expires: .*/, "Expires: " + iso(AG + 30 * DIA)), { aviso: 30 }), [], "exatamente 30 dias"); assert.equal(conf(com(/Expires: .*/, "Expires: " + iso(AG + 30 * DIA - 1000)), { aviso: 30 }).length, 1);
});

test("112: a conferência do que está no ar (resposta de mentira) acusa status, tipo, charset, corpo grande, espera sem fim e confere o conteúdo", async () => {
  const SITE = "https://dominio.test", URL = SITE + "/.well-known/security.txt";
  const BOM = SEC.replace(/^(Canonical: https:\/\/)[^/\s]+/m, "$1dominio.test").replace(/^(Policy: https:\/\/)[^/\s]+/m, "$1dominio.test");   // o molde leva <dominio-do-app>; o app herdeiro, o domínio de verdade: nos dois a conferência do ar roda sobre o mesmo texto
  const resp = (status, tipo, corpo, extra = {}) => async () => ({ status, headers: new Headers(tipo === null ? {} : { "content-type": tipo }), text: async () => corpo, ...extra });
  const noar = (buscar, o = {}, site = SITE) => G112.conferirNoAr(site, { buscar, agora: AG, contatos: CONTATOS, ...o });
  const ok = BOM.replace(/Expires: .*/, "Expires: " + iso(AG + 100 * DIA));
  igual(await noar(resp(200, "text/plain; charset=utf-8", ok)), [], "no ar e em ordem");
  igual(await noar(resp(200, "text/plain", ok)), [], "sem charset vale"); igual(await noar(resp(200, "TEXT/PLAIN; Charset=UTF-8", ok)), []);
  for (const [r, re] of [[resp(404, "text/html", "x"), /respondeu 404$/], [resp(301, "text/html", ""), /respondeu 301$/], [async () => null, /respondeu nada$/]]) { const a = await noar(r); assert.ok(a.length === 1 && re.test(a[0]), JSON.stringify(a)); }
  igual((await noar(resp(200, "text/html", "<html>")))[0], URL + " veio como text/html; tem de ser text/plain");
  igual((await noar(resp(200, null, ok)))[0], URL + " veio como sem tipo; tem de ser text/plain");
  igual(await noar(resp(200, "text/plain; charset=iso-8859-1", ok)), [URL + " veio com charset que não é UTF-8 (text/plain; charset=iso-8859-1)"]);
  igual(await noar(resp(200, "text/plain", ok.replace(/Contact: .*/, "Contact: mailto:vendas@outro.test"))), ["linha 2: Contact tem de ser " + CONTATOS[0]], "confere o conteúdo também");
  igual(await noar(async () => { throw new Error("rede"); }), [URL + " não respondeu (rede, certificado ou tempo esgotado)"]);
  igual(await noar(resp(200, "text/plain", "", { text: async () => { throw new Error("corpo"); } })), ["Não deu para conferir o que está no ar."]);
  igual(await noar(resp(200, "text/plain", "x".repeat(20001))), ["Não deu para ler: o arquivo security.txt precisa ser um texto de até 20.000 letras."]);
  for (const b of [null, undefined, 5, {}]) igual(await noar(b), ["Não deu para conferir o que está no ar: falta a função que busca o endereço (buscar)."]);
  for (const s of [null, "", "http://dominio.test", "dominio.test", 5]) igual(await noar(resp(200, "text/plain", ok), {}, s), ["o site para conferir tem de ser um endereço https://"]);
  // espera sem fim: a resposta e o corpo têm teto de tempo próprio, mesmo se `buscar` ignorar o cancelamento
  const antes = process.hrtime.bigint();
  igual(await noar(async () => new Promise(() => {}), { tempoMs: 100 }), [URL + " não respondeu (rede, certificado ou tempo esgotado)"]);
  igual(await noar(resp(200, "text/plain", "", { text: () => new Promise(() => {}) }), { tempoMs: 100 }), [URL + " respondeu mas o corpo não chegou a tempo"]);
  assert.ok(Number(process.hrtime.bigint() - antes) / 1e6 < 3000, "esperou demais");
  // corpo grande lido aos pedaços e cortado (um arquivo de 50 MB não é lido inteiro)
  let lidos = 0, cancelou = false;
  const grande = new ReadableStream({ pull(c) { lidos++; c.enqueue(new TextEncoder().encode("x".repeat(10000))); if (lidos > 5000) c.close(); }, cancel() { cancelou = true; } });
  igual(await noar(async () => ({ status: 200, headers: new Headers({ "content-type": "text/plain" }), body: grande })), [URL + " tem mais de 20.000 letras (o corpo foi lido só até o limite)"]);
  assert.ok(lidos <= 8 && cancelou, "leu " + lidos + " pedaços e o fluxo " + (cancelou ? "foi" : "não foi") + " cancelado");
  igual(await noar(async () => new Response(ok, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } })), [], "uma Response de verdade passa");
  hostilCampos("conferirNoAr", (o) => G112.conferirNoAr(SITE, o), { buscar: resp(200, "text/plain", ok), agora: AG });
});
