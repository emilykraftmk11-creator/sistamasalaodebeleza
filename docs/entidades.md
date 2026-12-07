# Entidades do sistema

O sistema será composto pelas seguintes entidades, responsáveis por representar e organizar as principais informações e operações do salão de beleza.
# Cliente
Representa as pessoas que utilizam os serviços oferecidos pelo salão. Armazena informações pessoais e de contato, como nome, telefone e e-mail. Um cliente poderá possuir diversos agendamentos ao longo do tempo.
# Funcionário
Representa os profissionais que trabalham no salão de beleza. Armazena informações como nome, telefone, e-mail, cargo e situação cadastral. Cada funcionário poderá possuir uma ou mais especialidades e será responsável pela realização de diferentes serviços, conforme sua área de atuação.
# Especialidade
Representa as áreas de atuação dos funcionários, como manicure, pedicure, cabeleireiro, maquiador e massagista. Cada funcionário poderá possuir uma ou mais especialidades, e uma mesma especialidade poderá estar associada a vários funcionários.
# Categoria
Representa os grupos utilizados para organizar os serviços oferecidos pelo salão, como manicure, pedicure, serviços capilares, maquiagem, penteados e massagens. Cada categoria poderá reunir diversos serviços.
# Serviço
Representa os procedimentos de beleza oferecidos pelo estabelecimento. Armazena informações como nome, descrição, duração estimada e preço. Cada serviço estará associado a uma categoria e poderá ser realizado por diferentes funcionários, desde que possuam a especialidade necessária.
# Agendamento
Representa a reserva de horário realizada por um cliente no salão. Armazena informações como data, horário, situação e observações. Cada agendamento estará associado a um cliente e poderá conter um ou mais serviços, inclusive serviços realizados por profissionais diferentes.
# ItemAgendamento
Representa cada serviço incluído em um agendamento. Essa entidade permite relacionar os serviços desejados com os respectivos funcionários responsáveis, armazenando informações como horário de início, horário de término previsto e situação do serviço. Um agendamento poderá possuir vários itens de agendamento.
#  Atendimento
Representa a execução dos serviços previamente agendados. Armazena informações como data de realização, situação e observações sobre os procedimentos realizados. Cada atendimento estará relacionado a um agendamento, permitindo registrar a conclusão dos serviços solicitados e consultar posteriormente o histórico dos clientes.

# Regras de negócio
Todo agendamento deverá estar associado a um cliente.
Um agendamento deverá possuir pelo menos um serviço.
Um serviço poderá ser realizado por diferentes funcionários, desde que possuam a especialidade necessária.
Um funcionário poderá possuir várias especialidades.
Um agendamento poderá conter serviços realizados por funcionários diferentes.
Um funcionário não poderá possuir dois agendamentos com horários conflitantes.
O sistema deverá verificar a disponibilidade dos funcionários antes de confirmar um agendamento.
A duração prevista de cada item do agendamento deverá considerar a duração estimada do serviço correspondente.
Um atendimento deverá estar relacionado a um agendamento existente.
Após a realização dos serviços, o atendimento poderá ser registrado como concluído.
O sistema deverá manter o histórico de agendamentos e atendimentos dos clientes, permitindo consultas posteriores.
Funcionários inativos não poderão ser selecionados para novos agendamentos.
