# Kickabout: guia para publicar nas lojas

Tudo o que você vai precisar copiar e colar na App Store Connect e no Google Play Console está aqui. A ordem é: **(A) preparar o Firebase → (B) preparar o EAS → (C) Apple → (D) Google**.

Material pronto neste repositório:

| O quê | Onde |
|---|---|
| Prints iPhone 6.9" (1290×2796), EN / PT / ES | `store-assets/ios/<idioma>/` |
| Prints Android (1080×2160), EN / PT / ES | `store-assets/android/<idioma>/` |
| Imagem de destaque do Google Play (1024×500) | `store-assets/play-feature-graphic.jpg` |
| Ícone do Google Play (512×512) | `store-assets/play-icon-512.png` |
| Site: suporte, privacidade, termos, exclusão de conta | `website/` (publicado no Firebase Hosting) |
| Conta e grupo de demonstração para os revisores | `scripts/seed-demo.js` |

---

## A. Firebase (uma vez)

1. Crie o projeto e ative **Authentication (E-mail/senha)**, **Firestore** e **Storage**, todos na região **australia-southeast1 (Sydney)**. A política de privacidade diz Sydney, e as funções estão configuradas para essa região.
2. Mude para o plano **Blaze** (pago conforme o uso). As notificações (Cloud Functions) e o Storage exigem esse plano. Para um grupo de pelada o uso fica dentro da cota grátis, mas crie um **alerta de orçamento** de US$ 5 em *Google Cloud → Faturamento → Orçamentos*.
3. O contato do site já está em `website/contact.js`: suporte **boraappsau@gmail.com**, responsável **Bora Apps**. Para mudar, edite só esse arquivo.
4. Publique tudo:
   ```bash
   npm i -g firebase-tools
   firebase login
   (cd functions && npm install)
   firebase deploy                        # regras, índices, funções e site
   ```
   Na primeira vez, dê ao Storage permissão de ler o Firestore (as regras dos comprovantes conferem se a pessoa é do grupo): em *Google Cloud → IAM → Grant access*, principal `service-290293708301@gcp-sa-firebasestorage.iam.gserviceaccount.com`, papel **Firebase Rules Firestore Service Agent**. Sem isso, o envio de comprovante dá erro 403.
5. Anote os endereços do site, que você vai usar nas lojas:
   - Suporte: `https://kickabout-88662.web.app/`
   - Privacidade: `https://kickabout-88662.web.app/privacy.html`
   - Termos: `https://kickabout-88662.web.app/terms.html`
   - Exclusão de conta: `https://kickabout-88662.web.app/delete-account.html`
6. A configuração web do Firebase (projeto `kickabout-88662`) já está no `eas.json` e no `.firebaserc`. Para rodar o app no seu computador, copie `.env.example` para `.env` e cole os mesmos valores do `eas.json`.

## B. EAS (Expo) (uma vez)

```bash
npm install
npx eas-cli@latest login               # crie uma conta grátis em expo.dev
npx eas-cli@latest init                # grava o projectId no app.json (necessário para as notificações)
```

A configuração do Firebase vai para os builds pelo `eas.json` (perfil `base`), então não precisa cadastrar variáveis no EAS.

> Essas chaves do Firebase Web **não são secretas**: elas vão dentro do app. Quem protege os dados são as regras do Firestore e do Storage, que já estão testadas.

**Notificações no Android:** o Expo precisa de uma credencial do FCM.
1. No Firebase, adicione um **app Android** com o pacote `com.kickaboutapp.mobile`.
2. Em *Configurações do projeto → Contas de serviço*, gere uma **chave privada** (JSON).
3. Rode `npx eas-cli@latest credentials`, escolha Android → production → *Google Service Account* → *FCM V1* e envie o JSON.

**Notificações no iPhone:** o EAS cria a chave APNs sozinho na primeira build. Basta responder "Yes" quando ele perguntar.

## C. Apple: App Store

**Conta:** Apple Developer Program, US$ 99 por ano, em <https://developer.apple.com/programs/enroll/>. Como pessoa física, o nome que aparece na loja é o seu nome legal.

