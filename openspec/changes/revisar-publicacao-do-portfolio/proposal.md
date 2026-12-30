# Proposal

## Why

A primeira publicação do portfólio pode expor credenciais ou dados de clientes em exemplos, artefatos ou versões anteriores dos arquivos. A capacidade C20 atende ao requisito R20 ao tornar verificável a revisão pessoal da demonstração e do histórico antes da publicação.

## What Changes

- Definir uma revisão local dos arquivos candidatos ao primeiro commit, com exemplos sintéticos e uma demonstração representativa escolhida pelo responsável.
- Identificar o conteúdo e o histórico que seriam publicados. Distinguir um escopo revisado de uma revisão incompleta ou com achados.
- Especificar como corrigir e reinspecionar o material após uma falha, sem registrar valores sensíveis nas evidências.
- Separar a verificação técnica da decisão pessoal de publicar. A revisão não executa commit nem push.

## Capabilities

### New Capabilities

- `revisao-de-publicacao` — verificar a adequação do conteúdo e do histórico do portfólio à divulgação pública.

### Modified Capabilities

Nenhuma. O projeto ainda não tem especificações de referência.

## Impact

A mudança futura abrange o procedimento local de revisão, suas evidências e os testes com repositórios descartáveis. O escopo inclui documentação, configuração, exemplos HTTP, planilhas, SQL, logs e demais materiais candidatos à publicação. Ficam fora do escopo a aplicação de agendamento, as integrações externas, a configuração de produção, a publicação automática e a alteração do histórico real.
