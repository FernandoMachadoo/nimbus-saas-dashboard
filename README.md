# Nimbus

[![CI](https://github.com/FernandoMachadoo/nimbus-saas-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/FernandoMachadoo/nimbus-saas-dashboard/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)

**Demonstração ao vivo:** [nimbus-saas-dashboard.vercel.app](https://nimbus-saas-dashboard.vercel.app) · **API:** [nimbus-api-lsf6.onrender.com](https://nimbus-api-lsf6.onrender.com) (documentação interativa em [/docs](https://nimbus-api-lsf6.onrender.com/docs))

Painel de métricas para SaaS por assinatura: receita recorrente (MRR), churn, retenção por coorte e gestão de clientes, com autenticação JWT e controle de acesso por perfil.

**Stack:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts · Python 3.12, FastAPI, SQLAlchemy 2 · PostgreSQL em produção (SQLite em desenvolvimento)

![Página inicial com a prévia animada do produto](docs/inicio.png)

![Painel com MRR, indicadores, movimentação e retenção](docs/dashboard.png)

| Tema claro | Clientes | Celular |
|---|---|---|
| ![Painel em tema claro](docs/dashboard-claro.png) | ![Lista de clientes e detalhe](docs/clientes.png) | ![Layout no celular](docs/mobile.png) |

## Funcionalidades

**Métricas (dashboard)**
- MRR, clientes ativos, novos cadastros e churn, com tendência e comparação ao período anterior
- Filtro de 7, 30 e 90 dias ou 12 meses
- Movimentação de receita: ganhos e perdas por mês na mesma escala
- Retenção por coorte em mapa de calor
- Receita por plano, maiores contas e feed de atividade
- Cada gráfico tem uma tabela equivalente, para não depender só de cor ou de passar o mouse

**Clientes**
- Busca, filtros por plano e status, paginação
- Painel lateral com MRR, receita total e histórico de assinaturas
- Troca de perfil, ativação e exclusão com confirmação
- Um admin não consegue alterar nem excluir a própria conta

**Experiência**
- Página inicial pública com acesso à demonstração em um clique
- Paleta de comandos com `Ctrl K` (ou `Cmd K`)
- Tema claro e escuro
- Animações que respeitam `prefers-reduced-motion`
- Layout adaptado ao celular, com navegação inferior

## Login de demonstração

Disponível no ambiente de demonstração e em qualquer instalação com `DEMO_MODE=true` (ver [Modo demo](#modo-demo)):

- **E-mail:** `demo@nimbus.dev`
- **Senha:** `demo1234`

São credenciais públicas, sem dados reais. A conta é somente leitura.

## Estrutura

```
backend/       API FastAPI (app/), testes (tests/) e Dockerfile
frontend/      SPA React (src/), testes unitários e de componente, e2e (e2e/)
database/      Schema PostgreSQL e consultas de conferência do dashboard
docs/          Capturas de tela usadas neste README
render.yaml    Blueprint de deploy da API no Render
```

## Rodando localmente

Pré-requisitos: **Python 3.12** e **Node 20.19+ ou 22.12+**. Não é preciso PostgreSQL: sem `DATABASE_URL` a API usa o SQLite `backend/nimbus.db`.

### 1. API (porta 8001)

```bash
cd backend
python -m venv .venv
# Windows (PowerShell): .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt

# Opcional: crie backend/.env a partir de backend/.env.example para sobrescrever padrões
DEMO_MODE=true uvicorn app.main:app --reload --port 8001
```

Documentação interativa: http://localhost:8001/docs. `requirements-dev.txt` inclui as dependências de execução, pytest e ruff.

`DEMO_MODE=true` popula o banco com os dados de demonstração no boot. Sem ele, o banco começa vazio e o primeiro cadastro é criado normalmente (em SQLite, o primeiro usuário vira admin; ver [Decisões técnicas](#decisões-técnicas)).

### 2. Frontend (porta 5175)

```bash
cd frontend
npm ci
cp .env.example .env.local   # Windows (PowerShell): Copy-Item .env.example .env.local
npm run dev
```

`frontend/.env.local` define `VITE_API_URL=http://localhost:8001`. Abra http://localhost:5175 e clique em **Explorar a demonstração**, ou entre com o login de demonstração.

A porta 5175 é fixa (`strictPort`): se estiver ocupada, o Vite para em vez de trocar de porta. Por isso o `CORS_ORIGINS` padrão (`http://localhost:5175`) já libera o front local.

No PowerShell, em vez de `DEMO_MODE=true uvicorn ...`, defina a variável antes: `$env:DEMO_MODE = "true"; uvicorn app.main:app --reload --port 8001`.

## Variáveis de ambiente

### Backend

Lidas por `backend/app/config.py`, a partir do ambiente ou de `backend/.env`. Nomes em maiúsculas.

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./nimbus.db` | URL do banco. `postgres://` é convertido para `postgresql://` automaticamente |
| `JWT_SECRET` | `change-me-in-production` | Segredo de assinatura dos tokens. Fora do SQLite, a API não sobe com valor padrão, de exemplo ou com menos de 32 caracteres |
| `JWT_ALGORITHM` | `HS256` | Algoritmo do JWT |
| `ACCESS_TOKEN_MINUTES` | `480` | Validade do token de acesso |
| `CORS_ORIGINS` | `http://localhost:5175` | Origens do front, separadas por vírgula |
| `DEMO_MODE` | `false` | Modo demonstração: somente leitura, cadastro fechado e seed no boot |
| `FIRST_USER_ADMIN` | sim em SQLite; não nos demais | Se o primeiro cadastro da instalação vira admin |
| `LOGIN_RATE_LIMIT` | `10` | Tentativas de login por IP em cada janela |
| `LOGIN_RATE_WINDOW_SECONDS` | `60` | Tamanho da janela do login, em segundos |
| `REGISTER_RATE_LIMIT` | `5` | Cadastros por IP em cada janela |
| `REGISTER_RATE_WINDOW_SECONDS` | `3600` | Tamanho da janela do cadastro, em segundos |
| `TRUSTED_PROXY_HOPS` | `0` | Proxies reversos confiáveis à frente da API. `0` ignora `X-Forwarded-For`; no Render use `1` |

A porta é definida no comando de execução (`uvicorn ... --port`), não por variável da aplicação. O Render e o `backend/Dockerfile` passam `$PORT` no comando.

### Frontend

| Variável | Obrigatória | Descrição |
|---|---|---|
| `VITE_API_URL` | Sim no build | URL pública da API. Sem ela, `npm run build` falha, para o site publicado não chamar o `localhost` de quem visita. Em desenvolvimento, o padrão é `http://localhost:8001` |

### Testes e e2e

| Variável | Onde | Descrição |
|---|---|---|
| `TEST_DATABASE_URL` | pytest (opcional) | Banco de teste. Aceita apenas host `localhost` ou `127.0.0.1` (ver [Testes](#testes)) |
| `E2E_PYTHON` | Playwright (opcional) | Caminho do Python que sobe a API no e2e. Padrão: `backend/.venv` e, se não existir, o Python do PATH |

Nunca faça commit de `.env` ou `.env.local` com valores reais. Os arquivos `.env.example` documentam os nomes e os valores de desenvolvimento.

## Testes

### Backend

```bash
cd backend
python -m pytest     # 85 testes, em SQLite em memória
ruff check .         # lint
```

Por padrão a suíte roda em SQLite em memória, sem configuração.

**Postgres (opcional).** Para rodar a mesma suíte no Postgres, defina `TEST_DATABASE_URL`:

```bash
TEST_DATABASE_URL=postgresql://usuario:senha@localhost:5432/nimbus_teste python -m pytest
```

> **Atenção:** a suíte apaga e recria todas as tabelas a cada teste. Use somente um banco **local e descartável**. A conftest recusa hosts que não sejam `localhost` ou `127.0.0.1`, mas essa checagem não substitui escolher o banco certo. Nunca aponte para o banco de produção ou de desenvolvimento que você quer manter.

### Frontend

```bash
cd frontend
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # 140 testes unitários e de componente (Vitest + Testing Library)
npm run build       # exige VITE_API_URL (veja acima)
```

### End-to-end (Playwright)

Os 10 testes e2e (`frontend/e2e/`) cobrem a jornada principal, acessibilidade com axe nas telas públicas e na área autenticada (temas claro e escuro), o layout em 375 px e, em 320 px, o foco por teclado sem ficar sob as barras fixas e as barras não fixas em tela muito baixa.

```bash
cd frontend
npx playwright install chromium   # uma vez por máquina
npm run e2e
```

O Playwright sobe duas coisas sozinho: a API na porta **8001**, com um SQLite temporário fora do repositório e `DEMO_MODE=true`, e o build do front servido na porta **5175**. As duas portas precisam estar livres; porta ocupada é erro, para nunca testar um servidor de outra origem.

`npm run e2e:capturas` regenera as imagens de `docs/`, sobrescrevendo os arquivos existentes. Só rode quando quiser atualizar as capturas.

### Integração contínua

O workflow `.github/workflows/ci.yml` roda em cada push na `main` e em cada pull request:

- **Backend:** `ruff check` e pytest em SQLite
- **Backend em Postgres:** pytest no Postgres 17 e um smoke test da API semeada (endpoints de métricas e de usuários)
- **Frontend:** lint, typecheck, testes e build
- **Auditoria:** `pip-audit` no backend e `npm audit` no frontend
- **E2E:** Playwright, com traces e capturas enviados como artefato em caso de falha

Dependências são atualizadas semanalmente pelo Dependabot (`.github/dependabot.yml`).

## Modo demo

Com `DEMO_MODE=true` a API vira uma demonstração pública. O comportamento é imposto **no backend**, não só na interface:

- **Cadastro fechado:** `POST /api/auth/register` responde `403`. `GET /api/meta` informa `demo_mode: true` e `registration_open: false` para o front.
- **Somente leitura:** `PATCH` e `DELETE` em `/api/users/{id}` respondem `403`. As leituras continuam disponíveis.
- **Seed no boot:** se o banco estiver vazio ou com dados antigos, a API recria a demonstração: 320 clientes fictícios e a conta `demo@nimbus.dev`. A regeneração acontece quando a assinatura mais recente tem mais de 7 dias, quando a conta demo não está como admin ativa com a senha padrão, ou quando há outro admin.
- **Aborta com contas externas:** se o banco tiver contas que não seguem o padrão do seed, o boot é interrompido com erro e **nada é apagado**. Use um banco novo, ou recrie a demonstração de forma explícita (ver abaixo).

Para recriar a demonstração manualmente:

```bash
cd backend
python -m app.seed            # somente SQLite
python -m app.seed --force    # outros bancos
```

> **Atenção:** o seed **apaga todos os usuários e assinaturas** do banco. Fora do SQLite, `--force` é obrigatório. Não rode contra um banco com dados reais.

Os testes de comportamento do modo demo estão em `backend/tests/test_demo_mode.py`.

## Deploy

A produção usa três serviços: **Neon** (PostgreSQL), **Render** (API) e **Vercel** (front).

### 1. Neon (banco)

Crie um projeto e copie a connection string com `sslmode=require`. Ela vai em `DATABASE_URL` no Render. As tabelas são criadas pela API no boot (`create_all`). Para provisionar à mão, use `database/001_schema.sql`. O `database/002_reports.sql` contém consultas de conferência dos números do dashboard, não é schema.

```
postgresql://usuario:senha@host.neon.tech/nimbus?sslmode=require
```

### 2. Render (API)

O `render.yaml` na raiz é um Blueprint com `rootDir: backend`, `startCommand` com `uvicorn app.main:app --host 0.0.0.0 --port $PORT` e health check em `/health`. Preencha as variáveis marcadas como `sync: false`:

- `DATABASE_URL`: a URL do Neon
- `CORS_ORIGINS`: a URL pública do front na Vercel, sem barra no final: [nimbus-saas-dashboard.vercel.app](https://nimbus-saas-dashboard.vercel.app)

`JWT_SECRET` é gerado pelo Render. O Blueprint fixa `DEMO_MODE=true` e `TRUSTED_PROXY_HOPS=1`. Para uma instalação sem demonstração, altere `DEMO_MODE` para `false` e revise `FIRST_USER_ADMIN`.

O plano gratuito do Render hiberna o serviço quando fica ocioso. Por isso o front mostra um aviso de "acordando o servidor" (`ColdStartNotice`) enquanto a primeira resposta não chega.

### 3. Vercel (front)

Importe o repositório com **Root Directory** em `frontend/`. Defina a variável:

- `VITE_API_URL`: a URL pública da API no Render: [nimbus-api-lsf6.onrender.com](https://nimbus-api-lsf6.onrender.com)

O `frontend/vercel.json` faz o fallback de SPA para `index.html` e envia os cabeçalhos de segurança: Content-Security-Policy restrita, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`.

Depois do primeiro deploy, confirme que a URL do Vercel está em `CORS_ORIGINS` no Render.

## Decisões técnicas

| Decisão | Motivo | Trade-off |
|---|---|---|
| **Modo demo imposto no backend** | Esconder botões no front não protege a API. Cadastro e alteração são recusados pelo servidor | A demonstração depende de seed no boot, que sobrescreve dados antigos. Por isso o boot aborta ao encontrar contas externas, em vez de apagar |
| **SQLite em desenvolvimento, PostgreSQL em produção** | Sobe em segundos, sem servidor. Os testes rodam sem configuração e o CI também roda no Postgres | Duas bases para manter. Por isso a suíte roda nos dois, e o CI faz smoke test no Postgres |
| **Sem Alembic: tabelas criadas com `create_all`** | Menos peças no deploy e no início do projeto | `create_all` cria tabelas que faltam, mas **não altera** tabelas existentes. Mudanças de schema exigem migração manual |
| **JWT com segredo obrigatório fora do SQLite** | Uma API pública com segredo padrão permite forjar tokens | A API se recusa a subir sem um segredo forte. Quem faz deploy precisa definir `JWT_SECRET` |
| **Token em `localStorage`** (`frontend/src/lib/api.ts`) | Simples de integrar com uma SPA e uma API em origens diferentes | Um script injetado na página teria acesso ao token. Mitigado pela CSP restritiva no Vercel; um cookie `httpOnly` seria mais seguro, mas exige mesma origem ou configuração de cookies entre sites |
| **Rate limit em memória, por IP** | Sem Redis nem serviço extra, e suficiente para uma instância | Os contadores zeram a cada reinício e não são compartilhados entre instâncias. `TRUSTED_PROXY_HOPS` define de qual proxy confiar no IP real |
| **Primeiro cadastro vira admin só em SQLite** (`FIRST_USER_ADMIN`) | Em desenvolvimento facilita o primeiro acesso. Em produção, quem chega primeiro não deve virar admin | Quem quiser um admin no Postgres precisa promover a conta explicitamente ou habilitar a variável |
| **Senha limitada a 72 bytes** (`RegisterIn`) | O bcrypt ignora o que passa disso; recusar é melhor que truncar em silêncio | Senhas muito longas são rejeitadas, e acentos contam em dobro |
| **Auditoria de dependências no CI, não local** (DEC-0003) | `pip-audit` roda em um ambiente limpo e reproduzível | Um desenvolvedor só vê as vulnerabilidades depois do push |
| **Tabela equivalente para cada gráfico** | Acessibilidade: o dado não depende só de cor ou de hover | Mais conteúdo na tela |

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
