# Radiologia — proposta de regras para o piloto

A prévia demonstra a navegação com dados fictícios. O piloto funcional reutiliza os serviços de presença, registro, aprovação e acompanhamento, além das permissões por instituição e vínculo. A API separa os cursos em espaços de dados independentes no mesmo banco. O tema laranja identifica a interface de Radiologia.

| Perfil | Regra proposta |
| --- | --- |
| Estudante | Vê somente os próprios vínculos, registra a atividade de uma sessão em que esteve presente, envia para revisão e corrige um lançamento devolvido. |
| Supervisão | Vê somente os grupos sob sua responsabilidade, lança a chamada e aprova ou devolve atividades com motivo. A aprovação guarda responsável, horário, versão e conteúdo aprovado. |
| Coordenação | Organiza turmas, campos, grupos e vínculos. Consulta as horas aprovadas e pendências por estudante, disciplina e grupo dentro da instituição. |

## Horas e histórico

Para o piloto, a proposta é contabilizar somente atividades com presença e aprovação vigente, reaproveitando a proteção contra sobreposição de horários. Uma devolução permite corrigir o lançamento em questão. Se uma aprovação for reaberta, a versão antiga permanece no histórico e sai da soma até que haja uma nova aprovação.

Separar o encerramento de um vínculo da conclusão da disciplina. Na proposta de fechamento do vínculo, exigir pelo menos um registro aprovado e nenhum rascunho, envio ou devolução pendente. Ao fechar, preservar total, último dia, versões aprovadas e identificação de quem confirmou. Implementar o fechamento de Radiologia após confirmar quem pode praticar esse ato e quais dados precisam constar.

## Perguntas para a escola

1. Podem enviar uma ficha de frequência e uma ficha de avaliação em branco? Quais campos e assinaturas são indispensáveis?
2. Quem registra a presença, quem valida a atividade e quem fecha a ficha? A mesma pessoa pode exercer essas funções? O que a unidade entende por validação do CRTR e que evidência espera do sistema?
3. A ficha fecha por campo, grupo ou disciplina? Como somar horas em uma transferência? A carga mínima é exigida para fechar a ficha ou para concluir a disciplina?
4. Como a unidade trata falta, reposição e correção após fechamento? Existe avaliação separada da frequência?

## Primeira entrega funcional

Conectar os perfis ao login real e criar um cenário fictício de Radiologia com turma, grupo, responsável e estudante. Validar o percurso chamada → envio → revisão → horas na coordenação. Conferir que outro grupo ou curso não ganha acesso por alterar filtros ou URLs. Usar os retornos da escola para finalizar fechamento, campos de registro profissional e avaliação.

## Rodar o piloto local

Na raiz da branch, instale as dependências, execute `npm run db:generate` e inicie `npm run radiologia:dev`. Em outro terminal, inicie o frontend com `npm --prefix web run dev -- --mode piloto --port 5174` e abra `http://127.0.0.1:5174/`.

A API usa a porta 3004 e cria um banco PGlite em memória na porta 55444. Ao reiniciar, os dados voltam ao cenário inicial, com uma sessão de hoje pronta para chamada e sem presença lançada. Use somente as contas fictícias abaixo, todas com a senha `RadiologiaDemo2026!`.

| Perfil | E-mail |
| --- | --- |
| Coordenação | coord.radiologia@example.test |
| Supervisão | supervisao.radiologia@example.test |
| Estudante | estudante.radiologia@example.test |

1. Como supervisão, abra **Cronograma**, escolha a sessão do grupo RAD-GRUPO-01, marque a estudante como presente e salve.
2. Como estudante, abra a mesma sessão, clique em **Registrar atividades**, descreva a atividade simulada e escolha **Salvar e enviar**.
3. Como supervisão, abra **Registros**, selecione **Enviados** e aprove a atividade.
4. Como coordenação, abra **Acompanhamento**. A ficha da estudante deve exibir **4h aprovadas**. Abra **Ver ficha** para conferir autora, versão e conteúdo aprovados.

`npm run radiologia:check` executa esse percurso pela API com autenticação, verifica a recusa de chamada a outra supervisora e compara o total antes e depois da aprovação. Fechamento definitivo e avaliação ficam fora deste piloto. A API local não usa o Supabase.

## Isolamento no banco compartilhado

Cada curso funciona como um espaço separado da escola, com seu próprio identificador de instituição no banco. Turmas, usuários, grupos e fichas continuam protegidos pelo escopo e pelas chaves de instituição existentes. A migration adiciona o curso ao espaço e classifica os espaços existentes como Enfermagem. Nesta versão, cada e-mail pertence a um único espaço e a coordenação acessa somente o curso da própria conta.

Na página inicial, escolha Enfermagem ou Radiologia antes de entrar. A API resolve o curso pela rota e confere o vínculo da conta no banco no login e em cada requisição autenticada. Convites e recuperação de senha também validam o curso. Em hospedagem, o proxy deve encaminhar os dois cursos à mesma API, retirando apenas o prefixo /api.

O piloto local cria os dois cursos no mesmo banco descartável. Para entrar em Enfermagem, use os mesmos endereços fictícios da tabela com enfermagem no lugar de radiologia e a mesma senha. O teste verifica login e token no curso errado, leitura por IDs reais do outro curso, alterações de presença e aprovação cruzadas, além da listagem de acompanhamento.
