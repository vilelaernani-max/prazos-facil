// Medidas de layout reutilizáveis nos testes de tela (sem rolagem lateral, nada fora da janela, texto dentro da própria caixa).
export function medirLayout(pagina) {
  return pagina.evaluate(() => {
    const w = window.innerWidth;
    const fora = [], estoura = [];
    for (const e of document.body.querySelectorAll("*")) {
      if (!e.checkVisibility()) continue;
      const r = e.getBoundingClientRect();
      const nome = e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.className ? "." + String(e.className).split(" ")[0] : "");
      if (r.width && (r.left < -0.5 || r.right > w + 0.5)) fora.push(nome + " " + Math.round(r.left) + ".." + Math.round(r.right));
      const cs = getComputedStyle(e);
      if (cs.display !== "inline" && e.scrollWidth > e.clientWidth + 1 && !["scroll", "auto", "hidden"].includes(cs.overflowX) && e.tagName !== "HTML" && e.tagName !== "BODY" && !e.matches("input, textarea")) estoura.push(nome + " " + e.scrollWidth + ">" + e.clientWidth);
    }
    return { sw: document.documentElement.scrollWidth, w, fora, estoura };
  });
}

// Todo texto visível da página (nós de texto, aria-label, title e placeholder), sem o texto digitado pelo usuário (.item-texto).
export function textosVisiveis(pagina) {
  return pagina.evaluate(() => {
    const textos = [];
    const andador = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = andador.nextNode(); n; n = andador.nextNode()) {
      const e = n.parentElement;
      if (!e || !e.checkVisibility() || e.closest(".item-texto") || ["SCRIPT", "STYLE"].includes(e.tagName)) continue;
      const t = n.textContent.trim();
      if (t) textos.push(t);
    }
    for (const e of document.body.querySelectorAll("[aria-label], [title], [placeholder]")) {
      if (!e.checkVisibility() || e.closest(".item-texto")) continue;
      for (const a of ["aria-label", "title", "placeholder"]) if (e.getAttribute(a)) textos.push(e.getAttribute(a));
    }
    return textos;
  });
}
