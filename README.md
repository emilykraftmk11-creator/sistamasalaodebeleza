# BeautyManager

Sistema web para gerenciamento dos serviços de um salão de beleza: clientes, equipe, especialidades, categorias, serviços, agendamentos e atendimentos. O sistema não inclui venda de produtos.

## Tecnologias

- **Frontend:** Next.js, React, TypeScript e Tailwind CSS.
- **Backend:** Python, Flask, SQLAlchemy, Flask-Migrate, Flask-JWT-Extended e Flask-Smorest.
- **Banco de dados:** PostgreSQL.
- **Ambiente e dependências do backend:** uv.

## Organização

```text
backend/
  migrations/                 Migrações do banco
  src/beautymanager/
    models/                   Entidades e mapeamentos SQLAlchemy
    services/                 Regras de negócio
    routes/                   API REST
  tests/                      Testes dos fluxos principais
docs/                         Minimundo, entidades e arquitetura
frontend/
  app/                        Aplicação Next.js
  components/                 Interface do sistema
  lib/                        Cliente da API
```

## Executar localmente

### 1. Preparar o PostgreSQL e o backend

Crie um banco PostgreSQL local chamado `beautymanager`. No PowerShell:

```powershell
cd backend
uv sync --locked
$env:DATABASE_URL = "postgresql+psycopg://<usuario>:<senha>@localhost:5432/beautymanager"
$env:JWT_SECRET_KEY = "<segredo-aleatorio-com-pelo-menos-32-caracteres>"
$env:FRONTEND_ORIGIN = "http://localhost:3000"
uv run flask --app beautymanager:create_app db upgrade
uv run flask --app beautymanager:create_app run --debug
```

Substitua as credenciais e o segredo pelos valores locais. Mantenha esse terminal aberto; a API ficará disponível em `http://127.0.0.1:5000`. O endpoint `http://127.0.0.1:5000/` confirma que a API está ativa.

### 2. Iniciar o frontend

Em outro terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Abra `http://localhost:3000`. Na primeira abertura, cadastre o primeiro funcionário; depois, entre com o e-mail e a senha dessa conta. Os próximos funcionários podem ser cadastrados na página **Funcionários**. Todos os funcionários ativos autenticados possuem as mesmas permissões.

Para apontar o frontend a outra URL da API, configure `NEXT_PUBLIC_API_URL` conforme [frontend/.env.example](./frontend/.env.example). Os valores de configuração ilustrativos estão em [backend/.env.example](./backend/.env.example); o backend lê as variáveis do ambiente e não carrega arquivos `.env` automaticamente.

## Testes

Com as dependências do backend instaladas:

```powershell
cd backend
uv run --locked python -m unittest discover -s tests -v
```

Verificações do frontend:

```powershell
cd frontend
npm run lint
npm run build
```

## Dados de demonstração

O banco Neon foi preenchido com dados coerentes para apresentação:

- 6 clientes
- 7 profissionais ativos
- 6 especialidades
- 6 categorias
- 10 serviços
- 5 agendamentos confirmados
- 3 atendimentos concluídos
- Histórico de atendimentos disponível

## Screenshots locais

As imagens da execução local ficam disponíveis em [`docs/screenshots`](./docs/screenshots).

- [`01-visao-geral.png`](./docs/screenshots/01-visao-geral.png): painel principal.
- [`02-funcionarios.png`](./docs/screenshots/02-funcionarios.png): equipe cadastrada.
- [`03-clientes.png`](./docs/screenshots/03-clientes.png): clientes cadastrados.
- [`04-agendamentos.png`](./docs/screenshots/04-agendamentos.png): agenda de serviços.
- [`05-atendimentos.png`](./docs/screenshots/05-atendimentos.png): atendimentos em andamento ou concluídos.
- [`06-historico.png`](./docs/screenshots/06-historico.png): histórico de atendimentos.
- [`07-especialidades.png`](./docs/screenshots/07-especialidades.png): especialidades profissionais.
- [`08-categorias.png`](./docs/screenshots/08-categorias.png): categorias do catálogo.
- [`09-servicos.png`](./docs/screenshots/09-servicos.png): serviços, duração e preço.

## Equipe

| Integrante | Responsabilidade |
|---|---|
| Emily Miranda Kraft | Criação e configuração do banco de dados PostgreSQL; cadastro dos dados do sistema, incluindo profissionais, serviços e demais registros. |
| Leda Victoria Domingues Bueno | Desenvolvimento do código juntamente com Yasmim Aparecida Oliveira Schiligoski e publicação do código-fonte no GitHub. |
| Yasmim Aparecida Oliveira Schiligoski | Desenvolvimento do código juntamente com Leda Victoria Domingues Bueno e implantação do frontend na Vercel. |

## Hospedagem

- Sistema hospedado na Vercel: https://sistamasalaodebeleza-awn3-kb9l7ul6a-emily-bfdf.vercel.app
- Repositório: https://github.com/emilykraftmk11-creator/sistamasalaodebeleza

## Demonstração

Conta fictícia criada para apresentação:

- E-mail: `emily@beautymanager.demo`
- Senha: consulte o responsável pela entrega antes de compartilhar a demonstração.
