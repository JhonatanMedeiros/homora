import type { en } from './probes.en';

export const ptBR: Record<keyof typeof en, string> = {
  'nav.probes': 'Sondas',
  'rail.probes': 'Sondas',
  'rail.probes.summary': '{ok}/{total} ok',
  'home.probes.manage': 'Gerenciar sondas',
  'probes.title': 'Sondas',
  'probes.description':
    'Endereços que o Homora verifica sem ter um card em Serviços: sua conexão com a internet, um nome DNS, uma porta.',
  'probes.add': 'Adicionar sonda',
  'probes.loadFailed': 'Não foi possível carregar as sondas.',
  'probes.empty.title': 'Nada é monitorado sem um card ainda',
  'probes.empty.description':
    'Uma sonda é verificada, registrada e gera alertas como um card, mas não precisa de um. Comece por um exemplo ou adicione a sua.',
  'probes.template.wan': 'Internet (ping 1.1.1.1)',
  'probes.template.wan.name': 'Internet',
  'probes.template.dns': 'Nome DNS',
  'probes.template.dns.name': 'DNS interno',
  'probes.template.tcp': 'Porta TCP',
  'probes.template.tcp.name': 'SSH no NAS',
  'probes.dialog.addTitle': 'Adicionar sonda',
  'probes.dialog.editTitle': 'Editar sonda',
  'probes.dialog.description': 'O Homora verifica este endereço e guarda o histórico.',
  'probes.field.name': 'Nome',
  'probes.field.namePlaceholder': 'Internet',
  'probes.field.address': 'Endereço',
  'probes.field.addressHint':
    'Sempre escrito como endereço HTTP: use http://host para ping e DNS, e http://host:8080 para uma porta TCP.',
  'probes.field.public': 'Mostrar na página pública de status',
  'probes.field.publicHint': 'Aparece em Conectividade, sem o endereço.',
  'probes.field.reference': 'Usar como referência de conectividade',
  'probes.field.referenceHint':
    'Quando esta sonda está fora, o Homora segura as falhas do mesmo tipo em vez de alertar cada serviço. Um endereço público segura alvos públicos. Um endereço privado, como o roteador, segura todo alvo que o próprio Homora verifica.',
  'probes.reference.badge': 'Referência',
  'probes.reference.systemic':
    'A maioria das verificações está falhando pelo mesmo motivo, e nenhuma sonda é uma referência de conectividade. Uma referência segura esses alertas quando o próprio Homora está offline.',
  'probes.reference.choose': 'Escolher uma referência',
  'probes.save': 'Salvar sonda',
  'probes.saving': 'Salvando…',
  'probes.saved': 'Sonda salva.',
  'probes.deleted': 'Sonda excluída.',
  'probes.deleteFailed': 'Não foi possível excluir a sonda.',
  'probes.saveFailed': 'Não foi possível salvar a sonda.',
  'probes.delete.title': 'Excluir {name}?',
  'probes.delete.description':
    'O Homora para de verificar este endereço e apaga o histórico e os incidentes. Não dá para desfazer.',
  'probes.edit': 'Editar {name}',
  'probes.incidents': 'Incidentes de {name}',
  'probes.remove': 'Excluir {name}',
  'probes.uptime24h': '{value} em 24 horas',
  'probes.shared': 'Pública',
  'probes.viaAgent': 'Verificada pelo agente {name}',
  'probes.agentHint':
    'O agente {name} faz esta verificação a partir da própria rede. Tipo, endereço e intervalo são definidos naquele host.',
};
