# Grizzo Luck v1.1.0

App de sorteios da Grizzo's Hub (categoria App): tela inicial com menu, roleta editável, dados de RPG (D4–D100, 1–6 dados),
moeda cara/coroa, número em intervalo e sorteio por lista de nomes.
Português e inglês, som opcional, tudo salvo no aparelho (localStorage).

## Arquivos
- `index.html`, `styles.css`, `app.js` — o app inteiro
- `logo.svg` — logo (roleta neon), usada no topo e como favicon
- `icon-192.png`, `icon-512.png` — ícones de instalação (PWA)
- `manifest.webmanifest` — manifesto PWA (sem service worker, padrão da hub)

## Publicar
Subir todos os arquivos soltos (sem subpastas) no projeto do Cloudflare,
igual aos outros apps da Grizzo's Hub. Nada de servidor: funciona offline
depois de aberto, exceto o link para a hub.