1. Gere a build e envie:
   ```bash
   npx eas-cli@latest build --platform ios --profile production
   npx eas-cli@latest submit --platform ios
   ```
   O `submit` cria o app na App Store Connect, se ainda não existir, e manda a build para o **TestFlight**. Teste nele com a galera antes de pedir a revisão.
2. Preencha a ficha com os textos da seção **Textos da loja**, abaixo.
3. **Privacidade do app ("nutrition label"):**
   - *Coleta dados?* **Sim.** Nada é usado para rastreamento (tracking).
   - **Informações de contato → Endereço de e-mail:** vinculado ao usuário, finalidade *Funcionalidade do app*.
   - **Informações de contato → Nome:** vinculado, *Funcionalidade do app*.
   - **Conteúdo do usuário → Fotos ou vídeos** (comprovantes): vinculado, *Funcionalidade do app*.
   - **Conteúdo do usuário → Outro conteúdo do usuário** (chat, presença, estatísticas): vinculado, *Funcionalidade do app*.
   - **Identificadores → ID do usuário:** vinculado, *Funcionalidade do app*.
   - **Localização → Localização precisa:** vinculada, *Funcionalidade do app*. É só o local da quadra que o organizador salva quando deixa o grupo aberto. A busca "perto de mim" usa a posição só no celular e não envia nada.
   - URL da política de privacidade: a do item A.5.
4. **Classificação etária:** responda *Mensagens e chat* / *conteúdo gerado pelo usuário* = **Sim**. Todo o resto (violência, apostas, conteúdo médico, web sem restrição etc.) = **Não**. O resultado esperado é **12+ ou 13+**.
5. **Categoria:** principal **Esportes**, secundária **Redes sociais**. Preço **Grátis**. Disponibilidade: todos os países, ou só os que quiser.
6. **Informações para a revisão:**
   - Rode `node scripts/seed-demo.js kickabout-88662 UMA_SENHA_FORTE` **perto do envio**. Ele cria o grupo de demonstração e marca o próximo jogo para a semana seguinte.
   - Login: `review@example.com`, com a senha que você escolheu.
   - Notas, em inglês:
     > Kickabout organises casual football games for private groups. The demo account is the organiser of "Thursday Kickabout", which has players, a scheduled game, payment receipts to approve, drawn teams, a ranking, a group kitty and a group chat. Groups are private and joined with an invite code (demo codes: DEMO01, DEMO02). The app does not process payments: players pay the organiser outside the app and upload a receipt image for the organiser to confirm. User-generated content: hold any chat message to Report it, Block the sender or Delete it; reports notify the group organisers and are reviewed by us within 24 hours (see Terms of Use). Direct messages between users work the same way (hold to Report or Block; a blocked user can no longer message or add you; reports notify us), and any profile has a Block button. Account deletion: My groups → Delete my account.
7. Clique em **Enviar para revisão**. A revisão costuma levar de 1 a 3 dias.

## C2. Kickabout Pro (assinatura): ligar a cobrança

O app já tem a tela "Seja Pro", os recursos Pro e o controle no servidor (`users/{uid}.pro`, copiado para os grupos). Falta só ligar a cobrança das lojas:

1. **App Store Connect → seu app → Assinaturas:** crie o grupo **Kickabout Pro** com dois produtos:
   - `kickabout_pro_monthly`: mensal, R$ 9,90 / A$ 4,99 / US$ 2,99
   - `kickabout_pro_yearly`: anual, R$ 99 / A$ 49 / US$ 29,99
   Preencha nome e descrição ("Cobrança automática, relatórios, grupos ilimitados e tradução do chat") e aceite o contrato de **Apps pagos** (Negócios → Contratos), com dados bancários e fiscais.
2. **Google Play Console → Monetizar → Assinaturas:** os mesmos dois IDs e preços.
3. **RevenueCat** (grátis até US$ 2,5 mil por mês de receita): crie a conta, ligue os dois apps, crie o entitlement **pro** com os dois produtos e um webhook para o Firebase. Me passe só as **chaves públicas do SDK** (começam com `appl_` e `goog_`); a chave do webhook vai pelo formulário seguro, nunca pelo chat.
4. Com isso, eu ligo o botão "Assinar" e o webhook que ativa o Pro na conta.
5. Por último, mude `PRO_ENFORCED=1` em `functions/.env.kickabout-88662` e publique as funções: os limites do Pro passam a valer e a tela "Seja Pro" aparece. Até lá, todo mundo usa os recursos de graça e o Pro fica escondido.

