/* Página do cliente (entrega.html): entrega técnica no 3D + dúvidas + manual do operador.
   Roda depois do script principal e usa as funções dele (revStart, revGo, revStop, getRevisoes, frame...).
   Endereço: entrega.html?c=CODIGO (QR do adesivo de garantia) &cabine=1 (versão cabinada).
   Dados: entrega.json (roteiro, com páginas do manual) e manual-6000.json (sumário + texto de cada página).
   Imagens das páginas: manual/p-NNN.webp. */
(function(){
  const Q = new URLSearchParams(location.search);
  const CODIGO = (Q.get("c") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const CHAVE = "entrega6075:" + (CODIGO || "geral");
  const WA = {num: "551433516049", txt: "(14) 3351-6049"};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const semTags = s => String(s || "").replace(/<[^>]+>/g, "");
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const pad = n => String(n).padStart(3, "0");
  let E = null, M = null, vistos = {};
  try{ vistos = JSON.parse(localStorage.getItem(CHAVE) || "{}") || {}; }catch(e){}
  const salvar = () => { try{ localStorage.setItem(CHAVE, JSON.stringify(vistos)); }catch(e){} };

  /* ---------- montagem da tela ---------- */
  document.title = "Seu Mahindra 6075 · Manual e entrega técnica";
  const top = document.createElement("header"); top.className = "ct-top";
  const LINK_WA = `https://wa.me/${WA.num}?text=${encodeURIComponent("Olá! Tenho um Mahindra 6075" + (CODIGO ? " (adesivo " + CODIGO + ")" : "") + " e estou com uma dúvida:")}`;
  top.innerHTML = `<img src="Logo_Nova.png" alt="Nova Tratores"><div class="tt"><b>Seu Mahindra 6075</b><small>Entrega técnica e manual do operador</small></div><div class="tr" id="ctTr"></div><a class="wa" target="_blank" rel="noopener" href="${LINK_WA}"><span class="lg">WhatsApp da oficina</span><span class="cu">WhatsApp</span></a>`;
  document.body.prepend(top);
  /* palco: barra fina de carregamento + convite para começar */
  const viewerEl = document.querySelector(".viewer");
  const carga = document.createElement("div"); carga.className = "ct-carga"; carga.innerHTML = "<b></b>"; viewerEl.appendChild(carga);
  const hero = document.createElement("div"); hero.className = "ct-hero"; hero.hidden = true;
  hero.innerHTML = `<div class="tx"><b>Conheça o seu trator, passo a passo</b><span id="ctHeroTx">22 passos · cerca de 15 minutos · com narração</span></div><button class="ct-btn pri" id="ctHeroBtn">▶ Começar a entrega técnica</button>`;
  viewerEl.appendChild(hero);
  setInterval(() => { const l = $("#loading"), m = l && !l.hidden && /(\d+)\/(\d+)/.exec(l.textContent);
    carga.hidden = !(l && !l.hidden); if(m) carga.firstChild.style.width = (m[1] / m[2] * 100) + "%";
    hero.hidden = !E || !(l && l.hidden) || !!REV || pv.hidden === false; }, 300);
  const aside = document.querySelector("aside");
  const ct = document.createElement("div"); ct.className = "ct";
  ct.innerHTML = `
    <div class="ct-tabs" role="tablist">
      <button role="tab" aria-selected="true" data-t="ent">Entrega técnica</button>
      <button role="tab" aria-selected="false" data-t="duv">Dúvidas</button>
      <button role="tab" aria-selected="false" data-t="man">Manual</button>
    </div>
    <div class="ct-pane" data-p="ent">
      <button class="ct-btn pri full" id="ctTudo">▶ Assistir a entrega técnica completa</button>
      <div class="ct-prog"><i><b id="ctBar"></b></i><span id="ctProg"></span></div>
      <div id="ctLista"><p class="ct-vazio">Carregando…</p></div>
      <div class="ct-ajuda"><p>Ficou com dúvida ou acendeu uma luz no painel?</p>
        <a class="ct-btn ct-wa" target="_blank" rel="noopener" href="${LINK_WA}">Falar com a oficina · ${WA.txt}</a>
        <a class="ct-btn" id="ctGar" href="${CODIGO ? "/garantia/" + CODIGO : "/garantia"}">Ver a garantia do trator</a></div>
      <p class="ct-aviso" id="ctFonte"></p>
    </div>
    <div class="ct-pane" data-p="duv" hidden>
      <input class="ct-q" id="ctQ" type="search" placeholder="Escreva sua dúvida: óleo, luz do painel, pneu…" autocomplete="off" aria-label="Buscar no manual">
      <div class="ct-chips" id="ctChips"></div>
      <div id="ctRes"></div>
    </div>
    <div class="ct-pane ct-man" data-p="man" hidden><div id="ctMan"><p class="ct-vazio">Carregando…</p></div></div>`;
  aside.prepend(ct);
  const pv = document.createElement("div"); pv.className = "ct-pv"; pv.hidden = true;
  pv.innerHTML = `<div class="bar"><button id="pvAnt" aria-label="Página anterior">◀</button><span id="pvTit"></span><button id="pvZoom">Ampliar</button><button id="pvProx" aria-label="Próxima página">▶</button><button id="pvFechar">Fechar</button></div><div class="pg"><img id="pvImg" alt=""></div>`;
  document.body.appendChild(pv);

  ct.querySelectorAll(".ct-tabs button").forEach(b => b.onclick = () => aba(b.dataset.t));
  function aba(t){ ct.querySelectorAll(".ct-tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t)); ct.querySelectorAll(".ct-pane").forEach(p => p.hidden = p.dataset.p !== t); if(t === "duv") setTimeout(() => $("#ctQ").focus(), 50); }

  /* ---------- visor de páginas ---------- */
  let pvN = 1;
  function secaoDaPagina(n){ if(!M) return null; let melhor = null; M.secoes.forEach(s => { if(s.p <= n && n <= s.pf && (!melhor || s.id.split(".").length >= melhor.id.split(".").length)) melhor = s; }); return melhor; }
  function abrirPagina(n){ if(!M) return; pvN = Math.max(1, Math.min(M.total, n)); const s = secaoDaPagina(pvN);
    $("#pvImg").src = "manual/p-" + pad(pvN) + ".webp"; $("#pvImg").alt = "Página " + pvN + " do manual do operador";
    $("#pvTit").textContent = "Página " + pvN + (s ? " · " + s.id + " " + s.t : ""); pv.hidden = false; pv.querySelector(".pg").scrollTop = 0; document.body.style.overflow = "hidden"; }
  $("#pvAnt").onclick = () => abrirPagina(pvN - 1); $("#pvProx").onclick = () => abrirPagina(pvN + 1);
  $("#pvZoom").onclick = () => { pv.classList.toggle("zoom"); $("#pvZoom").textContent = pv.classList.contains("zoom") ? "Reduzir" : "Ampliar"; };
  $("#pvFechar").onclick = () => { pv.hidden = true; document.body.style.overflow = ""; };
  document.addEventListener("keydown", e => { if(pv.hidden) return; if(e.key === "Escape") $("#pvFechar").click(); if(e.key === "ArrowLeft") abrirPagina(pvN - 1); if(e.key === "ArrowRight") abrirPagina(pvN + 1); });
  const linksPaginas = pg => (pg || []).map(n => `<button data-pg="${n}">${n}</button>`).join(" ");
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-pg]"); if(b){ e.preventDefault(); abrirPagina(+b.dataset.pg); } });

  /* ---------- entrega técnica ---------- */
  function renderLista(){ const T = E.tarefas; let cap = null, h = "";
    T.forEach((x, i) => { if(x.cap !== cap){ cap = x.cap; h += `<div class="ct-cap">${esc(cap)}</div>`; }
      h += `<div class="ct-item" data-i="${i}"><div class="h" data-abre="${i}"><span class="n">${String(i + 1).padStart(2, "0")}</span><b>${esc(x.t)}</b>
        <button class="ct-ok" data-ok="${i}" aria-pressed="${!!vistos[i]}" title="Marcar como visto" aria-label="Visto: ${esc(x.t)}">✓</button></div>
        <div class="b" hidden><p>${x.d}</p><div class="acts"><button class="ct-btn pri" data-ver="${i}">▶ Ver no trator</button></div>
        <div class="ct-pg">Manual, página ${linksPaginas(x.pg)}</div></div></div>`; });
    $("#ctLista").innerHTML = h; progresso();
    $("#ctLista").querySelectorAll("[data-abre]").forEach(el => el.onclick = e => { if(e.target.closest("[data-ok]")) return; const b = el.nextElementSibling; b.hidden = !b.hidden; });
    $("#ctLista").querySelectorAll("[data-ok]").forEach(b => b.onclick = () => { const i = +b.dataset.ok; vistos[i] = !vistos[i]; if(!vistos[i]) delete vistos[i]; b.setAttribute("aria-pressed", !!vistos[i]); salvar(); progresso(); });
    $("#ctLista").querySelectorAll("[data-ver]").forEach(b => b.onclick = () => verNoTrator(+b.dataset.ver)); }
  function progresso(){ const n = E.tarefas.length, v = Object.keys(vistos).filter(k => vistos[k] && +k < n).length;
    $("#ctProg").textContent = `${v} de ${n} vistos`; $("#ctBar").style.width = (v / n * 100) + "%"; }
  function marcarVisto(i){ if(vistos[i]) return; vistos[i] = true; salvar(); const b = document.querySelector(`[data-ok="${i}"]`); if(b) b.setAttribute("aria-pressed", "true"); progresso(); }
  /* pré-carrega as falas gravadas (MP3) para não ter espera entre um passo e outro */
  let preCarregado = false;
  function preCarregarFalas(){ if(preCarregado || typeof FALA_AUDIO === "undefined" || !FALA_AUDIO) return; preCarregado = true;
    [...new Set(Object.values(FALA_AUDIO))].forEach((f, k) => setTimeout(() => fetch("audio/" + f).catch(() => {}), k * 60)); }
  async function verNoTrator(i){ if(matchMedia("(max-width:900px)").matches) window.scrollTo({top: 0, behavior: "smooth"}); else document.querySelector(".viewer").scrollIntoView({behavior: "smooth", block: "start"});
    aba("ent"); preCarregarFalas();
    await revStart("entrega"); if(i != null && REV){ const k = REV.caps.findIndex(c => c.tipo === "tarefa" && c.i === i); if(k >= 0) revGo(k); } }
  $("#ctTudo").onclick = () => verNoTrator(null); $("#ctHeroBtn").onclick = () => verNoTrator(null);
  /* acompanha a aula: destaca o passo atual na lista e marca como visto o que já passou */
  let ultimo = -1;
  setInterval(() => { if(!E) return; const c = REV && REV.h === "entrega" ? REV.caps[REV.k] : null, i = c && c.tipo === "tarefa" ? c.i : -1;
    if(i === ultimo) return; if(ultimo >= 0) marcarVisto(ultimo); ultimo = i;
    document.querySelectorAll(".ct-item").forEach(el => { const eu = +el.dataset.i === i; el.classList.toggle("cur", eu); if(i >= 0) el.querySelector(".b").hidden = !eu; });
    /* o passo atual abre sozinho na lista e aparece na tela */
    const el = i >= 0 && document.querySelector(`.ct-item[data-i="${i}"]`); if(el && !$("[data-p=ent]").hidden) el.scrollIntoView({behavior: "smooth", block: "start"}); }, 400);
  /* sair da aula sem remontar o trator inteiro */
  $("#aExit").onclick = () => { if(!REV) return; revStop(true); verTudo(); };
  function verTudo(){ const b = new THREE.Box3(); groups.forEach(g => b.union(new THREE.Box3().setFromObject(g))); extras.forEach(o => { if(!(o.userData && o.userData.oficina)) b.union(new THREE.Box3().setFromObject(o)); }); if(!b.isEmpty()) frame([-1.2, .6, 1], b); wake(); }

  /* ---------- dúvidas (busca no roteiro e no manual) ---------- */
  const PARADA = new Set("a o as os um uma uns umas de da do das dos e em no na nos nas para pra por com sem que qual quais como quando onde porque por que meu minha meus minhas seu sua o que eu ele ela isso esse essa este esta tem ter ta esta estao e ou se ao aos mais muito pode posso devo faz fazer trator".split(" "));
  const raiz = w => w.length > 4 ? w.replace(/(oes|aes|ais|eis|res|es|s)$/, m => m === "oes" || m === "aes" ? "o" : m === "ais" ? "al" : m === "eis" ? "el" : m === "res" ? "r" : "") : w;
  const termos = q => [...new Set(norm(q).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !PARADA.has(w)).map(raiz))];
  const conta = (txt, t) => { let n = 0, i = -1; while((i = txt.indexOf(t, i + 1)) >= 0 && n < 6) n++; return n; };
  function trecho(orig, nt, ts){ let i = -1; for(const t of ts){ const j = nt.indexOf(t); if(j >= 0 && (i < 0 || j < i)) i = j; } if(i < 0) i = 0;
    const a = Math.max(0, i - 90), b = Math.min(orig.length, i + 190); let o = orig.slice(a, b), n = nt.slice(a, b);
    /* marca os termos achados (a versão sem acento tem o mesmo tamanho do texto original) */
    const marcas = []; ts.forEach(t => { let k = -1; while((k = n.indexOf(t, k + 1)) >= 0) marcas.push([k, k + t.length]); });
    marcas.sort((x, y) => x[0] - y[0]); let h = "", p = 0; marcas.forEach(([x, y]) => { if(x < p) return; h += esc(o.slice(p, x)) + "<mark>" + esc(o.slice(x, y)) + "</mark>"; p = y; }); h += esc(o.slice(p));
    return (a > 0 ? "… " : "") + h.replace(/\n/g, " ") + (b < orig.length ? " …" : ""); }
  let PN = null;
  function buscar(q){ const ts = termos(q), box = $("#ctRes"); if(!ts.length){ box.innerHTML = ""; return; }
    const minimo = ts.length <= 2 ? ts.length : Math.ceil(ts.length * .6);
    /* passos da entrega */
    const tar = E.tarefas.map((x, i) => { const forte = norm(x.t + " " + (x.duvidas || []).join(" ") + " " + x.cap), fraco = norm(semTags(x.d)); let s = 0, ach = 0;
      ts.forEach(t => { const a = conta(forte, t) * 3 + conta(fraco, t); if(a) ach++; s += a; }); return {i, s, ach}; }).filter(r => r.ach >= minimo).sort((a, b) => b.s - a.s).slice(0, 3);
    /* páginas do manual */
    if(!PN) PN = M.paginas.map(norm);
    const pgs = M.paginas.map((t, k) => { const n = k + 1, sec = secaoDaPagina(n), nt = norm(sec ? sec.t : ""); let s = 0, ach = 0;
      ts.forEach(t => { const a = conta(PN[k], t) + conta(nt, t) * 4; if(a) ach++; s += a; }); return {n, s, ach, sec}; })
      .filter(r => r.ach >= minimo && r.n > 7).sort((a, b) => b.s - a.s).slice(0, 6);
    let h = "";
    tar.forEach(r => { const x = E.tarefas[r.i]; h += `<div class="ct-res"><span class="k">Entrega técnica · ${esc(x.cap)}</span><b>${esc(x.t)}</b><p>${x.d}</p>
      <div class="acts"><button class="ct-btn pri" data-ver2="${r.i}">▶ Ver no trator</button>${(x.pg || []).slice(0, 3).map(n => `<button class="ct-btn" data-pg="${n}">Página ${n}</button>`).join("")}</div></div>`; });
    pgs.forEach(r => { h += `<div class="ct-res"><span class="k">Manual · página ${r.n}</span><b>${esc(r.sec ? r.sec.id + " " + r.sec.t : "Página " + r.n)}</b><p>${trecho(M.paginas[r.n - 1], PN[r.n - 1], ts)}</p>
      <div class="acts"><button class="ct-btn" data-pg="${r.n}">Abrir a página ${r.n}</button></div></div>`; });
    if(!h) h = `<p class="ct-vazio">Não achamos “${esc(q)}” no manual. Tente outra palavra ou fale com a oficina:</p><a class="ct-btn ct-wa" target="_blank" rel="noopener" href="https://wa.me/${WA.num}?text=${encodeURIComponent("Olá! Tenho um Mahindra 6075 e minha dúvida é: " + q)}">Perguntar no WhatsApp</a>`;
    box.innerHTML = h; box.querySelectorAll("[data-ver2]").forEach(b => b.onclick = () => verNoTrator(+b.dataset.ver2)); }
  let espera = null; $("#ctQ").addEventListener("input", e => { clearTimeout(espera); espera = setTimeout(() => { if(E && M) buscar(e.target.value); }, 220); });
  const CHIPS = ["Qual óleo do motor", "Luz vermelha no painel", "Como ligar o trator", "Calibragem dos pneus", "Quando fazer revisão", "Água no diesel", "Ligar a tração 4x4", "Tomada de potência"];
  $("#ctChips").innerHTML = CHIPS.map(c => `<button>${esc(c)}</button>`).join("");
  $("#ctChips").querySelectorAll("button").forEach(b => b.onclick = () => { $("#ctQ").value = b.textContent; if(E && M) buscar(b.textContent); });

  /* ---------- manual (sumário) ---------- */
  function renderManual(){ const caps = M.secoes.filter(s => !s.id.includes("."));
    $("#ctMan").innerHTML = `<p class="ct-aviso" style="margin-top:0">Manual do Operador Linha 6000 (6065 e 6075). Toque numa parte para abrir a página.</p>` +
      caps.map(c => `<details><summary>${esc(c.id + ". " + c.t)} <small>p. ${c.p}</small></summary>${M.secoes.filter(s => s.id.startsWith(c.id + ".")).map(s => `<button data-pg="${s.p}"><span>${esc(s.id + " " + s.t)}</span><small>p. ${s.p}</small></button>`).join("") || `<button data-pg="${c.p}"><span>Abrir</span><small>p. ${c.p}</small></button>`}</details>`).join(""); }

  /* ---------- dados ---------- */
  Promise.all([fetch("entrega.json").then(r => r.json()), fetch("manual-6000.json").then(r => r.json())]).then(async ([e, m]) => {
    E = e.P2; M = m; const RV = await getRevisoes(); RV.P2 = RV.P2 || {};
    RV.P2.entrega = Object.assign({}, E, {rotulo: "Entrega técnica · Nova Tratores", fim: {st: "Fim da entrega técnica", tt: "Qualquer dúvida, consulte o manual nesta página ou fale com a oficina", dd: "As revisões obrigatórias são feitas na concessionária: 50 h, 300 h e depois a cada 300 h.", fala: "Fim da entrega técnica. Qualquer dúvida, consulte o manual nesta página ou fale com a oficina da Nova Tratores."}});
    renderLista(); renderManual(); $("#ctFonte").textContent = "Conteúdo tirado do " + m.fonte + ". O 3D é uma representação aproximada do trator.";
  }).catch(() => { $("#ctLista").innerHTML = `<p class="ct-vazio">Não foi possível carregar o conteúdo. Verifique a internet e abra de novo.</p>`; });

  /* dados do trator do adesivo (só funciona dentro do Portal; fora dele fica em branco) */
  if(CODIGO) fetch("/api/garantia-cliente/trator?c=" + CODIGO).then(r => r.ok ? r.json() : null).then(d => { const t = d && d.trator; if(!t) return;
    $("#ctTr").textContent = [t.modelo ? "Mahindra " + t.modelo : "", t.chassiFinal ? "chassi final " + t.chassiFinal : ""].filter(Boolean).join(" · "); }).catch(() => {});
})();
