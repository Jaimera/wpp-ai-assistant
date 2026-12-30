# Spec Delta

## Purpose

Permitir que o responsável confira o conteúdo e o histórico do portfólio antes de divulgar o projeto, preservando credenciais e dados reais de clientes.

## ADDED Requirements

### Requirement: Delimitar o material da revisão

O procedimento SHALL identificar a fase da revisão, os arquivos candidatos e, antes do primeiro push público, as referências e o histórico que serão enviados. O resultado SHALL indicar o que foi examinado e o que ficou fora do escopo.

#### Scenario: S01 — Primeiro commit sem histórico

- **GIVEN** um repositório sem commits e uma seleção de arquivos para a demonstração
- **WHEN** o responsável solicita a revisão antes do primeiro commit
- **THEN** o procedimento identifica a seleção e informa que ainda não existe histórico
- **AND** deixa a revisão anterior ao push pendente

#### Scenario: S02 — Conteúdo selecionado difere da cópia local

- **GIVEN** um arquivo preparado para commit com uma versão diferente no diretório de trabalho
- **WHEN** o procedimento examina o conteúdo candidato ao commit
- **THEN** considera a versão preparada e distingue as alterações locais que ficaram fora da seleção

#### Scenario: S03 — Histórico de várias referências

- **WHEN** o responsável seleciona mais de uma referência para o primeiro push
- **THEN** a revisão abrange os commits alcançáveis por cada referência selecionada, inclusive versões anteriores de arquivos removidos

### Requirement: Manter credenciais fora do Git

A revisão SHALL sinalizar credenciais presentes no material candidato ou no histórico selecionado. Exemplos de configuração SHALL usar valores fictícios ou vazios. Um arquivo já rastreado SHALL permanecer no escopo mesmo quando corresponder a uma regra de exclusão.

#### Scenario: S04 — Configuração de demonstração

- **GIVEN** um arquivo de exemplo com nomes de variáveis e valores vazios ou fictícios e um arquivo local de segredos fora da seleção
- **WHEN** o responsável revisa a configuração
- **THEN** os nomes das variáveis por si só não constituem achado e o arquivo local fica fora do material de publicação

#### Scenario: S05 — Credencial em arquivo rastreado

- **WHEN** uma credencial de teste representativa de OpenAI, banco, servidor ou Meta aparece em um arquivo rastreado que agora corresponde a uma regra de exclusão
- **THEN** a revisão aponta o arquivo e a categoria do achado e mantém a publicação pendente

#### Scenario: S06 — Credencial removida da versão atual

- **WHEN** uma versão anterior alcançável pelo push contém uma credencial de teste ausente da versão atual
- **THEN** a revisão identifica a versão afetada e mantém a publicação pendente

### Requirement: Usar exemplos sintéticos

A demonstração SHALL usar exemplos sintéticos. A revisão SHALL permitir ao responsável verificar a origem e o conteúdo dos exemplos e marcar como pendente material com dados reais de clientes ou origem incerta.

#### Scenario: S07 — Demonstração representativa

- **GIVEN** exemplos sintéticos em documentação, requisições HTTP, planilha e SQL
- **WHEN** o responsável verifica o conteúdo e escolhe a demonstração
- **THEN** pode registrar que a demonstração é representativa e que os exemplos revisados são sintéticos

#### Scenario: S08 — Dados de cliente em artefato

- **WHEN** a revisão identifica uma conversa de cliente ou um identificador pessoal em um log, planilha, exemplo HTTP ou registro SQL candidato à publicação
- **THEN** o material fica pendente de substituição por um exemplo sintético
- **AND** a evidência indica a localização sem reproduzir os dados

#### Scenario: S09 — Origem incerta

- **WHEN** o responsável não consegue confirmar a origem de uma conversa de exemplo
- **THEN** a revisão mantém o item pendente mesmo que a verificação automática não tenha apontado ocorrências

### Requirement: Proteger a evidência da revisão

O resultado SHALL identificar o escopo, a fase, a situação da revisão e a localização dos achados ou lacunas sem expor valores sensíveis ou trechos de conversas nos relatórios, mensagens de erro e logs.

#### Scenario: S10 — Diagnóstico sem conteúdo sensível

- **WHEN** a inspeção encontra um valor de teste sensível ou falha ao processar um arquivo que o contém
- **THEN** a saída permite localizar o arquivo e a versão aplicável sem reproduzir o valor ou o trecho que o contém

### Requirement: Tratar falhas e alterações de escopo

A revisão SHALL permanecer incompleta enquanto houver material inacessível, histórico indisponível ou achado por resolver. Uma mudança no conteúdo ou nas referências selecionadas SHALL exigir nova conferência do escopo afetado.

#### Scenario: S11 — Arquivo ou histórico indisponível

- **WHEN** uma planilha não pode ser aberta ou parte do histórico selecionado não está disponível
- **THEN** a revisão informa a lacuna e não apresenta o conjunto como revisado

#### Scenario: S12 — Recuperação após correção

- **GIVEN** uma revisão com achados ou lacunas
- **WHEN** o responsável corrige o material ou recupera o acesso e repete a revisão
- **THEN** o resultado reflete o conteúdo atual e só encerra a pendência se a nova inspeção cobrir o item e as versões relevantes

#### Scenario: S13 — Alteração após a conferência

- **WHEN** o responsável altera um arquivo selecionado ou inclui uma nova referência após a revisão
- **THEN** a evidência anterior não cobre o novo conjunto e a conferência correspondente fica pendente

### Requirement: Preservar a decisão pessoal de publicar

A revisão SHALL distinguir a verificação técnica da conferência pessoal. O responsável MUST escolher uma demonstração representativa antes do primeiro commit e revisar pessoalmente o conteúdo e o histórico antes do primeiro push público.

#### Scenario: S14 — Verificação técnica concluída

- **WHEN** a inspeção termina sem achados e o responsável ainda não concluiu a conferência pessoal
- **THEN** o resultado indica que a revisão pessoal está pendente

#### Scenario: S15 — Revisão completa antes do primeiro push

- **GIVEN** o conteúdo e o histórico selecionados foram examinados sem pendências
- **WHEN** o responsável confirma a conferência pessoal desse conjunto
- **THEN** o procedimento registra a revisão como concluída para o escopo examinado
- **AND** deixa a decisão de publicar com o responsável, sem executar commit ou push
