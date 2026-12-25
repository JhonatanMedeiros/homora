import type { en } from '../english/impact.en';

export const ptBR: Record<keyof typeof en, string> = {
  'impact.for': 'A favor: {text}',
  'impact.against': 'Contra: {text}',
  'impact.openQuestion': 'Não se sabe: {text}',
  'impact.showCause': 'Mostrar causa possível',
  'impact.showCauseOf': 'Mostrar causa possível do incidente {id}',
  'impact.allEvidence': 'Todas as evidências',
  'impact.ownCause': 'Outras falhas podem decorrer desta (inferência).',
  'impact.failingNow': '{count} em falha agora',
  'impact.failingNow_one': '{count} em falha agora',
  'impact.failingNow_other': '{count} em falha agora',
  'impact.unconfirmed':
    '{count} falhas não confirmadas agora: suspensas ou sem verificação recente.',
  'impact.unconfirmed_one':
    '{count} falha não confirmada agora: suspensa ou sem verificação recente.',
  'impact.unconfirmed_other':
    '{count} falhas não confirmadas agora: suspensas ou sem verificação recente.',
  'impact.evidence': 'Evidências e o que foi afetado',
  'impact.title': 'Impacto das falhas',
  'impact.hint':
    'O que pode estar por trás das falhas, a partir do que você registrou e das referências de conectividade. Toda causa é uma inferência.',
  'impact.incidentTitle': 'Causas prováveis e impacto',
  'impact.failed': 'Não foi possível ler o impacto das falhas.',
  'impact.loading': 'Lendo o que está falhando',
  'impact.none': 'Nada está falhando agora.',
  'impact.noneConfirmed': 'Nenhuma falha está confirmada.',
  'impact.noCause': 'O que está registrado não aponta uma causa.',
  'impact.readOnly':
    'Isto só lê o que foi registrado. Nenhum alerta, incidente ou estado é alterado.',
  'impact.probable': 'Causa provável (inferida)',
  'impact.possible': 'Causa possível (inferida)',
  'impact.kind.equipment': 'Equipamento',
  'impact.kind.dependency': 'Dependência em falha',
  'impact.internet': 'A conexão de internet do servidor do Homora',
  'impact.localNetwork': 'A rede local do servidor do Homora',
  'impact.supporting': 'Evidências a favor',
  'impact.contrary': 'Evidências contrárias',
  'impact.noContrary': 'Nada do que foi registrado contradiz.',
  'impact.notKnown': 'O que não se sabe',
  'impact.affected': 'Afetados: {count}',
  'impact.affected_one': 'Afetado: {count}',
  'impact.affected_other': 'Afetados: {count}',
  'impact.unexplained': 'Sem causa comum registrada: {count} falhas',
  'impact.unexplained_one': 'Sem causa comum registrada: {count} falha',
  'impact.unexplained_other': 'Sem causa comum registrada: {count} falhas',
  'impact.unrelated': '{count} outras falhas do mesmo momento não têm relação registrada com esta.',
  'impact.unrelated_one':
    '{count} outra falha do mesmo momento não tem relação registrada com esta.',
  'impact.unrelated_other':
    '{count} outras falhas do mesmo momento não têm relação registrada com esta.',
  'impact.state.down': 'Falhando',
  'impact.state.held': 'Não avaliado: sem conectividade',
  'impact.state.up': 'Respondendo',
  'impact.state.unknown': 'Desconhecido',
  'impact.runsOn': 'Onde roda:',
  'impact.path': 'Caminho:',
  'impact.relation.depends-on': 'depende de',
  'impact.relation.linked-to': 'vinculado a',
  'impact.relation.runs-on': 'roda em',
  'impact.relation.wireless': 'ligado por Wi-Fi a',
  'impact.relation.reached-through': 'alcançado por',
  'impact.support.reference-failed': 'A referência de conectividade {name} não respondeu.',
  'impact.support.checks-held':
    '{count} verificações foram retidas porque as referências de conectividade falharam.',
  'impact.support.checks-held_one':
    '{count} verificação foi retida porque as referências de conectividade falharam.',
  'impact.support.checks-held_other':
    '{count} verificações foram retidas porque as referências de conectividade falharam.',
  'impact.support.indicator-failed': '{name}, o indicador de disponibilidade, falhou.',
  'impact.support.dependency-failed': '{name} já estava falhando.',
  'impact.support.dependency-failed-near': '{name} falhou por volta do mesmo momento.',
  'impact.support.failed-together': '{count} itens nele falharam com poucos minutos de diferença.',
  'impact.support.failed-together_one': '{count} item nele falhou em poucos minutos.',
  'impact.support.failed-together_other':
    '{count} itens nele falharam com poucos minutos de diferença.',
  'impact.against.reference-answered': 'A referência de conectividade {name} respondeu.',
  'impact.against.reference-recovered': 'A referência de conectividade {name} voltou a responder.',
  'impact.against.indicator-answered':
    'O indicador de disponibilidade {name} continuou respondendo.',
  'impact.against.neighbor-answered': '{name} continuou respondendo.',
  'impact.against.others': 'Outros {count} continuaram respondendo.',
  'impact.against.others_one': 'Outro {count} continuou respondendo.',
  'impact.against.others_other': 'Outros {count} continuaram respondendo.',
  'impact.unknown.reference-stale': 'A referência {name} não é verificada há algum tempo.',
  'impact.unknown.reference-no-reading': 'A referência {name} não tem verificação daquele momento.',
  'impact.unknown.indicator-missing': 'Não há indicador de disponibilidade.',
  'impact.unknown.indicator-stale': 'O indicador {name} não é verificado há algum tempo.',
  'impact.unknown.indicator-no-reading': 'O indicador {name} não tem verificação daquele momento.',
  'impact.unknown.link-undated':
    'Um vínculo usado aqui não tem data de início: é o registro como está hoje.',
  'impact.unknown.order-unclear':
    'As verificações são periódicas, então não dá para saber se já falhava antes de tudo o que afeta.',
  'impact.unknown.loop':
    'Estes registros formam um ciclo, então não dá para saber qual falhou primeiro.',
  'impact.gaps': 'O que isto não consegue dizer',
  'impact.gap.unrecorded-relations': 'Relações que ninguém registrou não são vistas.',
  'impact.gap.no-references':
    'Nenhuma sonda está marcada como referência de conectividade, então não dá para avaliar sua conexão.',
  'impact.gap.current-records':
    'Marcas de referência e endereços são lidos como estão hoje. Um vínculo sem data só conta enquanto a falha continua.',
  'impact.gap.outside-retention': 'As verificações daquela época não são mais guardadas.',
  'impact.gap.stale-failures': 'Alguns incidentes abertos não são verificados há algum tempo.',
  'impact.gap.stale-references':
    'Uma referência de conectividade não é verificada há algum tempo e não foi considerada.',
  'impact.gap.stale-checks':
    'Algumas verificações não são recentes, então algo pode ter falhado depois delas.',
  'impact.gap.measurement-held':
    'O Homora não conseguiu distinguir serviços em falha de uma falha na própria medição, então algumas falhas estão retidas e não aparecem.',
  'impact.gap.truncated': 'Nem tudo está listado.',
  'impact.openProbes': 'Abrir sondas',
};
