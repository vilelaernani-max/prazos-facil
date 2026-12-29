// Janela de volta do login do Google (T-9): entrega o que veio depois do # ao app, pelo canal da mesma origem, apaga o endereço e fecha. Não lê, não guarda e não valida nada: quem confere o state é src/drive.js.
(function () {
  var hash = location.hash;
  try { history.replaceState(null, "", location.pathname); } catch (e) { /* sem history: segue */ }
  if (!hash || !window.BroadcastChannel) return;
  var canal = new BroadcastChannel("prazos-facil:drive");   // texto-tecnico: mesmo nome de Drive.CANAL (tests/drive.test.mjs confere)
  canal.postMessage({ tipo: "drive-retorno", hash: hash });
  setTimeout(function () { canal.close(); window.close(); }, 400);
})();