> Revisão da Apple: a tela de assinatura já mostra preço, período, renovação automática e links para Termos e Privacidade (exigência da diretriz 3.1.2). Nos termos de uso há a seção "Kickabout Pro".

## D. Google Play

**Conta:** Google Play Console, US$ 25 uma vez, em <https://play.google.com/console/signup>. Contas **pessoais** novas precisam fazer um **teste fechado com pelo menos 12 testadores por 14 dias** antes de liberar a produção. A galera da pelada resolve isso.

1. Crie o app no Play Console: nome **Kickabout – Football Groups**, idioma padrão *English (Australia)*, App, Grátis.
2. Gere e envie:
   ```bash
   npx eas-cli@latest build --platform android --profile production
   npx eas-cli@latest submit --platform android   # precisa de uma conta de serviço do Play; o EAS explica o passo a passo
   ```
   Se preferir, baixe o `.aab` do painel do EAS e envie manualmente em *Testar → Teste fechado*.
3. **Teste fechado:** crie uma lista com os e-mails Google dos 12 ou mais amigos, mande o link de participação e espere 14 dias. Depois peça acesso à produção.
4. **Ficha da loja:** use os textos abaixo, os prints de `store-assets/android/`, a imagem de destaque e o ícone de 512.
5. **Segurança dos dados (Data safety):**
   - Coleta dados? **Sim.** Compartilha com terceiros? **Não**. Prestadores de serviço, como o Firebase, não contam como compartilhamento.
   - Dados criptografados em trânsito? **Sim.** O usuário pode pedir exclusão? **Sim**: dentro do app e pela URL de exclusão de conta (item A.5).
   - **Informações pessoais:** Nome, Endereço de e-mail e IDs do usuário. Coletados, obrigatórios, finalidade *Funcionalidade do app* e *Gerenciamento da conta*.
   - **Fotos e vídeos → Fotos** (comprovantes): opcional, *Funcionalidade do app*.
   - **Mensagens → Outras mensagens no app** (chat): opcional, *Funcionalidade do app*.
   - **Atividade no app → Outro conteúdo gerado pelo usuário** (presença, gols): *Funcionalidade do app*.
   - **Local → Local exato:** opcional, *Funcionalidade do app*. É só o local da quadra que o organizador salva ao abrir o grupo. A busca "perto de mim" é processada no aparelho e não conta como coleta.
   - Nenhum dado financeiro, de contatos, de saúde nem identificador de publicidade.
6. **Conteúdo do app:**
   - Política de privacidade: a URL do item A.5.
   - Anúncios: **não**.
   - Acesso ao app: informe a conta de demonstração (item C.6).
   - Classificação (IARC): categoria *Rede social / comunicação*. *Usuários interagem* = Sim, *Compartilha localização* = Sim (o local da quadra de um grupo aberto fica visível para outros usuários), *Compras digitais* = Não.
   - Público-alvo: **18+** (ou 13+). Não marque crianças.
   - Exclusão de conta: a URL de `delete-account.html`.
   - Apps financeiros: **Não**, porque o app não processa pagamentos.
7. Envie para revisão. Costuma levar de algumas horas a 7 dias.

---

## Textos da loja

O nome na loja precisa ser único (já existe um "Kickabout Finger Football"), por isso usamos "Kickabout – …". No celular, embaixo do ícone, aparece só **Kickabout**.

Limites: Apple (nome 30, subtítulo 30, texto promocional 170, palavras-chave 100). Google (nome 30, descrição curta 80, descrição completa 4000). Todos os textos abaixo respeitam esses limites.

### English (Australia), idioma principal

- **Name:** Kickabout – Football Groups
- **Subtitle (Apple):** Organise your weekly football
- **Short description (Google):** Organise your weekly football: RSVPs, payments, fair teams, stats and chat.
- **Promotional text (Apple):** Stop chasing payments in the group chat. Confirm who’s playing, collect receipts, draw fair teams and track goals for your weekly kickabout.
- **Keywords (Apple):** soccer,futsal,pickup,game,team,organiser,payment,receipt,roster,squad,sport,stats,league,friends
- **Description:**

