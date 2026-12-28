// Trazido do Repositório SoluFácil, regra 11 de testes (docs/testes/regras/regra11.mjs), em 02/12/2026.
// Regra 11: teste de unidade nunca sai para a internet.
// Teste que chama o Supabase de verdade, o ViaCEP ou o Mercado Pago passa no computador, falha no
// CI sem rede, gasta cota, demora e pode gravar dado em produção. Aqui toda conexão que não é da
// própria máquina (localhost, 127.x, ::1 ou soquete local) falha na hora, com o endereço na mensagem,
// antes de qualquer pacote sair. Vale para fetch, http, https, WebSocket, cliente de banco e DNS.
// Limites conhecidos: worker_threads e child_process (curl) não herdam o bloqueio; import nomeado de `lookup` guarda a função original. Use o import padrão (`import dns from 'node:dns'`).
// Uso: node --import ./regra11-preparo.mjs --test tests/
//      REDE_PERMITIDA=servidor.local node --import ...   (exceção escrita, separada por vírgula)

import net from 'node:net';
import dns from 'node:dns';

const LOCAL = /^(localhost|127(?:\.\d{1,3}){3}|::1|\[::1\]|::ffff:127(?:\.\d{1,3}){3})$/i;

export function local(host, permitidos = []) {
  const h = String(host ?? 'localhost').toLowerCase().replace(/\.$/, '');
  return h === '' || LOCAL.test(h) || permitidos.includes(h);
}

const erro = (o) => Object.assign(new Error(`o teste tentou sair para a internet: ${o}. Use o Supabase falso (regra 25) ou um servidor local`), { code: 'REDE_BLOQUEADA' });

export function bloquearRede({ permitidos = (process.env.REDE_PERMITIDA || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) } = {}) {
  const conectar = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    let o = args[0];
    if (Array.isArray(o)) o = o[0]; // net.connect passa os argumentos já arrumados numa lista
    if (typeof o === 'object' && o !== null) {
      if (!local(o.host, permitidos)) throw erro(`${o.host}:${o.port}`); // soquete de arquivo não tem host
    } else if (typeof o === 'number' || /^\d+$/.test(String(o))) {
      if (!local(typeof args[1] === 'string' ? args[1] : 'localhost', permitidos)) throw erro(`${args[1]}:${o}`);
    }
    return conectar.apply(this, args);
  };

  const procurar = dns.lookup;
  dns.lookup = function (host, ...resto) {
    if (!local(host, permitidos)) throw erro(`busca do nome ${host}`);
    return procurar.call(this, host, ...resto);
  };
  const procurarP = dns.promises.lookup;
  dns.promises.lookup = async (host, ...resto) => {
    if (!local(host, permitidos)) throw erro(`busca do nome ${host}`);
    return procurarP(host, ...resto);
  };

  // Consultas de DNS que não passam pelo lookup (resolve4, resolveTxt, Resolver...).
  for (const alvo of [dns, dns.promises]) {
    for (const nome of Object.keys(alvo)) {
      if (!/^resolve/.test(nome) || typeof alvo[nome] !== 'function') continue;
      const original = alvo[nome];
      alvo[nome] = function (host, ...resto) {
        if (typeof host === 'string' && !local(host, permitidos)) throw erro(`busca do nome ${host}`);
        return original.call(this, host, ...resto);
      };
    }
  }

  const buscar = globalThis.fetch;
  if (buscar) {
    globalThis.fetch = async function (recurso, ...resto) {
      const url = new URL(typeof recurso === 'string' || recurso instanceof URL ? String(recurso) : recurso.url);
      if (!local(url.hostname, permitidos)) throw erro(`${url.protocol}//${url.host}`);
      return buscar.call(this, recurso, ...resto);
    };
  }
}
