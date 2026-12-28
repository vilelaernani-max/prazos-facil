// Carregado pelo `npm test` (node --import) antes de qualquer teste: bloqueia a rede de fora (regra 11 de testes),
// conta as conferências de cada caso (regra 7) e confere o ambiente (regra 15: Node, fuso, idioma, versão das ferramentas).
import "./preparo-conferencia.mjs";
import { bloquearRede } from "./sem-rede.mjs";
import { exigirAmbiente } from "./ambiente-do-teste.mjs";
bloquearRede();
process.env.TZ ??= "America/Sao_Paulo"; // fuso combinado; TZ com erro de grafia é acusado logo abaixo
exigirAmbiente({ raiz: new URL("../..", import.meta.url).pathname });
