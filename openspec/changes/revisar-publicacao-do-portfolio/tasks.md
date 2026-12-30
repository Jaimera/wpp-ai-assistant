# Tasks

As dependências indicam a ordem de execução futura. O desenvolvedor e o QA podem iniciar 1.1 e 2.1 em paralelo. Cada agente mantém seus próprios testes e evidências. Usar apenas dados fictícios e repositórios descartáveis. A conferência real do portfólio permanece com o responsável.

## 1. Desenvolvedor — delimitação e evidência

- [ ] 1.1 Definir o contrato local de revisão com fase, seleção, referências, cobertura, pendências e confirmação pessoal. Sem dependências. Verificar com exemplos documentados de revisão técnica concluída, revisão incompleta e conferência pessoal concluída.
- [ ] 1.2 Implementar a identificação do conteúdo selecionado e do histórico alcançável. Depende de 1.1. Documentar a diferença entre staging e cópia local e testar S01 a S03 com histórico vazio, alterações locais e múltiplas referências.
- [ ] 1.3 Implementar a saída segura de resultados e erros. Depende de 1.1. Documentar os campos permitidos e testar S10 com marcadores fictícios ausentes de relatórios, logs e mensagens de erro.

## 2. QA — cenários independentes de escopo

- [ ] 2.1 Preparar fixtures temporárias e resultados esperados para S01 a S03 e S10 a S13 a partir da especificação. Sem dependências. Conferir os arquivos e commits esperados por inspeção independente, incluindo um arquivo removido e uma referência fora do push.
- [ ] 2.2 Executar S01 a S03 e S10 contra o procedimento local. Depende de 2.1, 1.2 e 1.3. Comparar a cobertura com as fixtures e verificar que a saída não contém os marcadores de teste.

## 3. Desenvolvedor — conteúdo e recuperação

- [ ] 3.1 Implementar a conferência de credenciais no material selecionado e nas versões alcançáveis. Depende de 1.2 e 1.3. Documentar o tratamento de arquivos ignorados e rastreados e testar S04 a S06 com valores artificiais.
- [ ] 3.2 Documentar e integrar a revisão manual de exemplos, artefatos e rotas locais. Depende de 1.2 e 1.3. Exercitar S07 a S09 com planilha, SQL, HTTP e log sintéticos, incluindo origem incerta.
- [ ] 3.3 Implementar o tratamento de falhas, a repetição da revisão e a invalidação do escopo alterado. Depende de 1.2 e 1.3. Documentar a recuperação e testar S11 a S13 com arquivo ilegível, histórico incompleto e seleção alterada.
- [ ] 3.4 Distinguir conclusão técnica, escolha da demonstração e conferência pessoal. Depende de 3.1 a 3.3. Documentar as duas fases e verificar S14 e S15 sem executar commit ou push pelo procedimento.

## 4. QA — validação independente de conteúdo e recuperação

- [ ] 4.1 Preparar casos positivos e negativos para S04 a S09 e S14 a S15. Sem dependências. Conferir que cada fixture tem origem conhecida, resultado esperado e valores fictícios, incluindo um exemplo de configuração sem segredo.
- [ ] 4.2 Verificar S04 a S09 com as fixtures de 4.1. Depende de 3.1 e 3.2. Comparar achados e pendências com os resultados esperados e conferir que uma conversa de origem incerta exige revisão humana.
- [ ] 4.3 Exercitar S11 a S13. Depende de 2.1 e 3.3. Confirmar que a revisão permanece incompleta até recuperar o acesso ou corrigir o material, inclusive no caso de uma credencial ainda presente no histórico.
- [ ] 4.4 Verificar S14 e S15. Depende de 4.1 e 3.4. Conferir que o resultado técnico não substitui a confirmação pessoal e que o procedimento não altera referências nem publica conteúdo.

## 5. QA — aceitação integrada

- [ ] 5.1 Reproduzir as duas fases em um repositório descartável, simulando a transição com um commit de fixture criado pelo QA. Depende de 2.2 e 4.2 a 4.4. Entregar uma matriz S01 a S15 com resultado observado, evidência sem valores sensíveis e divergências. Aceitar somente se todos os cenários forem atendidos e a revisão deixar a publicação sob controle do responsável.