```
Kickabout is the easiest way to run your weekly game of football with friends.

No more “who’s in?” threads or payment screenshots lost in the group chat. Everything for your game lives in one place.

WHO’S PLAYING
• Schedule games with date, time, venue, price and number of spots
• Or enter the total cost and it’s split among everyone who confirmed
• Choose the format: futsal (5), 6, 7-a-side, 8, 9 or full 11-a-side
• Players confirm in one tap; extra players go on a waiting list automatically
• When someone drops out, the next in line is notified that they’re in

PAYMENTS WITHOUT THE CHASE
• Show your PayID, bank or Pix details right in the game
• Players upload a photo of their receipt
• Organisers approve, reject or mark cash payments
• See at a glance who has paid, who is being checked and who still owes

FAIR TEAMS IN ONE TAP
• Draw 2 to 6 teams from confirmed (or paid) players
• Balance teams by each player’s level (only organisers see levels)

STATS & RANKING
• Record the score, goals, assists and best player after each game
• Season league table: points, wins, draws, losses and goal difference, plus top scorers, assists and MVPs
• Free games: switch off payments for a casual kickabout
• Show the team you support: clubs and national teams from all over the world
• Game times always shown in your own time zone
• Find open groups near you and join in one tap, or ask the organiser to let you in
• Make your group open to everyone, or keep it invite-only
• Create your own team and challenge other teams nearby to a friendly, with a win/draw/loss record
• Chat translated automatically into your language (optional)
• Group kitty: split the cost of a new ball, or start a kitty for bibs and let everyone chip in

GROUP CHAT
• All the banter in one place, with report and block tools
• Add friends by name, code or link, and message anyone directly

NOTIFICATIONS
• New game, teams drawn, payment confirmed, spot opened, results and a reminder to pay before kick-off

Available in English, Português and Español. Private groups, joined with an invite code.

Kickabout does not process payments. Players pay organisers directly.
```

### Português (Brasil)

- **Nome:** Kickabout – Grupos de Pelada
- **Subtítulo:** Organize sua pelada semanal
- **Descrição curta:** Organize a pelada: presença, pagamentos, sorteio de times, ranking e chat.
- **Texto promocional:** Chega de cobrar no grupo e de print de comprovante. Confirme quem vai, receba os comprovantes, sorteie times equilibrados e acompanhe os gols da galera.
- **Palavras-chave:** pelada,futebol,futsal,society,racha,time,sorteio,pagamento,comprovante,pix,lista,ranking,gols
- **Descrição:**

```
O Kickabout é o jeito mais fácil de organizar a pelada da semana com a galera.

Chega de “quem vai?” no grupo e de print de comprovante perdido no meio da conversa. Tudo da pelada fica num lugar só.

QUEM VAI JOGAR
• Marque o jogo com data, horário, local, valor e vagas
• Ou coloque o valor total e o app divide entre quem confirmou
• Escolha o campo: futsal (5), 6, society (7), 8, 9 ou campo de 11
• A galera confirma num toque; quem passar do limite vai para a lista de espera
• Quando alguém desiste, o próximo da espera é avisado de que entrou

PAGAMENTO SEM COBRANÇA CHATA
• Mostre seu Pix, PayID ou conta direto no jogo
• Cada jogador envia a foto do comprovante
• O organizador confirma, recusa ou marca “pago em dinheiro”
• Veja na hora quem pagou, quem está em análise e quem falta pagar

SORTEIO DE TIMES
• Sorteie de 2 a 6 times entre os confirmados (ou só quem pagou)
• Times equilibrados pelo nível de cada jogador (só os organizadores veem)
• Encontre grupos abertos perto de você e entre num toque, ou peça para o organizador aprovar
• Deixe seu grupo aberto a todos ou só com convite
• Monte seu time fixo e desafie outros times perto para um amistoso, com campanha de vitórias, empates e derrotas
• Chat traduzido automaticamente para o seu idioma (opcional)

ESTATÍSTICAS E RANKING
• Lance placar, gols, assistências e o craque do jogo
• Campeonato da temporada: pontos, vitórias, empates, derrotas e saldo, mais artilharia, assistências e craques
• Jogo grátis: desligue o pagamento quando a pelada for na faixa
• Mostre seu time do coração: clubes e seleções do mundo todo
• Horário do jogo sempre no seu fuso
• Caixa do grupo: divida a bola nova entre a galera ou faça uma vaquinha para os coletes

CHAT DO GRUPO
• A resenha toda num lugar só, com opção de denunciar e bloquear

NOTIFICAÇÕES
• Jogo novo, times sorteados, pagamento confirmado, vaga liberada, resultado e lembrete para pagar antes do jogo

Disponível em português, inglês e espanhol. Grupos privados, com código de convite.

O Kickabout não processa pagamentos: os jogadores pagam direto ao organizador.
```

