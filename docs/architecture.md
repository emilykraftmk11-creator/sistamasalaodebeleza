# Arquitetura do sistema

## 1. Diretrizes de código

O código deverá ser organizado, legível e de fácil manutenção, utilizando nomes claros para classes, funções e variáveis. O desenvolvimento seguirá a separação de responsabilidades entre as partes do sistema.

## 2. Frontend

O frontend será desenvolvido utilizando React com Next.js e Tailwind CSS.
O Next.js será utilizado para estruturar a aplicação e facilitar o desenvolvimento das páginas. O Tailwind CSS será responsável pela estilização da interface.
O frontend permitirá o gerenciamento de clientes, funcionários, serviços, agendamentos e atendimentos.

## 3. Backend

O backend será desenvolvido utilizando Python com Flask, seguindo uma arquitetura dividida em três camadas:

- **Models:** responsáveis pelas classes que representam as entidades do sistema e seu mapeamento para o banco de dados, utilizando SQLAlchemy.
- **Services:** responsáveis pelas regras de negócio e operações do sistema.
- **Routes:** responsáveis pelas rotas da API REST, recebendo as requisições do frontend e encaminhando-as para os serviços.

Serão utilizadas bibliotecas como SQLAlchemy, Flask-Migrate, Flask-JWT-Extended e Flask-Smorest.
O gerenciamento do ambiente virtual e das dependências do backend será realizado com **uv**.

## 4. Banco de dados

Será utilizado o PostgreSQL para armazenar os dados de clientes, funcionários, especialidades, categorias, serviços, agendamentos, itens de agendamento e atendimentos.

## 5. Autenticação

A autenticação será realizada por meio de e-mail e senha, utilizando tokens JWT para controlar o acesso ao sistema.

## 6. Armazenamento de dados históricos

Os agendamentos serão organizados por ano. Os dados históricos poderão ser exportados e armazenados em outro banco de dados, mantendo no banco principal apenas os registros do ano atual.

## 7. Hospedagem e repositório

O código-fonte será disponibilizado em um repositório público no GitHub.
O frontend será hospedado na Vercel, enquanto o backend será hospedado em um serviço compatível com Python e Flask. O banco PostgreSQL também será hospedado em um serviço compatível com a aplicação.