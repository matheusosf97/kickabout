# Kickabout ⚽ — app para organizar a pelada da galera

*Kickabout* é como se chama uma pelada informal em inglês (Austrália e Reino Unido).

App para iPhone e Android, feito com Expo (React Native) e Firebase.

- **Login próprio** com e-mail e senha. Ninguém precisa de conta em outro serviço.
- **Idiomas:** português, English e español. O app abre no idioma do celular, a pessoa escolhe no início e pode trocar depois em **Minha conta**.
- **Grupos:** crie sua pelada com nome, local, dados de pagamento (PayID, Pix, conta…), moeda e valor. A galera entra com um código de 6 letras.
- **Tamanho do campo:** futsal (5), 6, society (7), 8, 9 ou campo (11) por jogo. As vagas e o sorteio se ajustam sozinhos (ex.: campo de 7 → 14 vagas, 2 times).
- **Jogos:** o organizador marca data, hora, valor e vagas. Cada um confirma presença, e quem passa do limite vai para a lista de espera.
- **Comprovantes:** o jogador envia a foto do comprovante. O organizador abre, confirma ou recusa, ou marca "pago em dinheiro". O jogador nunca consegue se marcar como pago sozinho.
- **Sorteio de times:** escolha de 2 a 6 times, se entram só os que pagaram, e se o sorteio deve equilibrar pelo nível (1 a 5) de cada jogador. Os goleiros (e as outras posições) são espalhados entre os times. Só os organizadores veem os níveis.
- **Nível automático:** no cadastro o jogador pode dizer a posição preferida e se é iniciante, intermediário ou avançado (2, 3 ou 4). Esse é o ponto de partida. Depois de cada jogo com resultado lançado, o nível se ajusta sozinho (estilo Elo): ganhar de um time mais forte sobe mais, perder para um mais fraco desce mais, e gols/assistências acima da média e o craque dão um pequeno bônus. O organizador pode corrigir com − / + (aí só os jogos seguintes contam) ou voltar ao automático. A conta está em `src/skill.ts`.
- **Sem limite de vagas:** ao marcar o jogo, dá para ligar "Sem limite de vagas". Todo mundo que confirmar joga e não tem lista de espera.
- **Sorteio na hora:** no campo, o organizador (ou quem confirmou presença, se o grupo deixar) toca em "Sortear agora". O app sugere quantos times cabem pelo tamanho do campo, e quem sobra fica de fora para entrar na próxima (ex.: 18 no campo de 5 = 3 times de 5 e os 3 últimos a confirmar esperam). Todo mundo vê os times na hora e recebe aviso. A conta está em `drawGame`, em `src/draw.ts`.
- **Panelinhas:** amigos montam uma panelinha na aba Times e o sorteio mantém todos no mesmo time. Se a panelinha tiver gente para um time inteiro, ela entra como time fechado.
- **Com quem mais joguei:** em Minha conta, cada um vê com quem mais jogou no mesmo time (jogos e vitórias juntos) e contra quem mais jogou, somando todos os grupos (`src/partners.ts`).
- **Resultado e ranking:** depois do jogo, o organizador lança o placar, os gols, as assistências e o craque do jogo. A aba Classificação funciona como um campeonato por temporada (ano), com as temporadas anteriores e o histórico geral: cada jogador soma os pontos do time em que jogou (vitória 3, empate 1), com J, V, E, D, saldo de gols e aproveitamento. Também tem artilharia, assistências e craques, e um quadro com o líder, o artilheiro, o garçom e quem foi mais vezes craque. A conta está em `src/standings.ts`.
- **Time do coração:** no cadastro (ou depois, em Minha conta) cada um escolhe o time que torce: clubes e seleções do mundo todo com busca, ou qualquer nome digitado. Aparece ao lado do nome na lista do jogo e nos membros.
- **Fuso horário:** cada pessoa vê o horário do jogo no fuso do próprio celular, e as notificações também chegam no horário local de cada um. Se o campo fica em outro fuso, o app mostra também o horário de lá (ex.: "qui 20:00 no horário de Sydney"). A moeda padrão de um grupo novo vem do país do celular.
- **Jogo grátis:** ao marcar o jogo, dá para ligar "Jogo grátis". Aí não aparece pagamento nem comprovante, e todo mundo entra direto no sorteio.
- **Caixa do grupo:** qualquer membro pode (1) dividir uma compra (alguém comprou a bola: põe o valor e o recibo, escolhe quem divide, e cada um manda o comprovante da sua parte) ou (2) abrir uma vaquinha/doação, com meta opcional, para colete, bola etc. Quem criou (ou um organizador) confirma cada pagamento; uma barra mostra quanto já entrou.
- **Grupos abertos:** o organizador escolhe se o grupo é só com convite (padrão) ou aberto a todos. Aberto, ele define onde vocês jogam (GPS) e se a entrada é livre ou com aprovação. Qualquer pessoa pode tocar em "Encontrar grupos perto de mim" e ver os grupos abertos num raio de 5 a 50 km, com distância, preço, formato e próximo jogo. Entrada livre: entra direto. Com aprovação: manda um pedido (com mensagem opcional), o organizador aceita ou recusa e a pessoa recebe o aviso. Só membros veem a lista de membros, o chat e os dados de pagamento: a busca usa uma cópia pública do grupo (`publicGroups`) que só o servidor escreve.
- **Minha conta:** perfil (nome, time, posição, nível), idioma, avisos do chat, pessoas bloqueadas, sair e excluir a conta, tudo numa tela só, que vale para todos os grupos.
- **Dividir o valor total:** ao marcar o jogo, escolha "Dividir o total" e coloque quanto custa (quadra, bola…). O app divide entre os confirmados e o valor por pessoa se atualiza a cada confirmação ou desistência (arredonda o centavo para cima).
- **Times e amistosos:** em Meus grupos, "🛡️ Meus times" cria um time fixo com código de convite (começa com T). Capitães ligam "Aceitar desafios" e marcam o local; em "⚔️ Times perto de mim" um capitão desafia outro time para um amistoso (data, local, recado). O outro capitão aceita ou recusa, cada jogador confirma presença pelo seu time, e depois do jogo um capitão lança o placar. A campanha (V/E/D) é recalculada no servidor.
- **Tradução do chat:** em Minha conta, quem liga "Traduzir mensagens do chat" vê as mensagens em outro idioma já traduzidas para o seu, com "ver original". A tradução é feita no servidor (Google Cloud Translation) só para os idiomas de quem ligou. Precisa da *Cloud Translation API* ativada no projeto.
- **Chat** do grupo em tempo real. Segurando uma mensagem dá para denunciar, bloquear quem mandou ou apagar.
- **Notificações:** jogo novo, times sorteados, comprovante recebido (para o organizador), pagamento confirmado ou recusado, vaga liberada na lista de espera, resultado lançado, mensagens do chat e lembrete de pagamento 24h antes do jogo. Chegam no idioma de cada pessoa, e o aviso do chat pode ser desligado.
- **Conta:** excluir a conta apaga login, perfil, comprovantes, mensagens e presenças (função no servidor).
- **Organizadores:** o dono do grupo pode transformar outros jogadores em organizadores.