### Español

- **Nombre:** Kickabout – Grupos de Fútbol
- **Subtítulo:** Organiza tu partido semanal
- **Descripción corta:** Organiza tu partido: asistencia, pagos, sorteo de equipos, ranking y chat.
- **Texto promocional:** Basta de perseguir pagos en el grupo. Confirma quién juega, recibe comprobantes, sortea equipos parejos y lleva los goles de cada uno.
- **Palabras clave:** futbol,futsal,fútbol 7,partido,equipo,sorteo,pago,comprobante,lista,ranking,goles,amigos,cancha
- **Descripción:**

```
Kickabout es la forma más fácil de organizar el partido semanal con tus amigos.

QUIÉN JUEGA
• Programa partidos con fecha, hora, lugar, precio y cupos
• O pon el costo total y se divide entre los confirmados
• Elige el formato: futsal (5), 6, fútbol 7, 8, 9 o fútbol 11
• Los jugadores confirman en un toque; los que sobran pasan a lista de espera
• Si alguien se baja, el siguiente recibe aviso de que entró

PAGOS SIN PERSECUCIÓN
• Muestra tus datos de pago en el partido
• Cada jugador sube la foto del comprobante
• El organizador aprueba, rechaza o marca pago en efectivo

EQUIPOS PAREJOS
• Sortea de 2 a 6 equipos, equilibrados según el nivel de cada jugador

ESTADÍSTICAS Y RANKING
• Marcador, goles, asistencias y mejor jugador
• Campeonato de la temporada: puntos, victorias, empates, derrotas y diferencia de goles, más goleadores, asistencias y MVP
• Partidos gratis: desactiva el pago cuando no se cobra
• Muestra tu equipo: clubes y selecciones de todo el mundo
• Horario del partido siempre en tu zona horaria
• Caja del grupo: divide el costo de una pelota nueva o abre una colecta para los petos
• Arma tu equipo fijo y desafía a otros equipos cercanos a un amistoso, con récord de victorias, empates y derrotas
• Chat traducido automáticamente a tu idioma (opcional)

CHAT DEL GRUPO con opciones para denunciar y bloquear.

NOTIFICACIONES de partidos, equipos, pagos, cupos y resultados.

Disponible en español, inglés y portugués. Grupos privados con código de invitación. Kickabout no procesa pagos.
```

---

## Antes de clicar em "Enviar"

- [ ] `website/contact.js` com o seu e-mail de verdade, e o site publicado (`firebase deploy`)
- [ ] Pesquise "Kickabout" na App Store e no Google Play. Se o nome já existir, troque em `app.json` (`expo.name`) e em `appName` no `src/i18n.tsx`.
- [ ] `npx eas-cli@latest init` rodado (sem o projectId não há notificações)
- [ ] Credencial FCM enviada para o EAS (notificações no Android)
- [ ] Testado no TestFlight e no teste fechado do Android em celulares reais: cadastro, entrar com código, confirmar presença, enviar comprovante (galeria), receber notificação, sortear times, chat, excluir conta
- [ ] `scripts/seed-demo.js` rodado no projeto de produção, com a senha anotada nas informações de revisão

## Atualizações futuras

- Mudanças só de código JavaScript: `npx eas-cli@latest update` publica sem passar pela revisão. Configure com `eas update:configure`.
- Mudanças nativas (novo módulo, ícone, permissões): nova build e novo envio. A versão sobe sozinha (`autoIncrement`).
