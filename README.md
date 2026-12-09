# Spliter Tibia

Acumula os loot splits do Tibia (Hunting Session Analyser e Party Hunt Analyser) num Postgres e mostra quantos kk's você tem para receber.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
```

Banco: `DATABASE_URL` em `.env.local` (padrão `postgres://postgres:postgres@localhost:5432/spliter_tibia`).
As tabelas são criadas sozinhas na primeira requisição.

## Deploy na Vercel (banco Neon)

1. Suba o projeto para um repositório no GitHub e importe na Vercel (framework: Next.js, nada a configurar).
2. Conecte o banco Neon ao projeto (Storage → Connect). A integração cria `DATABASE_URL` sozinha —
   confira em Settings → Environment Variables (Production e Preview).
3. Deploy. As tabelas são criadas no primeiro acesso (com lock no banco, então cold starts em paralelo não brigam).

Na Vercel o cookie de login já sai como `secure` (HTTPS). Nunca coloque a URL do Neon em arquivo versionado:
`.env*` está no `.gitignore`.

## Contas

Cadastro com username + senha (`/cadastro`), login em `/login`. Cada split fica vinculado ao usuário que o salvou;
ninguém vê os splits de outro. Senhas com scrypt + salt; sessão em cookie httpOnly (`spliter_sid`, 30 dias)
guardada na tabela `auth_sessions`. Splits salvos antes do login existir vão para o **primeiro** usuário cadastrado.

Para servir por HTTPS, defina `COOKIE_SECURE=true`.

## O que é salvo

- `users`, `auth_sessions`: contas e sessões de login.
- `sessions` (com `user_id`): início/fim, duração, loot, supplies, balance, XP, damage, healing, loot type, tamanho da party,
  status recebido, anotação, **texto original completo** e campos desconhecidos em `extra` (JSONB).
- `session_monsters`, `session_items`: monstros mortos e itens dropados por sessão.
- `session_party_members`: loot/supplies/balance de cada jogador (party hunt).

Split repetido é bloqueado (hash do texto).

## Farm/Service x Farm/PT

O tipo vem do split colado:

- **farm/service**: Hunting Session Analyser (tem "Killed Monsters"/"Looted Items"). Seu lucro = balance.
- **farm/pt**: Party Hunt Analyser (tem a lista de jogadores). Cada jogador recupera o que gastou em supplies
  e o lucro total (balance da PT) é dividido igualmente. Quem ficou com mais loot do que
  `supplies + lucro` transfere a diferença para quem ficou com menos (o 1 gp que sobra da divisão fica com o leader).

Num split de PT você escolhe qual char é você (o site lembra os chars que você já usou e também
reconhece um char com o mesmo nome do seu username). Com isso o dashboard mostra quanto te devem e quanto você
deve nas PTs pendentes. Pela API: `POST /api/splits?char=Nome`.

**"A receber"**: soma da sua parte nas sessões ainda não marcadas como recebidas.
Solo = balance inteiro; party = balance ÷ número de jogadores.

## Personagens e calendário

Em **Personagens** você cadastra seus chars (nome + **main** ou **service**). Cada split fica vinculado a um char:

- **farm/service**: você escolhe o char ao salvar (o formulário sugere o último usado; se só tiver um char, é ele).
  Dá para trocar depois na página da sessão. Pela API: `?char=Nome`.
- **farm/pt**: o char da party com o mesmo nome de um personagem cadastrado é vinculado sozinho. Ao cadastrar um char
  novo, as PTs já salvas em que ele aparece passam a ser dele.

No dashboard dá para filtrar por char (`/?char=ID`). Filtrando por char, as PTs em que ele estava na party entram
mesmo sem vínculo, e loot, gasto e acerto da PT são os **dele** (não o total da party).

