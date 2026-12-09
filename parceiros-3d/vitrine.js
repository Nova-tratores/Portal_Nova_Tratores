/* Vitrine do catálogo 3D (Portal de Parceiros, 09/12/2026)
   Cartões por SISTEMA (passa para os lados) → cartões das PARTES do sistema → peça EXPLODIDA no visualizador completo.
   O cartão do meio é o PRÓPRIO visualizador (o #viewer muda de lugar, sem criar outro 3D); os dos lados mostram
   uma foto pronta (thumbs/<modelo>/<chave>.webp, gerada por um robô a partir deste mesmo arquivo com ?foto=1).
   Só liga com ?vitrine=1 no endereço; sem isso o index.html funciona como antes. */
(() => {
  const Q = new URLSearchParams(location.search);
  if (!Q.has("vitrine")) return;
  const FOTO = Q.has("foto");

  const viewerEl = document.getElementById("viewer"), casa = viewerEl.parentElement, depoisDe = viewerEl.nextSibling;
  const slug = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const st = { nivel: 1, sec: null, i: 0, iSis: 0, itens: [], vivoSeq: 0, timer: 0 };

  /* ---------- estilo ---------- */
  const css = document.createElement("style");
  css.textContent = `
body.vit-on{overflow:hidden}
#vit{position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;font-family:var(--display);user-select:none}
#vit .v-top{display:flex;align-items:center;gap:14px;padding:14px 22px 6px;min-height:64px}
#vit .v-tit{flex:1;min-width:0}
#vit .v-tit small{display:block;font:600 12px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
#vit .v-tit b{display:block;font:700 24px/1.15 var(--display);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vit .v-voltar{font:600 15px var(--display);border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:999px;padding:8px 16px;cursor:pointer}
#vit .v-mod{display:flex;gap:6px}
#vit .v-mod button{font:600 14px var(--display);border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:999px;padding:7px 14px;cursor:pointer}
#vit .v-mod button[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
#vit .v-pista{position:relative;flex:1;min-height:0;overflow:hidden;touch-action:pan-y}
#vit .v-card{position:absolute;left:50%;top:50%;width:var(--w);height:var(--h);margin:calc(var(--h) / -2) 0 0 calc(var(--w) / -2);
  background:var(--panel);border:1px solid var(--line);border-radius:18px;box-shadow:0 10px 34px rgba(0,0,0,.12);display:flex;flex-direction:column;overflow:hidden;
  transition:transform .45s cubic-bezier(.2,.8,.2,1),opacity .45s,box-shadow .3s;cursor:pointer;padding:0;text-align:left;color:inherit;font:inherit}
#vit .v-card.meio{cursor:default;box-shadow:0 18px 50px rgba(0,0,0,.2)}
#vit .v-card:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
#vit .v-fig{position:relative;flex:1;min-height:0;background:var(--scene)}
#vit .v-fig img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
#vit .v-fig .v-sem{position:absolute;inset:0;display:grid;place-items:center;font:700 22px var(--display);color:var(--muted);text-align:center;padding:12px}
#vit .v-txt{display:flex;align-items:center;gap:12px;padding:14px 18px;border-top:1px solid var(--line)}
#vit .v-txt div{flex:1;min-width:0}
#vit .v-txt b{display:block;font:700 22px/1.15 var(--display);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vit .v-txt span{display:block;font:500 15px var(--display);color:var(--muted);margin-top:2px}
#vit .v-card:not(.meio) .v-txt b{font-size:26px}
#vit .v-card:not(.meio) .v-txt span{font-size:18px}
#vit .v-acao{display:none;font:700 17px var(--display);border:0;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:11px 22px;cursor:pointer;white-space:nowrap}
#vit .v-card.meio .v-acao{display:block}
#vit .v-selo{position:absolute;left:14px;top:14px;z-index:3;font:600 12px var(--mono);letter-spacing:.06em;text-transform:uppercase;background:rgba(18,22,24,.78);color:#fff;border-radius:999px;padding:5px 11px;pointer-events:none}
#vit .v-seta{position:absolute;top:50%;z-index:40;transform:translateY(-50%);width:54px;height:54px;border-radius:50%;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:700 28px/1 var(--display);cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.14)}
#vit .v-seta:disabled{opacity:.3;cursor:default}
#vit .v-seta.esq{left:18px} #vit .v-seta.dir{right:18px}
#vit .v-pontos{display:flex;justify-content:center;gap:6px;padding:10px 0 16px;flex-wrap:wrap}
#vit .v-pontos i{width:8px;height:8px;border-radius:50%;background:var(--line);cursor:pointer}
#vit .v-pontos i.on{background:var(--accent);width:22px;border-radius:4px}
#vit .v-dica{text-align:center;font:500 13px var(--display);color:var(--muted);padding-bottom:4px}
/* o visualizador dentro do cartão do meio: só o 3D, sem barra, números ou dicas */
body.vit-on #viewer{position:absolute!important;inset:0;width:100%!important;height:100%!important;min-height:0!important;border:0!important;border-radius:0!important;z-index:2;transition:opacity .35s}
body.vit-on #viewer.v-esperando{opacity:0}
body.vit-on #viewer .toolbar,body.vit-on #viewer .hint,body.vit-on #fps,body.vit-on #bubs,body.vit-on #ov,body.vit-on #tip,body.vit-on #aula{display:none!important}
body.vit-on #loading{font-size:14px}
.v-volta-cartoes{font:700 14px var(--display);border:0;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:7px 14px;cursor:pointer;margin-right:6px}
@media (max-width:760px){#vit .v-top{padding:10px 12px 4px}#vit .v-tit b{font-size:19px}#vit .v-seta{width:42px;height:42px;font-size:22px}#vit .v-seta.esq{left:6px}#vit .v-seta.dir{right:6px}#vit .v-txt b{font-size:18px}#vit .v-acao{padding:9px 14px;font-size:15px}}
`;
  document.head.appendChild(css);

  /* ---------- montagem da tela ---------- */
  const vit = document.createElement("div");
  vit.id = "vit";
  vit.innerHTML = `<div class="v-top"><button class="v-voltar" hidden>‹ Sistemas</button>
      <div class="v-tit"><small></small><b></b></div><div class="v-mod" role="group" aria-label="Modelo"></div></div>
    <div class="v-pista" aria-roledescription="carrossel"></div>
    <div class="v-dica"></div><div class="v-pontos"></div>`;
  document.body.appendChild(vit);
  const pista = vit.querySelector(".v-pista"), pontos = vit.querySelector(".v-pontos"), voltar = vit.querySelector(".v-voltar");
  const setaE = document.createElement("button"), setaD = document.createElement("button");
  setaE.className = "v-seta esq"; setaE.textContent = "‹"; setaE.setAttribute("aria-label", "Anterior");
  setaD.className = "v-seta dir"; setaD.textContent = "›"; setaD.setAttribute("aria-label", "Próximo");
  pista.append(setaE, setaD);
  setaE.onclick = () => ir(st.i - 1); setaD.onclick = () => ir(st.i + 1);
  voltar.onclick = () => nivel1(st.iSis);

  /* botão para voltar aos cartões a partir do visualizador completo */
  const volta = document.createElement("button");
  volta.className = "v-volta-cartoes"; volta.textContent = "‹ Cartões";
  volta.onclick = () => { entrar(); st.sec ? nivel2(st.sec, st.i) : nivel1(st.iSis); };
  const hdr = document.querySelector("header"); if (hdr) hdr.prepend(volta);

  function modelos() {
    const box = vit.querySelector(".v-mod"); box.innerHTML = "";
    const ks = Object.keys(MODELS).sort().reverse();
    if (ks.length < 2) return;
    ks.forEach(m => { const b = document.createElement("button"); b.textContent = "6075 " + m; b.setAttribute("aria-pressed", m === MODEL);
      b.onclick = () => { if (m === MODEL) return; trocarModelo(m); nivel1(0); }; box.appendChild(b); });
  }
  function trocarModelo(m) {
    MODEL = m; MANIFEST = MODELS[m].manifest;
    const t = document.getElementById("ttl"); if (t) t.textContent = "Catálogo 3D — Mahindra 6075 " + m;
    document.querySelectorAll("#models button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
    try { buildNav(); } catch (e) {}
  }

  /* ---------- o que vai nos cartões ---------- */
  function sistemas() {
    return SEC_ORDER.filter(s => MANIFEST.some(m => m.secao === s && m.ok)).map(s => {
      const ms = MANIFEST.filter(m => m.secao === s && m.ok), anim = (MODELS[MODEL].anims || []).find(a => a.secao === s);
      return { tipo: "sis", key: "sec-" + slug(s), sec: s, nome: secName(s), anim,
        sub: `${ms.length} ${ms.length === 1 ? "parte" : "partes"} · ${ms.reduce((t, m) => t + (m.n || 0), 0)} peças`, selo: anim ? "▶ Funcionando" : "" };
    });
  }
  function partes(sec) {
    return MANIFEST.filter(m => m.secao === sec && m.ok).map(m => ({ tipo: "conj", key: m.id, id: m.id, nome: conjName(m.id, m.name), sub: `${m.n} peças · ${m.code || ""}` }));
  }

  /* ---------- 3D vivo do cartão do meio ---------- */
  function variantes() {
    const vShow = new Set(), vHide = new Set();
    try { vModel().grupos.forEach(g => { const ativo = vActive(g), ch = vChoice(g); g.opcoes.forEach(o => (o.figuras || []).forEach(f => (ativo && o === ch ? vShow : vHide).add(f))); }); } catch (e) {}
    return { vShow, vHide };
  }
  /* sistema montado: as partes do sistema, cada uma no seu lugar no trator */
  async function montarSistema(sec) {
    const my = ++loadSeq; view = "sistema";
    $("#loading").textContent = "Montando…"; $("#loading").hidden = false;
    const MD = MODELS[MODEL];
    try { await loadScript(MD.place); } catch (e) {}
    const ids = MANIFEST.filter(m => m.secao === sec && m.ok).map(m => m.id);
    await Promise.all(ids.map(id => getConj(id).catch(() => null)));
    await getVar();
    if (my !== loadSeq) return false;
    clearScene(); C = null;
    const PL = window[MD.placeVar] || {}, { vShow, vHide } = variantes();
    let usar = ids.filter(id => CONJ_DEFS[id] && !vHide.has(id) && !(PL[id] && PL[id].hide && !(vShow.has(id) && PL[id].p)));
    if (!usar.length) usar = ids.filter(id => CONJ_DEFS[id]);
    const semLugar = !usar.some(id => PL[id] && PL[id].p && !PL[id].hide);
    const bb = new THREE.Box3(); let x = 0;
    window.LOD_Q = .5;
    usar.forEach(id => {
      let root = new THREE.Group();
      const P = (ref, obj, base) => { const g = new THREE.Group(); g.add(obj); g.position.set(...base); g.userData.ref = String(ref); root.add(g); return g; };
      try { CONJ_DEFS[id].build(P); } catch (e) { return; }
      const pl = PL[id];
      if (!semLugar && pl && pl.p) { root.position.set(...pl.p); root.rotation.set(...(pl.r || [0, 0, 0]).map(a => a * Math.PI / 180)); root.scale.setScalar(pl.s || 1); }
      else if (semLugar) { root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(root); root.position.x = x - b.min.x; x += b.getSize(new THREE.Vector3()).x + 20; }
      try { root = mergeRoot(root); } catch (e) {}
      prepMaterials(root); scene.add(root); extras.push(root); root.updateMatrixWorld(true); bb.union(new THREE.Box3().setFromObject(root));
    });
    window.LOD_Q = 1;
    if (bb.isEmpty()) { $("#loading").textContent = "Este sistema ainda não tem 3D."; return false; }
    frame([-1.2, .6, 1], bb);
    $("#loading").hidden = true; wake();
    return true;
  }
  /* o load() enquadra a peça montada + explodida (fica pequena no cartão); aqui enquadra só a montada */
  function enquadrarMontado() {
    const b = new THREE.Box3(), tmp = new THREE.Box3();
    groups.forEach(g => { const u = g.userData; u.e = u.te = 0; g.position.copy(u.base); g.updateMatrixWorld(true); b.union(tmp.setFromObject(g)); });
    if (b.isEmpty()) return;
    frame(C.cam || [-1, .7, 1.3], b);
    camera.position.sub(controls.target).multiplyScalar(1.4).add(controls.target); /* folga para não cortar no cartão */
    controls.update();
  }
  async function mostrar(it, girar) {
    const seq = ++st.vivoSeq;
    viewerEl.classList.add("v-esperando");
    let ok = true;
    if (it.tipo === "sis" && it.anim) { await playAnim(it.anim); ok = view === "anim"; }
    else if (it.tipo === "sis") ok = await montarSistema(it.sec);
    else { ex.value = 0; await load(it.id); ok = view === "conj" && C && C.id === it.id; if (ok) { setAll(0); enquadrarMontado(); } }
    if (seq !== st.vivoSeq) return false;
    controls.autoRotate = !!girar && !reduce && !(it.tipo === "sis" && it.anim);
    controls.autoRotateSpeed = 1.1;
    if (ok) setTimeout(() => { if (seq === st.vivoSeq) viewerEl.classList.remove("v-esperando"); }, 120);
    wake();
    return ok;
  }

  /* ---------- carrossel ---------- */
  const POS = [0, .78, 1.36, 1.8, 2.15], ESC = [1, .56, .42, .34, .3], OPA = [1, .92, .6, .3, 0];
  function medidas() {
    const W = pista.clientWidth, H = pista.clientHeight;
    let w = Math.min(W * .52, 900), h = Math.min(H * .9, w * .78);
    if (W < 760) { w = W * .8; h = Math.min(H * .86, w * 1.5); }
    w = Math.max(w, 260); h = Math.max(h, 240);
    pista.style.setProperty("--w", w + "px"); pista.style.setProperty("--h", h + "px");
    return w;
  }
  function desenhar() {
    pista.querySelectorAll(".v-card").forEach(c => c.remove());
    st.itens.forEach((it, idx) => {
      const c = document.createElement("div");
      c.className = "v-card"; c.dataset.idx = idx; c.tabIndex = 0; c.setAttribute("role", "group"); c.setAttribute("aria-label", it.nome);
      c.innerHTML = `<div class="v-fig"><div class="v-sem">${esc(it.nome)}</div><img alt="" loading="lazy" src="thumbs/${MODEL}/${esc(it.key)}.webp" onerror="this.remove()">${it.selo ? `<span class="v-selo">${esc(it.selo)}</span>` : ""}</div>
        <div class="v-txt"><div><b>${esc(it.nome)}</b><span>${esc(it.sub)}</span></div><button class="v-acao">${it.tipo === "sis" ? "Ver as partes ›" : "Ver explodido ›"}</button></div>`;
      c.addEventListener("click", e => { if (+c.dataset.idx !== st.i) { ir(+c.dataset.idx); return; } if (e.target.closest(".v-acao")) acao(); });
      c.addEventListener("keydown", e => { if (e.key === "Enter" && +c.dataset.idx === st.i) { e.preventDefault(); acao(); } });
      pista.insertBefore(c, setaE);
    });
    pontos.innerHTML = st.itens.length > 1 ? st.itens.map((_, k) => `<i data-k="${k}" title="${esc(st.itens[k].nome)}"></i>`).join("") : "";
    pontos.querySelectorAll("i").forEach(p => p.onclick = () => ir(+p.dataset.k));
    posicionar(true);
  }
  function posicionar(semAnimar) {
    const w = medidas();
    pista.querySelectorAll(".v-card").forEach(c => {
      const d = +c.dataset.idx - st.i, a = Math.min(Math.abs(d), POS.length - 1), lado = Math.sign(d);
      c.style.transition = semAnimar ? "none" : "";
      c.style.transform = `translateX(${lado * POS[a] * w}px) scale(${ESC[a]})`;
      c.style.opacity = OPA[a]; c.style.zIndex = 30 - a; c.style.visibility = OPA[a] ? "" : "hidden";
      c.classList.toggle("meio", d === 0); c.setAttribute("aria-current", d === 0 ? "true" : "false");
    });
    pontos.querySelectorAll("i").forEach((p, k) => p.classList.toggle("on", k === st.i));
    setaE.disabled = st.i <= 0; setaD.disabled = st.i >= st.itens.length - 1;
    const meio = pista.querySelector(`.v-card[data-idx="${st.i}"] .v-fig`);
    if (meio && viewerEl.parentElement !== meio) meio.appendChild(viewerEl);
    if (semAnimar) requestAnimationFrame(() => pista.querySelectorAll(".v-card").forEach(c => c.style.transition = ""));
  }
  function ir(k) {
    k = Math.max(0, Math.min(st.itens.length - 1, k));
    if (k === st.i && pista.querySelector(".v-card.meio")) return;
    st.i = k; if (st.nivel === 1) st.iSis = k;
    viewerEl.classList.add("v-esperando");
    posicionar();
    clearTimeout(st.timer);
    st.timer = setTimeout(() => mostrar(st.itens[st.i], true), 260); /* espera parar de passar antes de montar o 3D */
  }
  function acao() {
    const it = st.itens[st.i]; if (!it) return;
    if (it.tipo === "sis") nivel2(it.sec, 0); else explodido(it.id);
  }
  function titulo(peq, grande) { vit.querySelector(".v-tit small").textContent = peq; vit.querySelector(".v-tit b").textContent = grande; }
  function nivel1(i) {
    st.nivel = 1; st.sec = null; st.itens = sistemas(); st.i = Math.min(i || 0, st.itens.length - 1); st.iSis = st.i;
    voltar.hidden = true; modelos();
    titulo(`Mahindra 6075 ${MODEL} · Catálogo 3D`, "Escolha o sistema");
    vit.querySelector(".v-dica").textContent = "Passe para os lados · arraste o 3D para girar · clique para ver as partes";
    desenhar(); mostrar(st.itens[st.i], true);
  }
  function nivel2(sec, i) {
    st.nivel = 2; st.sec = sec; st.itens = partes(sec); st.i = Math.min(i || 0, st.itens.length - 1);
    voltar.hidden = false; vit.querySelector(".v-mod").innerHTML = "";
    titulo(`Mahindra 6075 ${MODEL} · ${secName(sec)}`, `Partes do sistema ${secName(sec).toLowerCase()}`);
    vit.querySelector(".v-dica").textContent = "Passe para os lados · arraste o 3D para girar · clique para abrir explodido com os códigos";
    desenhar(); mostrar(st.itens[st.i], true);
  }

  /* ---------- entrar e sair da vitrine ---------- */
  function entrar() { document.body.classList.add("vit-on"); vit.hidden = false; }
  function sair() {
    clearTimeout(st.timer); st.vivoSeq++;
    controls.autoRotate = false;
    casa.insertBefore(viewerEl, depoisDe);
    viewerEl.classList.remove("v-esperando");
    document.body.classList.remove("vit-on"); vit.hidden = true;
  }
  async function explodido(id) {
    sair();
    ex.value = 0; await load(id); /* de novo: o load enquadra montada + explodida, cabe tudo ao explodir */
    try { showTab("pecas"); } catch (e) {}
    setTimeout(() => { ex.value = 100; setAll(1); wake(); }, 300); /* abre na frente da pessoa */
  }

  /* ---------- gestos: setas do teclado, roda do mouse, arrastar na pista, clique no 3D ---------- */
  document.addEventListener("keydown", e => {
    if (vit.hidden || e.target.closest("input,select,textarea")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); ir(st.i + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); ir(st.i - 1); }
    else if ((e.key === "Escape" || e.key === "Backspace") && st.nivel === 2) { e.preventDefault(); nivel1(st.iSis); }
  });
  let rodaT = 0;
  pista.addEventListener("wheel", e => {
    if (e.target.closest("#viewer")) return; /* no 3D a roda é zoom */
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 8) return;
    e.preventDefault(); const t = performance.now(); if (t - rodaT < 320) return; rodaT = t; ir(st.i + Math.sign(d));
  }, { passive: false });
  let arr = null;
  pista.addEventListener("pointerdown", e => { if (e.target.closest("#viewer,.v-seta,.v-acao")) return; arr = { x: e.clientX, y: e.clientY }; });
  pista.addEventListener("pointerup", e => { if (!arr) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) ir(st.i - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / 260))); });
  /* clique (sem arrastar) no 3D do meio = mesma coisa que o botão do cartão */
  let toque = null;
  viewerEl.addEventListener("pointerdown", e => { if (!vit.hidden) toque = [e.clientX, e.clientY, performance.now()]; }, true);
  viewerEl.addEventListener("pointerup", e => { if (vit.hidden || !toque) return; const [x, y, t] = toque; toque = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) < 6 && performance.now() - t < 500) setTimeout(acao, 0); /* sem parar o evento: os controles de girar precisam ver o soltar do mouse */ }, true);
  new ResizeObserver(() => { if (!vit.hidden) posicionar(true); }).observe(pista);

  /* ---------- modo foto (só para o robô que gera as miniaturas em thumbs/) ---------- */
  if (FOTO) {
    window.VIT_FOTO = async (modelo, tipo, chave) => {
      if (modelo !== MODEL) trocarModelo(modelo);
      const it = tipo === "sis" ? sistemas().find(s => s.key === chave) : partes((MANIFEST.find(m => m.id === chave) || {}).secao).find(p => p.id === chave);
      if (!it) return null;
      const ok = await mostrar(it, false);
      if (!ok) return null;
      if (it.anim) { await new Promise(r => setTimeout(r, 1500)); } /* animação: pega um quadro já em movimento */
      await new Promise(r => setTimeout(r, 400));
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL("image/webp", .8);
    };
    window.VIT_LISTA = () => Object.keys(MODELS).flatMap(m => { trocarModelo(m); return [...sistemas().map(s => [m, "sis", s.key]), ...MANIFEST.filter(x => x.ok).map(x => [m, "conj", x.id])]; });
  }

  entrar();
  nivel1(0);
})();
