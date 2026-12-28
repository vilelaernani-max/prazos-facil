#!/usr/bin/env python3
"""Recomprime arquivos .woff com zopfli, sem perder nada: cada tabela da fonte fica com os mesmos bytes depois de descomprimir
(glifos, métricas e cmap iguais); só muda o tamanho do arquivo. Diretório e blocos de metadados e de dados privados passam intactos.
Uso: pip install zopfli; python3 tools/recomprimir-woff.py fonts/*.woff   (reescreve cada arquivo só se ficar menor)
Depois rode npm test: tests/leva8.test.mjs confere as tabelas contra tests/fixtures/peso-sem-perda.json."""
import struct, sys, zlib

CAB = '>4sIIHHIHHIIIII'  # assinatura, sfnt, tamanho, tabelas, reservado, tamanho sfnt, versão (2), metadados (3), privado (2)

def pad(b):
    return b + b'\0' * ((-len(b)) % 4)

def recomprimir(d):
    if len(d) < 44 or d[:4] != b'wOFF':
        raise ValueError('não é um arquivo woff (falta a assinatura wOFF)')
    import zopfli.zlib as zz  # só depois de conferir o arquivo: recusar um não-woff não pede o pacote
    sig, flav, _, n, res, tsz, maj, mn, mo, ml, mol, po, pl = struct.unpack(CAB, d[:44])
    blocos = []
    for i in range(n):
        tag, off, cl, ol, cs = struct.unpack('>4sIIII', d[44 + 20 * i:64 + 20 * i])
        bruto = d[off:off + cl]
        dados = zlib.decompress(bruto) if cl < ol else bruto
        c = zz.compress(dados, numiterations=200) if dados else dados
        if len(c) >= len(dados): c = dados   # tabela que não comprime fica sem compressão
        if len(c) > cl: c = bruto            # nunca piora o que já estava
        blocos.append((tag, c, ol, cs))
    corpo, dirs = b'', b''
    for tag, c, ol, cs in blocos:
        dirs += struct.pack('>4sIIII', tag, 44 + 20 * n + len(corpo), len(c), ol, cs)
        corpo += pad(c)
    mo2 = ml2 = po2 = pl2 = 0
    if ml: mo2, ml2, corpo = 44 + 20 * n + len(corpo), ml, corpo + pad(d[mo:mo + ml])
    if pl: po2, pl2, corpo = 44 + 20 * n + len(corpo), pl, corpo + d[po:po + pl]
    total = 44 + 20 * n + len(corpo)
    return struct.pack(CAB, sig, flav, total, n, res, tsz, maj, mn, mo2, ml2, mol, po2, pl2) + dirs + corpo

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    for arq in sys.argv[1:]:
        antes = open(arq, 'rb').read()
        depois = recomprimir(antes)
        if len(depois) < len(antes):
            open(arq, 'wb').write(depois)
        print(arq, len(antes), '->', min(len(depois), len(antes)))
