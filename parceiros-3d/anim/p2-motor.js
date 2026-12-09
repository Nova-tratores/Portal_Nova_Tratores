/* Animação de sistema: motor MSI 475 (P2) funcionando.
   Cinemática biela-manivela com as medidas do conjunto do virabrequim (raio do moente 6,6 cm = curso 132 mm, biela 19,5 cm),
   ordem de ignição 1-3-4-2, comando e bomba injetora a meia rotação, engrenagens nas relações dos dentes desenhados.
   Tudo é recalculado a partir de userData.base / userData.q0 a cada quadro (sem acumular erro). */
(function(){
  const VIRA = "c6e39cd4-9268-43d5-be2c-dfa7d00bebc1", TREM = "098cddc4-22f3-4869-a41d-8757579fc3f4", CAB = "5fb62563-f9fb-48ef-af48-de1796308201",
        BLOCO = "7d72ecf7-12c6-4175-baeb-ce7459ae0992", TAMPA = "f4eba861-ee9b-4cde-b637-3e440d6b6457", INJ = "27855d66-d5ce-4817-8c1f-54b3e126f093",
        ADM = "ab455d59-4cc9-4513-9d66-363d43985c19", ESC = "21a87794-a757-4a1f-bcdf-4940ffbbd865", AGUA = "702defe3-3044-4903-921e-0fca28a6d90b",
        RAD = "35df5b13-be6a-4085-85c0-167ad5b66e48", POLIA = "9b57d3d1-144c-486b-a940-873682ceb5b6", HID = "bebe8d42-6c6f-4853-a6b7-a0a8e2f02117";
  /* medidas do conjunto do virabrequim (c6e39cd4) */
  const J = [0,11,22,33,44], UP = [1,-1,-1,1], PIN = 6.6, ROD = 19.5, CX = J.slice(0,4).map(x=>x+5.5), DECK = 34;
  /* trem de válvulas (098cddc4) */
  const VCYL = [-1.5,-.5,.5,1.5].map(k=>k*11.6), SY = 15.8, PZ = -2.6, VZ = 3.6, CAMY = -24.2, CAMZ = -6.5, RATIO = VZ/(-PZ);
  /* ordem de ignição 1-3-4-2: ângulo do virabrequim em que cada cilindro (1..4) está no PMS de compressão */
  const OFF = [0, 3*Math.PI, Math.PI, 2*Math.PI], TAU = Math.PI*2, CYC = 4*Math.PI, D = Math.PI/180;
  /* centro de cada evento de válvula no ciclo de 720° (escape abre ~50° antes do PMI, fecha ~15° depois do PMS; admissão abre ~15° antes do PMS, fecha ~45° depois do PMI) */
  const MID_EX = 252.5*D, MID_IN = 465*D;
  const RPM = 45, W = RPM/60*TAU;
  const ZT = { crank: 38, idler: 44, hyd: 26 };            /* dentes das engrenagens desenhadas */
  const FASE = [
    {n:"Admissão",  c:"#2f7fe0"}, {n:"Compressão", c:"#8a63d2"}, {n:"Explosão", c:"#e07a00"}, {n:"Escape", c:"#d23a2c"} ];

  /* só para conferência (captura headless): ?animT0=segundos mostra esse instante e congela a animação */
  let T0 = null; try{ const v = new URLSearchParams(location.search).get("animT0"); if(v !== null) T0 = +v || 0; }catch(e){}
  const mod = (a, m) => ((a % m) + m) % m;
  let S = null;   /* estado preparado no setup */

  function makeLabel(THREE){
    const cv = document.createElement("canvas"); cv.width = 300; cv.height = 96;
    const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding;
    const mt = new THREE.SpriteMaterial({ map: tx, depthTest: false, depthWrite: false, transparent: true });
    const sp = new THREE.Sprite(mt); sp.renderOrder = 999; sp.scale.set(14.5, 4.65, 1);
    return { sp, cv, tx, last: "" };
  }
  function drawLabel(L, cyl, f, hot){
    const key = cyl + "|" + f + "|" + (hot ? 1 : 0); if(L.last === key) return; L.last = key;
    const c = L.cv.getContext("2d"), F = FASE[f];
    c.clearRect(0, 0, 300, 96);
    c.fillStyle = "rgba(20,24,28,.82)"; c.beginPath(); c.roundRect ? c.roundRect(4, 8, 292, 80, 18) : c.rect(4, 8, 292, 80); c.fill();
    c.fillStyle = F.c; c.beginPath(); c.arc(48, 48, 30, 0, TAU); c.fill();
    c.fillStyle = "#fff"; c.font = "bold 38px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(cyl), 48, 50);
    c.textAlign = "left"; c.font = "bold 29px system-ui, sans-serif"; c.fillStyle = hot ? "#ffd27a" : "#f2f4f5"; c.fillText(F.n, 90, 50);
    L.tx.needsUpdate = true;
  }

  /* giro em torno de um eixo paralelo a X passando por (cy, cz), no espaço do conjunto */
  function spinX(g, cy, cz, a, qa){
    const b = g.userData.base, dy = b.y - cy, dz = b.z - cz, c = Math.cos(a), s = Math.sin(a);
    g.position.set(b.x, cy + dy*c - dz*s, cz + dy*s + dz*c);
    g.quaternion.copy(qa).multiply(g.userData.q0);
  }
  function setGlow(list, hex, k){ list.forEach(m=>{ m.material.emissive.setHex(k > .01 ? hex : m.userData.baseEm); m.material.emissiveIntensity = k > .01 ? k : .5; }); }
  function meshesOf(gs){ const out = []; gs.forEach(g=>g.traverse(m=>{ if(m.isMesh) out.push(m); })); return out; }
  /* deixa o grupo semitransparente e fora do clique (o clique passa para as peças de dentro) */
  function ghost(g, op){
    g.userData.op = g.userData.top = .45;
    g.traverse(m=>{ if(m.isMesh){ const mt = m.material; mt.transparent = true; mt.opacity = op; mt.userData.op0 = op; mt.depthWrite = false; mt.needsUpdate = true; } });
  }
  function tint(g, hex, k){ const c = new (S.THREE.Color)(hex).convertSRGBToLinear(); g.traverse(m=>{ if(m.isMesh) m.material.color.lerp(c, k); }); }

  ANIM({ id:"p2-motor", modelo:"P2", secao:"Motor", nome:"Motor MSI 475 funcionando",
    conjuntos:[ VIRA, TREM, CAB, BLOCO, TAMPA, INJ, ADM, ESC, AGUA, RAD, POLIA, HID ],
    cam:[-.22, .3, 1],
    texto:[
      "O virabrequim gira e, pelas bielas, faz os pistões subirem e descerem (curso de 132 mm). Duas voltas do virabrequim fazem um ciclo completo de 4 tempos em cada cilindro.",
      "Admissão (azul): o pistão desce com a válvula de admissão aberta e o cilindro se enche só de ar. No diesel não entra combustível nessa hora.",
      "Compressão (roxo): as duas válvulas fecham e o pistão sobe, espremendo o ar até ele ficar muito quente.",
      "Explosão (laranja): perto do ponto morto superior o bico injeta diesel no ar quente; ele pega fogo sozinho e a pressão empurra o pistão para baixo. É o único tempo que dá força.",
      "Escape (vermelho): a válvula de escape abre e o pistão sobe empurrando os gases queimados para o coletor de escape.",
      "Ordem de ignição 1-3-4-2 (o cilindro 1 é o da frente, do lado da ventoinha). A cada meia volta um cilindro explode, e o volante na traseira guarda o embalo entre uma explosão e outra.",
      "Na frente, a engrenagem do virabrequim toca a intermediária, que gira a árvore de cames e a bomba injetora a meia rotação (uma volta delas a cada duas do motor).",
      "Cames empurram tuchos e varetas; os balancins viram e abrem as válvulas. A bomba injetora manda o diesel pelo tubo de alta pressão do cilindro que vai explodir (brilha amarelo).",
      "O virabrequim também gira o eixo da bomba hidráulica e a polia principal, que pela correia toca a bomba d'água e a ventoinha.",
      "Use a barra de velocidade para acelerar e clique numa peça para ver o nome e o código." ],
    legenda:[
      {cor:"#2f7fe0", texto:"Admissão: ar entrando (coletor e válvula de admissão)"},
      {cor:"#8a63d2", texto:"Compressão: ar sendo espremido"},
      {cor:"#e07a00", texto:"Explosão: diesel queimando empurra o pistão"},
      {cor:"#d23a2c", texto:"Escape: gases saindo (coletor e válvula de escape)"},
      {cor:"#f2c230", texto:"Injeção: tubo e bico do cilindro que vai explodir"} ],

    setup(api){
      const THREE = api.THREE, R = (c, r) => api.ref(c, r);
      try{ const cq = new URLSearchParams(location.search).get("animCam"); if(cq) this.cam = cq.split(",").map(Number); }catch(e){}
      S = { THREE, q: new THREE.Quaternion(), X: new THREE.Vector3(1,0,0) };
      /* a página não tira os grupos raiz da cena ao sair da animação; registra como extras para a limpeza padrão */
      try{ if(typeof extras !== "undefined" && Array.isArray(extras)) Object.values(api.roots).forEach(r=>{ if(!extras.includes(r)) extras.push(r); }); }catch(e){}

      /* raio-X: bloco, cabeçote, camisas e tampas */
      api.each(BLOCO, g=>ghost(g, .13));
      api.each(CAB, g=>ghost(g, .16));
      R(VIRA, "8").forEach(g=>ghost(g, .22)); R(VIRA, "15").forEach(g=>ghost(g, .3));
      ["1","3","4","18","17","27","25","2","26","5","6","7","8","22","23","14","10","24","15","16"].forEach(r=>R(TAMPA, r).forEach(g=>ghost(g, .2)));
      R(VIRA, "27").forEach(g=>ghost(g, .35)); R(VIRA, "9").forEach(g=>ghost(g, .35));
      /* radiador e coifa quase invisíveis (só a ventoinha aparece) */
      const FY = -4;
      api.each(RAD, (g, r)=>{ const b = g.userData.base, fan = r === "23" || r === "24" || ((r === "16" || r === "15") && b.x > 9 && Math.abs(b.y - FY) < 6);
        if(!fan) ghost(g, .05); });
      /* coletores: admissão azul, escape vermelho */
      api.each(ADM, g=>tint(g, 0x3b82f6, .55)); api.each(ESC, g=>tint(g, 0xe0452e, .6));
      api.each(ESC, g=>ghost(g, .25)); api.each(ADM, g=>ghost(g, .3));

      /* virabrequim: cilindro de cada peça pelo x */
      const cylOf = x => { let k = 0, d = 1e9; CX.forEach((c,i)=>{ const e = Math.abs(c - x); if(e < d){ d = e; k = i; } }); return k; };
      S.crankSpin = [];
      ["1","12","14","13","29","28","19","11","20","22","30"].forEach(r=>R(VIRA, r).forEach(g=>S.crankSpin.push(g)));
      S.rod = [[],[],[],[]]; S.pist = [[],[],[],[]]; S.pistMesh = [[],[],[],[]];
      ["4","6","7","5","3"].forEach(r=>R(VIRA, r).forEach(g=>S.rod[cylOf(g.userData.base.x)].push(g)));
      ["16","26","25","17","33","18"].forEach(r=>R(VIRA, r).forEach(g=>S.pist[cylOf(g.userData.base.x)].push(g)));
      R(VIRA, "16").forEach(g=>S.pistMesh[cylOf(g.userData.base.x)].push(...meshesOf([g])));

      /* gás dentro de cada cilindro (coluna entre o topo do pistão e a face do cabeçote) */
      const root = api.roots[VIRA];
      S.gas = CX.map(cx=>{ const geo = new THREE.CylinderGeometry(4.68, 4.68, 1, 40, 1, false); geo.translate(0, .5, 0);
        const mt = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: .35, depthWrite: false });
        const m = new THREE.Mesh(geo, mt); m.position.set(cx, 20, 0); m.renderOrder = 2; if(root) root.add(m); return m; });
      /* plaquinhas com o tempo de cada cilindro */
      S.lab = CX.map((cx, i)=>{ const L = makeLabel(THREE); L.sp.position.set(cx, DECK + 24 + (i % 2) * 5.5, 0); if(root) root.add(L.sp); return L; });

      /* trem de válvulas: casa cada peça com a válvula pelo x */
      const VAL = []; VCYL.forEach((cx, i)=>{ VAL.push({x: cx - 2.7, ex: true, cyl: i}); VAL.push({x: cx + 2.7, ex: false, cyl: i}); });
      const near = (x, tol) => VAL.find(v=>Math.abs(v.x - x) < tol);
      VAL.forEach(v=>{ v.rock = []; v.down = []; v.up = []; v.spring = []; v.glow = []; v.ev = OFF[v.cyl] + (v.ex ? MID_EX : MID_IN); v.L = v.ex ? .69 : .63; });
      ["3","4","8","11"].forEach(r=>R(TREM, r).forEach(g=>{ const v = near(g.userData.base.x, .6); v && v.rock.push(g); }));
      ["21","23","20","22"].forEach(r=>R(TREM, r).forEach(g=>{ const v = near(g.userData.base.x, .6); v && v.down.push(g); }));
      ["21","23"].forEach(r=>R(TREM, r).forEach(g=>{ const v = near(g.userData.base.x, .6); v && v.glow.push(...meshesOf([g])); }));
      ["25","16"].forEach(r=>R(TREM, r).forEach(g=>{ const v = near(g.userData.base.x, .6); v && v.up.push(g); }));
      R(TREM, "24").forEach(g=>{ const v = near(g.userData.base.x, .6); v && v.spring.push(g); });
      S.VAL = VAL;
      /* árvore de cames: gira cada ressalto para que ele empurre o tucho no momento certo (ordem 1-3-4-2) */
      S.cam = []; ["19","17","13"].forEach(r=>R(TREM, r).forEach(g=>S.cam.push(g)));
      R(TREM, "19").forEach(g=>{ const o = g.children[0]; if(!o) return;
        o.children.forEach(l=>{ if(!l.isMesh || !l.geometry || l.geometry.type !== "ExtrudeGeometry") return;
          const v = near(l.position.x + .8, .3); if(!v) return;
          const i = VAL.indexOf(v), ph = i*1.9;                        /* fase com que o ressalto foi desenhado */
          l.rotation.x = Math.PI/2 - ph - v.ev/2; }); });

      /* engrenagens da tampa frontal */
      S.idler = R(TAMPA, "20"); S.hydShaft = R(TAMPA, "9");
      /* bomba injetora: engrenagem, tubos de alta e bicos */
      S.ipGear = R(INJ, "12");
      S.hp = ["18","21","29","27"].map(r=>meshesOf(R(INJ, r)));       /* tubos de alta dos cilindros 1..4 (desenho: O[i] -> CX[i]) */
      S.inj = [[],[],[],[]]; R(INJ, "26").forEach(g=>{ const x = g.userData.base.x; let k = 0, d = 1e9; VCYL.forEach((c,i)=>{ const e = Math.abs(c - x); if(e < d){ d = e; k = i; } }); S.inj[k].push(...meshesOf([g])); });
      /* polias, bomba d'água, ventoinha, bomba hidráulica */
      S.mainPulley = []; ["12","9","10"].forEach(r=>R(POLIA, r).forEach(g=>S.mainPulley.push(g)));
      S.wpPulley = R(AGUA, "16").concat(R(AGUA, "7").filter(g=>g.userData.base.x < -10));
      S.fan = []; api.each(RAD, (g, r)=>{ const b = g.userData.base; if(r === "23" || r === "24" || ((r === "16" || r === "15") && b.x > 9 && Math.abs(b.y - FY) < 6)) S.fan.push(g); });
      S.FY = FY;
      S.coupling = R(HID, "9");
    },

    update(t, api){
      if(!S) return;
      const th = W*(T0 === null ? t : T0), q = S.q, X = S.X;
      /* virabrequim, engrenagem, volante */
      q.setFromAxisAngle(X, th); S.crankSpin.forEach(g=>spinX(g, 0, 0, th, q));
      /* pistões e bielas */
      for(let i=0;i<4;i++){
        const a = (UP[i] > 0 ? Math.PI/2 : -Math.PI/2) + th, yp = PIN*Math.sin(a), zp = -PIN*Math.cos(a);
        const ys = yp + Math.sqrt(ROD*ROD - zp*zp), phi = Math.atan2(-zp, ys - yp);
        const py0 = UP[i]*PIN, pp0 = py0 + ROD, cx = CX[i];
        q.setFromAxisAngle(X, phi); const c = Math.cos(phi), s = Math.sin(phi);
        S.rod[i].forEach(g=>{ const b = g.userData.base, dy = b.y - py0, dz = b.z;
          g.position.set(b.x, yp + dy*c - dz*s, zp + dy*s + dz*c); g.quaternion.copy(q).multiply(g.userData.q0); });
        S.pist[i].forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y + (ys - pp0), b.z); });
        /* tempo do cilindro i (ciclo de 720°, 0 = PMS de compressão) */
        const cyc = mod(th - OFF[i], CYC), f = cyc < Math.PI ? 2 : cyc < TAU ? 3 : cyc < 3*Math.PI ? 0 : 1;
        const top = ys + 5.5, gas = S.gas[i]; gas.position.set(cx, top, 0); gas.scale.y = Math.max(.05, DECK - top);
        let col, op, burn = 0;
        if(f === 2){ burn = Math.exp(-cyc/1.0); col = new S.THREE.Color(0xff5a00).lerp(new S.THREE.Color(0xffe08a), burn); op = .25 + .55*burn; }
        else if(f === 3){ const k = (cyc - Math.PI)/Math.PI; col = new S.THREE.Color(0xc0503a).lerp(new S.THREE.Color(0x6b6b6b), k); op = .32 - .12*k; }
        else if(f === 0){ col = new S.THREE.Color(0x3b8cff); op = .3; }
        else { const k = (cyc - 3*Math.PI)/Math.PI; col = new S.THREE.Color(0x3b8cff).lerp(new S.THREE.Color(0x9a6cf0), k); op = .3 + .2*k; }
        gas.material.color.copy(col).convertSRGBToLinear(); gas.material.opacity = op;
        setGlow(S.pistMesh[i], 0xff6a00, 1.1*burn);
        /* injeção: de ~12° antes até ~20° depois do PMS de compressão */
        const dInj = mod(cyc + 12*D, CYC), inj = dInj < 32*D ? Math.sin(dInj/(32*D)*Math.PI) : 0;
        setGlow(S.hp[i], 0xffc21a, 1.2*inj); setGlow(S.inj[i], 0xffc21a, 1.2*inj);
        drawLabel(S.lab[i], i + 1, f, burn > .2);
      }
      /* árvore de cames a meia rotação (mesmo sentido do virabrequim: passa pela intermediária) */
      const cam = th/2; q.setFromAxisAngle(X, cam); S.cam.forEach(g=>spinX(g, CAMY, CAMZ, cam, q));
      /* válvulas */
      S.VAL.forEach(v=>{
        const lift = v.L*Math.pow(Math.max(0, Math.cos(mod(th - v.ev + CYC/2, CYC)/2 - Math.PI/2)), 3), vl = lift*RATIO;
        v.up.forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y + lift, b.z); });
        const al = lift/(-PZ); q.setFromAxisAngle(X, al); v.rock.forEach(g=>spinX(g, SY, 0, al, q));
        v.down.forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y - vl, b.z); });
        v.spring.forEach(g=>{ g.scale.y = (4.5 - vl)/4.5; });
        setGlow(v.glow, v.ex ? 0xff2a10 : 0x1f6fff, Math.min(1, lift/v.L*1.4));
      });
      /* engrenagens da frente: intermediária 38/44 ao contrário; eixo da bomba hidráulica 38/26 ao contrário */
      const aI = -th*ZT.crank/ZT.idler; q.setFromAxisAngle(X, aI); S.idler.forEach(g=>spinX(g, 7.8, 7.5, aI, q));
      const aH = -th*ZT.crank/ZT.hyd; q.setFromAxisAngle(X, aH); S.hydShaft.forEach(g=>spinX(g, 6, -6, aH, q));
      S.mainPulley.forEach(g=>spinX(g, -14, -2, aH, q));
      S.coupling.forEach(g=>spinX(g, 0, 0, aH, q));
      /* bomba injetora a meia rotação */
      q.setFromAxisAngle(X, cam); S.ipGear.forEach(g=>spinX(g, -13, -14, cam, q));
      /* correia: polia principal (r 8,7) -> polia da bomba d'água (r 7,1); ventoinha no mesmo eixo */
      const aW = aH*8.7/7.1; q.setFromAxisAngle(X, aW); S.wpPulley.forEach(g=>spinX(g, 0, 0, aW, q));
      S.fan.forEach(g=>spinX(g, S.FY, 0, aW, q));
      if(T0 !== null){ try{ ANIMRUN.playing = false; }catch(e){} }
    }
  });
})();
