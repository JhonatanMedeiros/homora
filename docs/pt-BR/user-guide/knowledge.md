---
description: 'Registre o que resolveu um incidente, guarde procedimentos reutilizáveis e encontre-os quando a falha voltar.'
---

# Conhecimento e procedimentos

**Conhecimento** guarda o que você aprendeu com os incidentes: o que os resolveu e os procedimentos que quer seguir na
próxima vez. Funciona offline e não exige agente de IA, conexão Proxmox nem agente de descoberta. É privado: nunca
aparece na página pública de status, em notificações ou nos logs.

Nada aqui executa comandos ou altera sua infraestrutura. Um procedimento é texto e uma lista que você marca à mão.

![A biblioteca de runbooks](../../screenshots/knowledge.png)

## Registrar uma solução

1. Abra o incidente: use **Conhecimento** (ou **Soluções anteriores**) na linha do incidente, nos detalhes do serviço ou
   em **Alertas**. **Voltar** leva você de volta ao ponto de partida.
2. Com o incidente resolvido, escolha **Registrar solução**.
3. Escolha uma causa e escreva a solução. Diagnóstico e prevenção são opcionais. Markdown funciona; HTML puro e imagens
   remotas não são exibidos.

A recuperação não prova que uma correção funcionou, então registre o que você realmente fez e observou. Não cole
senhas, tokens ou chaves: textos que claramente parecem credenciais são recusados, mas essa verificação não encontra
todo segredo.

**Conhecimento → Memória** lista as soluções registradas, com busca e filtros por monitor, causa e período, e os
incidentes resolvidos que ainda não têm solução.

Uma solução permanece quando o incidente ou o monitor é removido, marcada como **Origem removida**. Um monitor novo com o mesmo
nome nunca é confundido com o antigo.

## Ver o que aconteceu antes

No incidente, **Incidentes passados semelhantes** mostra até cinco incidentes documentados anteriores e os fatos registrados
em comum:

- o mesmo monitor;
- o mesmo tipo de falha ou código HTTP;
- o mesmo host (o vínculo "executa em" do card ou o nome de host verificado);
- uma dependência compartilhada.

Uma correspondência é uma pista, não um diagnóstico. Incidentes anteriores à atualização para esta versão não
registraram host nem dependências, então só correspondem pelo monitor.

## Escrever e seguir procedimentos

**Conhecimento → Biblioteca** guarda os procedimentos. Cada um tem título, objetivo, quando se aplica, instruções e uma
lista de etapas, e pode ser vinculado a serviços e sondas. Cada alteração salva do texto é uma nova revisão, listada no
histórico. **Copiar link interno** gera um link `runbook:` para colar em outro procedimento.

**Transformar em procedimento**, numa solução, cria um rascunho com as partes que você escolher. Você revisa antes de
salvar.

No incidente, o Homora sugere procedimentos vinculados àquele monitor e procedimentos que ajudaram em um incidente
comparável. **Iniciar lista** abre uma execução:

- marcações e anotações são salvas enquanto você trabalha, então dá para sair e **Retomar** depois de recarregar ou em
  outro aparelho;
- a execução mantém o texto com que começou, mesmo que o procedimento mude;
- encerre como ajudou, não ajudou, inconclusivo ou abandonado. Encerrar não resolve o incidente.

**Arquivar** tira um procedimento da biblioteca e das sugestões e mantém o histórico. Um procedimento só pode ser
excluído quando nenhuma execução e nenhum outro procedimento o referencia; uma execução encerrada pode ser excluída
antes.

## Indicadores e atividade

**Indicadores** cobre os últimos 7, 30 ou 90 dias, pelo momento da recuperação: quantos incidentes resolvidos têm
solução, falhas que se repetiram, execuções e seus resultados, a duração média dos incidentes automáticos com e sem
execução, e procedimentos sem revisão há 180 dias. A comparação de duração é uma correlação, não uma medida do que um
procedimento economiza.

**Atividade** lista execuções em andamento e encerradas, e soluções e revisões escritas recentemente.

## Excluir

Excluir uma solução remove o texto do Conhecimento, da busca e dos indicadores. Não remove cópias salvas em outros
lugares: procedimentos criados a partir dela, arquivos exportados, backups e propostas de agentes. Nenhuma dessas ações
altera o incidente.

## Compartilhar procedimentos entre instalações

Ative **Incluir procedimentos** ao exportar a configuração; veja
[Importar, exportar e backup](import-export-backup.md#procedimentos). Soluções, execuções e histórico só acompanham um
backup completo.

## Agentes

Um agente não vê nada aqui sem a permissão `knowledge:read` e só pode propor procedimentos, que você aprova um a um.
Veja [Agentes de IA e MCP](agents-and-mcp.md#conhecimento-e-procedimentos).
