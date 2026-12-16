import type { alertTransferEn as en } from '../english/index';

export const ptBR: Record<keyof typeof en, string> = {
  'alertTransfer.title': 'Transferir regras de alerta',
  'alertTransfer.hint':
    'Os arquivos exportados contêm nomes de monitores, grupos e canais. Compartilhe apenas com pessoas de confiança; configurações e segredos dos canais ficam de fora.',
  'alertTransfer.export': 'Baixar regras',
  'alertTransfer.input': 'Cole o JSON das regras de alerta',
  'alertTransfer.invalid': 'Informe um arquivo de regras de alerta válido.',
  'alertTransfer.monitors': 'Monitores',
  'alertTransfer.groups': 'Grupos',
  'alertTransfer.channels': 'Canais',
  'alertTransfer.unmapped': 'Não mapear',
  'alertTransfer.preview': 'Prévia da importação',
  'alertTransfer.ready': 'Pronta',
  'alertTransfer.missing': 'Ignorada: mapeie todas as referências',
  'alertTransfer.conflict': 'Ignorada: prioridade já usada',
  'alertTransfer.rule': 'Regra {number}',
  'alertTransfer.apply': 'Importar regras prontas',
  'alertTransfer.confirm': 'Importar estas regras de alerta?',
  'alertTransfer.confirmDetails':
    'Apenas regras prontas serão adicionadas. Regras e canais existentes permanecem como estão.',
  'alertTransfer.cancel': 'Cancelar',
  'alertTransfer.success': '{count} regras importadas.',
  'alertTransfer.error': 'A transferência falhou. Confira os mapeamentos e gere outra prévia.',
};
