// Valores hostis para as conferências da leva 6 (segurança e privacidade): cada função das notas recebe, em cada parâmetro, null, objeto que lança, Proxy desligado, Symbol e texto enorme,
// e tem de devolver uma frase ou lista, nunca o erro do motor ("Cannot read properties", "is not a function"). Lista do Repositório SoluFácil (tests/referencia23.test.mjs), enxuta.
import assert from "node:assert/strict";

export const tenta = (f) => { try { return f(); } catch (e) { return e; } };
export const tentaAsync = async (f) => { try { return await f(); } catch (e) { return e; } };
export const revogado = () => { const p = Proxy.revocable([], {}); p.revoke(); return p.proxy; };
export const getterQueLanca = (campos) => Object.defineProperties({}, Object.fromEntries(campos.map((c) => [c, { get() { throw new Error("segredo do motor"); }, enumerable: true }])));
export const HOSTIS = [null, undefined, NaN, Infinity, -0, 5n, Symbol("x"), revogado(), Object.create(null), getterQueLanca(["a", "b", "length", "caminho", "texto", "name", "message", "code", "stack"]), () => 1, new Date(NaN), /x/, "x".repeat(5000), "", "\0", [], {}, [null], 2 ** 53, -1, 0, true];
const MOTOR = /(is not|Cannot|Unexpected|Invalid |RangeError|segredo|\[object|is undefined|read propert)/;
export const semMotor = (e, nome) => assert.ok(!(e instanceof TypeError) && !MOTOR.test(e?.message ?? ""), nome + ": " + (e && e.message));
export const lixo = (r, nome) => assert.doesNotMatch(JSON.stringify(r, (k, v) => (typeof v === "bigint" ? String(v) : v)) ?? "", /undefined|\[object|segredo/, nome + " devolveu lixo");

// Chama `f(...base)` trocando um parâmetro de cada vez por cada valor hostil.
export const hostil = (nome, f, base) => { for (let i = 0; i < base.length; i++) for (const h of HOSTIS) { const a = base.slice(); a[i] = h; const r = tenta(() => f(...a)); if (r instanceof Error) semMotor(r, nome + " parâmetro " + i); else lixo(r, nome + " parâmetro " + i); } };
// Mesma ideia para um objeto de opções: cada campo é trocado por cada valor hostil.
export const hostilCampos = async (nome, f, base) => { for (const k of Object.keys(base)) for (const h of HOSTIS) { const r = await tentaAsync(() => f({ ...base, [k]: h })); if (r instanceof Error) semMotor(r, nome + " campo " + k); else lixo(r, nome + " campo " + k); } };
export const ms1 = (f) => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6; };
