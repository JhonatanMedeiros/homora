import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetCertificateExpiry': 'Validade dos certificados',
  'pageWidgets.widgetCertificateExpiryDesc':
    'Datas de expiração das verificações TLS em cartões de serviço.',
  'certificate.loading': 'Carregando certificados',
  'certificate.error': 'Não foi possível carregar os certificados.',
  'certificate.empty':
    'Nenhum certificado monitorado. Configure uma verificação TLS em um cartão de serviço.',
  'certificate.missing':
    'Uma página ou grupo selecionado foi removido ou renomeado. Edite os filtros do widget.',
  'certificate.stale': 'A atualização falhou ou os dados estão desatualizados.',
  'certificate.prior': 'Leitura anterior observada em {time}; pode não ser o certificado atual.',
  'certificate.unknown': 'Expiração desconhecida',
  'certificate.expired': 'Expirado',
  'certificate.warning': 'Expira em breve',
  'certificate.future': 'Não expirado',
  'certificate.validity': 'Um certificado não expirado ainda pode ser inválido.',
  'certificate.showing': 'Exibindo {shown} de {total}',
  'certificate.threshold': 'Avisar antes da expiração',
  'certificate.days': '{count} dias',
  'certificate.pages': 'Páginas',
  'certificate.groups': 'Grupos',
  'certificate.all': 'Sem seleção, todos são incluídos.',
  'certificate.open': 'Abrir detalhes de {name}',
  'certificate.state.ok': 'No ar',
  'certificate.state.down': 'Fora do ar',
  'certificate.state.degraded': 'Degradado',
  'certificate.state.maintenance': 'Manutenção',
  'certificate.state.blocked': 'Bloqueado',
  'certificate.state.unknown': 'Desconhecido',
  'widgetField.certificate.prior': 'Observação anterior',
  'widgetField.certificate.note': 'Nota sobre validade',
};