---

> **Para publicar nas lojas, siga o [STORE.md](STORE.md)**: lá estão o passo a passo, os textos das lojas em 3 idiomas, os prints e as respostas dos formulários de privacidade.

## 1. Criar o Firebase

1. Entre em <https://console.firebase.google.com> e clique em **Adicionar projeto**.
2. Ative o **Authentication** e, em *Sign-in method*, ligue **E-mail/senha**.
3. Crie o **Firestore Database** em modo produção, na região `australia-southeast1` (Sydney).
4. Crie o **Storage**, na mesma região.
5. Vá em **Configurações do projeto → Seus apps → Web (</>)**, registre um app e copie a configuração.
6. O projeto já está configurado: `kickabout-88662` (no `.firebaserc` e no `eas.json`). Para rodar no computador, copie `.env.example` para `.env` e cole os mesmos valores do `eas.json`.
7. Publique as regras de segurança:
   ```bash
   npm i -g firebase-tools
   firebase login
   (cd functions && npm install)
   firebase deploy            # regras, índices, funções (notificações) e o site
   ```

> O Storage pode exigir o plano **Blaze** (pago conforme o uso). Para um grupo de pelada, o uso fica dentro da cota gratuita: na prática, custo zero. Vale colocar um alerta de orçamento de US$1 no Google Cloud.

## 2. Rodar no seu celular para testar

```bash
npm install
npx expo start
```

