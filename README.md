# Spliter Tibia

Acumula os loot splits do Tibia (Hunting Session Analyser e Party Hunt Analyser) num Postgres e mostra quantos kk's você tem para receber.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
```

Banco: `DATABASE_URL` em `.env.local` (padrão `postgres://postgres:postgres@localhost:5432/spliter_tibia`).
As tabelas são criadas sozinhas na primeira requisição.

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

**"A receber"**: soma da sua parte nas sessões ainda não marcadas como recebidas.
Solo = balance inteiro; party = balance ÷ número de jogadores.

## API

`POST /api/splits` com o texto do split no corpo (`text/plain`) salva igual ao formulário (precisa do cookie de sessão).

## Ícones

Monstros: TibiaWiki → static.tibia.com → iniciais. Itens: TibiaWiki → iniciais.
As imagens são carregadas direto pelo navegador (os sites bloqueiam requisições de servidor via Cloudflare).
