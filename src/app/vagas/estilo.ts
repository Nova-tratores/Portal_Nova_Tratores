// Visual da página /vagas = visual do site novo (pasta website/, MIV Mahindra Rise):
// vermelho #E31837, Quantum Rise nos títulos, Georama no texto, cinza-aço no corpo, cantos de 14px,
// opção marcada em rosa claro com contorno vermelho.
// José, 01/12/2026: tela dividida — foto do trator (metade esquerda, fixa) e o formulário (metade direita);
// no celular a foto vira o topo. Sem Raio Crescente aqui: "o risco não pode cortar nada".

export const CSS = `
@font-face { font-family: "Quantum Rise"; src: url("/fonts/site/quantum-rise-bold.woff2") format("woff2"); font-weight: 700; font-display: swap }
@font-face { font-family: "Georama SemiExpanded"; src: url("/fonts/site/georama-semiexpanded-regular.woff2") format("woff2"); font-weight: 400; font-display: swap }
@font-face { font-family: "Georama SemiExpanded"; src: url("/fonts/site/georama-semiexpanded-semibold.woff2") format("woff2"); font-weight: 600; font-display: swap }
.vg { --vermelho: #E31837; --vermelho-esc: #B5122B; --aco: #4D4D4F; --preto: #231F20; --cinza: #E6E7E8; --borda: #CFD0D2; --marcada: #FDECEF; --raio: 14px;
  --titulo: "Quantum Rise", "Georama SemiExpanded", system-ui, sans-serif; --texto: "Georama SemiExpanded", system-ui, -apple-system, "Segoe UI", sans-serif;
  --pad: clamp(1.25rem, .75rem + 2.5vw, 3.5rem);
  min-height: 100vh; background: #fff; font-family: var(--texto); color: var(--aco); font-size: clamp(1rem, .96rem + .2vw, 1.125rem); line-height: 1.6;
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) }
.vg * { box-sizing: border-box }
.vg :focus-visible { outline: 3px solid var(--vermelho); outline-offset: 2px }

/* ── metade da foto ── */
/* container-type: o título mede a METADE da tela (cqi), não a tela inteira — assim fica em 2 linhas */
.vg-foto { position: sticky; top: 0; height: 100vh; overflow: hidden; background: #2a1a12; color: #fff; display: flex; flex-direction: column; justify-content: space-between; padding: var(--pad); container-type: inline-size }
.vg-foto-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 58% 50%; animation: vgZoom 2.4s cubic-bezier(.2,.8,.2,1) both }
@keyframes vgZoom { from { transform: scale(1.12) } to { transform: scale(1) } }
/* sombra: forte embaixo (o texto não briga com a roda) e uma faixa em cima para o logo branco não sumir no céu claro */
.vg-foto-sombra { position: absolute; inset: 0; background:
  linear-gradient(to top, rgb(18 10 6 / .92) 0%, rgb(18 10 6 / .78) 26%, rgb(18 10 6 / .35) 46%, rgb(18 10 6 / 0) 62%),
  linear-gradient(to bottom, rgb(18 10 6 / .62) 0%, rgb(18 10 6 / .25) 14%, rgb(18 10 6 / 0) 26%) }
.vg-logo-link { position: relative; align-self: flex-start; line-height: 0; opacity: 0; animation: vgSobe .7s .2s cubic-bezier(.2,.8,.2,1) forwards }
/* logo-branco.png = Logo_Nova_Branca sem a margem transparente da esquerda: alinha no mesmo x do texto */
.vg-logo { height: clamp(34px, 26px + 1.2vw, 44px); width: auto; display: block }
.vg-foto-txt { position: relative; display: grid; gap: 0; max-width: 32rem }
.vg-foto-txt > * { opacity: 0; animation: vgSobe .7s cubic-bezier(.2,.8,.2,1) forwards }
.vg-foto-txt > :nth-child(1) { animation-delay: .35s } .vg-foto-txt > :nth-child(2) { animation-delay: .45s } .vg-foto-txt > :nth-child(3) { animation-delay: .6s }
@keyframes vgSobe { from { opacity: 0; transform: translateY(18px) } to { opacity: 1; transform: none } }
/* ritmo: rótulo → (12px) título → (24px) etiqueta. Tudo no mesmo x. */
/* a linha vermelha fica EM CIMA do rótulo: o texto começa no mesmo x do título e do logo */
.vg-sobre { margin: 0 0 .75rem; font-weight: 600; font-size: .875rem; letter-spacing: .14em; text-transform: uppercase; color: rgb(255 255 255 / .92) }
.vg-sobre::before { content: ''; display: block; width: 2.5rem; height: 3px; border-radius: 2px; background: var(--vermelho); margin-bottom: .75rem }
.vg-foto h1 { margin: 0 0 1.5rem; font-family: var(--titulo); font-weight: 700; color: #fff; font-size: clamp(2.25rem, 10cqi, 4.5rem); line-height: 1; letter-spacing: -.015em; text-wrap: balance; text-shadow: 0 2px 24px rgb(0 0 0 / .25) }
.vg-roda-linha { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; font-size: clamp(1rem, .95rem + .3vw, 1.25rem); font-weight: 600; color: rgb(255 255 255 / .92) }
/* etiqueta: largura animada até o tamanho da palavra (a página mede e põe o width); palavra nova sobe */
.vg-roda { position: relative; box-sizing: content-box; height: 2.4rem; overflow: hidden; background: var(--vermelho); border-radius: 10px; padding: 0 .9rem; color: #fff; box-shadow: 0 8px 20px -8px rgb(227 24 55 / .6); transition: width .45s cubic-bezier(.65,0,.35,1) }
.vg-roda-palavra { display: block; height: 2.4rem; line-height: 2.4rem; white-space: nowrap; font-weight: 600; animation: vgPalavra .45s cubic-bezier(.2,.8,.2,1) both }
@keyframes vgPalavra { from { opacity: 0; transform: translateY(70%) } to { opacity: 1; transform: none } }
.vg-roda-medidor { position: absolute; visibility: hidden; white-space: nowrap; font-weight: 600; left: 0; top: 0; pointer-events: none }

/* ── metade do formulário ── */
.vg-lado { padding: var(--pad); display: flex; flex-direction: column; align-items: center; min-width: 0 }
.vg-lado > * { width: 100%; max-width: 36rem }
.vg-previa { margin: 0 0 .75rem; padding: .5rem .9rem; border-radius: 10px; background: #FFF7E0; color: #7A5B00; font-size: .875rem; font-weight: 600 }
.vg-passos button:not(:disabled) { cursor: pointer }
.vg-lead { margin: 0 0 1.25rem; font-size: 1rem; color: var(--aco) }
.vg-caixa { opacity: 0; animation: vgSobe .7s .3s cubic-bezier(.2,.8,.2,1) forwards }
.vg-passos { list-style: none; margin: 0 0 12px; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px }
.vg-passos button { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 5px; border: none; background: none; font: inherit; cursor: default; padding: 0; color: #8a8b8d }
.vg-passos li.feito button { cursor: pointer; color: var(--aco) }
.vg-passos span { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-size: 14px; font-weight: 600; background: #fff; border: 2px solid var(--borda); transition: all .25s }
.vg-passos li.atual span { background: var(--vermelho); border-color: var(--vermelho); color: #fff; box-shadow: 0 0 0 5px rgb(227 24 55 / .14) }
.vg-passos li.atual em { color: var(--preto); font-weight: 600 }
.vg-passos li.feito span { background: var(--marcada); border-color: var(--vermelho); color: var(--vermelho) }
.vg-passos em { font-style: normal; font-size: .875rem }
.vg-barra { height: 4px; background: var(--cinza); border-radius: 99px; overflow: hidden; margin-bottom: 28px }
.vg-barra i { display: block; height: 100%; background: var(--vermelho); border-radius: 99px; transition: width .4s cubic-bezier(.2,.8,.2,1) }
.vg-tela { animation: vgEntra .35s cubic-bezier(.2,.8,.2,1) }
@keyframes vgEntra { from { opacity: 0; transform: translateX(18px) } to { opacity: 1; transform: none } }
.vg-tela h2 { margin: 0 0 20px; font-family: var(--texto); font-weight: 600; color: var(--preto); font-size: clamp(1.375rem, 1.2rem + .6vw, 1.75rem); line-height: 1.2 }
.vg-dica { margin: -12px 0 20px; font-size: 1rem }
.vg-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px }
.vg-campo { display: grid; gap: 6px; font-size: 1rem; color: var(--preto); font-weight: 600; align-content: start }
.vg-campo.largo { grid-column: 1 / -1; margin-bottom: 16px }
.vg-campo input, .vg-campo select, .vg-campo textarea { width: 100%; min-height: 3rem; border: 1.5px solid var(--borda); border-radius: calc(var(--raio) - 4px); padding: 11px 14px; font: inherit; font-size: 1rem; font-weight: 400; color: var(--preto); background: #fff; outline: none; transition: border-color .15s, box-shadow .15s }
.vg-campo input:focus, .vg-campo select:focus, .vg-campo textarea:focus { border-color: var(--vermelho); box-shadow: 0 0 0 3px rgb(227 24 55 / .15) }
.vg-campo input::placeholder, .vg-campo textarea::placeholder { color: #9a9b9d }
.vg-surge { animation: vgSurge .3s cubic-bezier(.2,.8,.2,1) }
@keyframes vgSurge { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
.vg-hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0 }
.vg-vagas { display: grid; grid-template-columns: 1fr 1fr; gap: 10px }
.vg-vaga { position: relative; text-align: left; border: 1.5px solid var(--borda); background: #fff; border-radius: var(--raio); padding: 14px 40px 14px 16px; font: inherit; cursor: pointer; display: grid; gap: 2px; transition: border-color .15s, background .15s, transform .15s }
.vg-vaga:hover { border-color: var(--aco); transform: translateY(-1px) }
.vg-vaga.on { border-color: var(--vermelho); background: var(--marcada) }
.vg-vaga b { font-size: 1.0625rem; font-weight: 600; color: var(--preto) } .vg-vaga small { font-size: .875rem; color: var(--aco); line-height: 1.4 }
.vg-check { position: absolute; top: 50%; right: 12px; margin-top: -11px; width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid var(--borda); background: #fff; color: transparent; font-size: 12px; display: grid; place-items: center; transition: all .2s }
.vg-vaga.on .vg-check { background: var(--vermelho); border-color: var(--vermelho); color: #fff }
.vg-chips { display: flex; flex-wrap: wrap; gap: 8px; font-weight: 400 }
.vg-chip { min-height: 2.75rem; border: 1.5px solid var(--borda); background: #fff; color: var(--preto); border-radius: calc(var(--raio) - 4px); padding: 8px 14px; font: inherit; font-size: .9375rem; cursor: pointer; transition: all .15s }
.vg-chip:hover { border-color: var(--aco) } .vg-chip:active { transform: scale(.96) }
.vg-chip.on { background: var(--marcada); border-color: var(--vermelho); color: var(--vermelho-esc); font-weight: 600 }
.vg-drop { display: grid; justify-items: center; gap: 4px; text-align: center; border: 2px dashed var(--borda); border-radius: var(--raio); padding: 30px 16px; cursor: pointer; margin-bottom: 20px; transition: all .2s; background: #fafafa; color: var(--aco) }
.vg-drop:hover, .vg-drop.arrasta { border-color: var(--vermelho); background: var(--marcada) }
.vg-drop.tem { border-style: solid; border-color: var(--vermelho); background: var(--marcada) }
.vg-drop-ic { color: var(--vermelho); margin-bottom: 4px } .vg-drop b { font-size: 1.0625rem; color: var(--preto); word-break: break-all } .vg-drop small { font-size: .875rem }
.vg-aceite { display: flex; gap: 10px; align-items: flex-start; font-size: .9375rem; line-height: 1.5; cursor: pointer; padding: 14px 16px; border-radius: calc(var(--raio) - 4px); background: #F2F2F3 }
.vg-aceite input { width: 20px; height: 20px; margin-top: 2px; accent-color: var(--vermelho); flex-shrink: 0 }
.vg-erro { margin-top: 16px; padding: 12px 16px; border-radius: calc(var(--raio) - 4px); background: var(--marcada); color: var(--vermelho-esc); font-weight: 600; font-size: .9375rem; animation: vgTreme .35s }
@keyframes vgTreme { 25% { transform: translateX(-5px) } 75% { transform: translateX(5px) } }
.vg-nav { display: flex; justify-content: space-between; align-items: center; margin-top: 28px; gap: 10px }
.vg-bt { display: inline-flex; align-items: center; justify-content: center; min-height: 3rem; border: 2px solid transparent; background: var(--vermelho); color: #fff; font: inherit; font-weight: 600; padding: .75rem 1.75rem; border-radius: var(--raio); cursor: pointer; text-decoration: none; transition: background .15s, transform .15s }
.vg-bt:hover { background: color-mix(in srgb, var(--vermelho) 82%, #000); transform: translateY(-1px) } .vg-bt:disabled { opacity: .7; cursor: default; transform: none }
.vg-bt-sec { background: #fff; color: var(--preto); border-color: var(--preto); margin-top: 18px }
.vg-bt-sec:hover { background: var(--preto); color: #fff }
.vg-volta { border: none; background: none; color: var(--aco); font: inherit; font-weight: 600; cursor: pointer; padding: 12px 6px; text-decoration: underline; text-underline-offset: 3px }
.vg-volta:hover { color: var(--preto) }
.vg-fim { text-align: center; padding: 18px 4px 8px; animation: vgEntra .4s }
.vg-ok { width: 76px; height: 76px; margin: 0 auto 18px; border-radius: 50%; background: var(--vermelho); color: #fff; display: grid; place-items: center; animation: vgPula .5s cubic-bezier(.3,1.6,.5,1) }
@keyframes vgPula { from { transform: scale(0) } to { transform: scale(1) } }
.vg-fim h2 { margin: 0 0 10px; font-family: var(--titulo); font-weight: 700; color: var(--preto); font-size: clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem); line-height: 1.15 }
.vg-fim p { margin: 0 0 8px } .vg-fim b { color: var(--preto) }
.vg-mudo { color: #8a8b8d }
.vg-rodape { text-align: center; color: #8a8b8d; font-size: .875rem; margin-top: auto; padding-top: 32px }
@media (prefers-reduced-motion: reduce) {
  .vg *, .vg *::before, .vg *::after { animation: none !important; transition: none !important }
  .vg-foto-txt > *, .vg-logo-link, .vg-caixa { opacity: 1 !important }
}
/* tablet e celular: a foto vira o topo e o formulário vem embaixo */
@media (max-width: 960px) {
  .vg { grid-template-columns: 1fr }
  .vg-foto { position: relative; height: auto; min-height: clamp(360px, 62vh, 520px) }
  .vg-foto-img { object-position: 55% 55% }
  .vg-lado { padding-top: 1.5rem }
}
@media (max-width: 600px) {
  .vg-grade { grid-template-columns: 1fr }
  .vg-vagas { grid-template-columns: 1fr }
  .vg-passos em { font-size: .75rem }
  .vg-nav .vg-bt { flex: 1; min-height: 3.25rem }
}
`