O app usa módulos nativos (seletor de data, galeria de fotos), então o ideal é testar com um *development build*:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android   # ou ios
```

Para Android, dá para gerar um APK e mandar direto para a galera, sem passar pela loja:

```bash
npx eas-cli@latest build --profile preview --platform android
```

**Painel do app:** em Minha conta, as contas listadas em `ADMIN_UIDS` (arquivo `functions/.env.kickabout-88662`) veem o botão "📊 Painel do app": contas, pessoas ativas (hoje, 7 e 30 dias, por dia), plataforma (iPhone, Android, web) e grupos, jogos e times criados. Os números são recalculados a cada hora pela função `statsHourly`, ou na hora pelo botão Atualizar.

**Kickabout Pro:** assinatura do organizador (R$ 9,90/mês ou R$ 99/ano). Libera, nos grupos que ele organiza: cobrança automática (lembrete 1, 2 e 3 dias depois do jogo para quem não pagou, função `paymentDunning`), "Quem está devendo" e relatório em planilha (aba Caixa), tradução do chat e mais de 1 grupo organizado (o grátis organiza 1, regra no Firestore). O status fica em `users/{uid}.pro` e o servidor copia para `groups/{gid}.pro` (`ownerSync`). Contas em `ADMIN_UIDS` têm Pro liberado. Para ligar a cobrança das lojas, veja STORE.md (C2). **Interruptor:** enquanto `PRO_ENFORCED=0` (em `functions/.env.kickabout-88662`), todo mundo tem os recursos Pro e o Pro fica escondido no app; com `1`, os limites valem. O servidor grava o valor em `config/app`, que o app e as regras leem.

**Amigos e conversas diretas:** a tela inicial tem abas (Peladas · Conversas · Amigos · Buscar). Cada pessoa tem um perfil público em `profiles/{uid}` com um código de amigo (`handles/{codigo}`) e link `https://kickabout-play.web.app/?add=codigo`. Busca pelo nome (sem acento, qualquer palavra) só acha quem deixou "Aparecer na busca por nome" ligado. Amizades em `friendships/{a_b}`, conversas em `dms/{a_b}/messages` (qualquer pessoa manda mensagem para qualquer pessoa, menos para quem a bloqueou; as regras checam a lista `blocked` de quem recebe). Denúncias vão para `reports` e avisam os donos do app. Tocar num membro do grupo abre o perfil dele.

**Versão web (endereço fixo):** https://kickabout-play.web.app usa as mesmas contas e dados do app. Para atualizar:

```bash
EXPO_OFFLINE=1 npx expo export --platform web --output-dir .preview-web
npx firebase deploy --only hosting --config firebase.app.json
```

## 3. Publicar nas lojas

Antes, confira `com.kickaboutapp.mobile` em `app.json` (campos `ios.bundleIdentifier` e `android.package`) (precisa ser único nas lojas; troque se já existir). O nome exibido fica em `expo.name` e em `appName` no `src/i18n.tsx`. Antes de publicar, pesquise nas lojas se já existe outro app chamado "Kickabout".

**Google Play** (taxa única de US$25):
1. Crie a conta em <https://play.google.com/console>.
2. Rode `npx eas-cli@latest build --profile production --platform android`.
3. Rode `npx eas-cli@latest submit --platform android`, ou envie o `.aab` pelo console.
4. Preencha a ficha da loja (descrição, prints, política de privacidade) e a classificação de conteúdo.

**App Store** (US$99 por ano):
1. Crie a conta em <https://developer.apple.com>.
2. Rode `npx eas-cli@latest build --profile production --platform ios`. O EAS cuida dos certificados.
3. Rode `npx eas-cli@latest submit --platform ios`. O app vai para o TestFlight, e daí você manda para revisão.
4. A Apple exige uma **política de privacidade** (link na ficha da loja). A exclusão de conta já está no app, na tela "Meus grupos".

Não precisa ter Mac: o EAS compila na nuvem.

## 4. Testar localmente com o emulador do Firebase

```bash
firebase emulators:start --only auth,firestore,storage,functions --project demo-pelada
EXPO_PUBLIC_USE_EMULATORS=1 EXPO_PUBLIC_FIREBASE_API_KEY=demo EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-pelada \
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-pelada.appspot.com npx expo start --web
```

## Estrutura

```
App.tsx                  entrada: login → lista de grupos → grupo
src/firebase.ts          conexão com o Firebase
src/i18n.tsx             traduções PT / EN / ES
src/data.ts              leitura e escrita no banco
src/draw.ts              algoritmo do sorteio equilibrado
src/push.ts              notificações no celular (permissão, token, abrir ao tocar)
src/screens/             telas (Jogo, Times, Ranking, Caixa, Chat, Grupo…)
firestore.rules          quem pode ler e escrever o quê
storage.rules            regras dos comprovantes
functions/               servidor: notificações, lembrete de pagamento, limpeza ao excluir conta
website/                 site: suporte, privacidade, termos, exclusão de conta (Firebase Hosting)
store-assets/            prints e imagens das lojas
scripts/seed-demo.js     cria a conta e o grupo de demonstração para os revisores
STORE.md                 guia de publicação e textos das lojas
```

Testes das funções: `cd functions && npm test`.

Para adicionar um idioma, copie o bloco `es` em `src/i18n.tsx`, traduza e inclua o novo idioma em `LANGS`.