Cada char pode guardar o **e-mail e a senha da conta**, com botões de copiar (útil para trocar de char rápido).
A senha fica criptografada no banco (AES-256-GCM, `src/lib/vault.ts`) e só sai do servidor quando você clica para
mostrar/copiar. A chave vem de `CREDENTIALS_KEY`: **na Vercel crie essa variável** com um texto aleatório longo
(ex: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`) antes de salvar senhas. Em dev, sem a variável, é usada uma chave fixa de
desenvolvimento. Se a chave mudar, as senhas salvas ficam ilegíveis (é só salvar de novo).

O **calendário de hunts** do dashboard mostra os dias com hunt no mês (verde = lucro, vermelho = prejuízo, cor mais
forte = mais kk); clicar num dia abre as sessões daquele dia.

## Bags raras

Na página de cada sessão você só diz **quantas** bags raras caíram (Bag You Desire da Soul War, Primal Bag) com os botões
− / +. A bag fica destacada quando a hunt tem monstros daquela área ou quando ela veio no loot do split.

Na aba **Bags** ficam todas as bags registradas, com a sessão de onde vieram. Lá você escolhe o item que saiu, o **valor de
venda** (aceita `25kk`, `2,5kk`, `800k`, `25.000.000`; pode deixar em branco até vender) e, em PT, quem ficou com o item
(padrão: o leader). O valor **não entra no lucro da sessão**: fica num total à parte, "Para receber das bags".
Sua parte = valor ÷ membros da PT (service = valor inteiro). Marque "Recebido" quando receber.

Itens e monstros de cada bag ficam em `src/lib/bags.ts` (para adicionar outra bag, é só uma entrada nova lá).

## Balance dos personagens

No dashboard cada char tem um extrato:

- **Conferido**: o balance que você viu no jogo e salvou (tabela `character_balances`).
- **Recebido**: ao marcar uma sessão do char como recebida/acertada, o seu lucro dela (já sem imbui) entra no extrato
  na data em que você marcou; o mesmo para bag marcada como recebida (sua parte). Desmarcar tira do extrato.

O card mostra o balance esperado (último conferido + recebidos depois) e, quando você salva o balance do jogo de novo,
se ele **bate** com o esperado ou quanto ficou a mais/a menos. O extrato é calculado na hora, então trocar o char da
sessão ou adicionar imbui depois já atualiza tudo. Só entram sessões vinculadas a um char.

## Imbuements ("Fez imbui?")

Na página da sessão você marca os imbuements feitos naquela hunt (qual, tier, quantos itens e o valor de cada).
O total sai do **seu lucro** da sessão (e do dashboard). Em PT a divisão e o acerto não mudam: o imbui é gasto seu.

## Transferências da PT

Cada transferência da divisão da PT tem a mensagem pronta para o banker, com botão de copiar:
`transfer 512262 to Kraaj`.

## Hunts

A hunt de cada sessão vem do monstro com mais kills. Hunts conhecidas juntam os monstros da mesma hunt
(ex.: falcon knight + falcon paladin = **Falcons**, wardragon/mega dragon/dragolisk = **Dragãozinho**); as outras levam o
nome do monstro principal. Dá para renomear qualquer hunt no lápis (fica salvo por usuário em `hunt_names`).
Em **Sessões** e **Itens** há o filtro por hunt. PT não traz monstros no analyser, então fica sem hunt.
Para adicionar uma hunt conhecida: `src/lib/hunts.ts`.

## Onde vender o loot

Na página da sessão e na aba **Itens**, cada item vai para o NPC que paga mais, com o total por NPC (e onde ele fica).
Quando vários NPCs pagam o mesmo, o site junta no NPC que já leva mais coisas dessa lista (menos viagens).
Moedas contam à parte; itens que nenhum NPC compra aparecem como "market".

Os preços vêm do TibiaWiki e ficam em `src/data/npc-prices.json` (nada é buscado com o site rodando).
Para atualizar depois de um update do Tibia: `npm run sync:npc` e faça commit do JSON.

## API

`POST /api/splits` com o texto do split no corpo (`text/plain`) salva igual ao formulário (precisa do cookie de sessão).

## Ícones

Monstros: TibiaWiki → static.tibia.com → iniciais. Itens: TibiaWiki → iniciais.
As imagens são carregadas direto pelo navegador (os sites bloqueiam requisições de servidor via Cloudflare).
