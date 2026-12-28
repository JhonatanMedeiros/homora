import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetDomainExpiry': 'Expiração de domínio (RDAP)',
  'pageWidgets.widgetDomainExpiryDesc':
    'Acompanhe a expiração do registro de domínios públicos via RDAP (não certificados TLS)',
  'domainExpiryWidget.title': 'Título de exibição (opcional)',
  'domainExpiryWidget.titlePlaceholder': 'Domínios',
  'domainExpiryWidget.domains': 'Domínios públicos (até {max})',
  'domainExpiryWidget.domainsHint':
    'Informe apenas nomes de domínio públicos (ex.: example.com). IPs, portas, caminhos e domínios locais são rejeitados.',
  'domainExpiryWidget.domainPlaceholder': 'example.com',
  'domainExpiryWidget.addDomain': 'Adicionar domínio',
  'domainExpiryWidget.removeDomain': 'Remover domínio {domain}',
  'domainExpiryWidget.invalidDomain': 'Informe um nome de domínio público válido.',
  'domainExpiryWidget.warnDays': 'Limite de aviso (dias)',
  'domainExpiryWidget.warnDaysHint':
    'Destaca domínios que expiram dentro dessa quantidade de dias (1–365). O padrão é 30.',
  'domainExpiryWidget.sourceLabel': 'Registro de domínio (RDAP) — não expiração TLS',
  'domainExpiryWidget.unconfigured':
    'Adicione pelo menos um domínio público para acompanhar a expiração do registro via RDAP.',
  'domainExpiryWidget.loading': 'Consultando expiração do registro de domínio…',
  'domainExpiryWidget.policyBlocked': 'Consulta RDAP bloqueada pela política de rede.',
  'domainExpiryWidget.error': 'Não foi possível carregar os dados de expiração de domínio.',
  'domainExpiryWidget.stale': 'Exibindo dados RDAP em cache; a atualização falhou.',
  'domainExpiryWidget.statusOk': 'Ativo',
  'domainExpiryWidget.statusSoon': 'Expira em breve',
  'domainExpiryWidget.statusExpired': 'Expirado',
  'domainExpiryWidget.statusUnknown': 'Desconhecido / indisponível',
  'domainExpiryWidget.statusNotFound': 'Não encontrado (desconhecido)',
  'domainExpiryWidget.statusError': 'Falha na consulta',
  'domainExpiryWidget.statusPolicyBlocked': 'Bloqueado pela política',
  'domainExpiryWidget.daysRemaining': '{days}d restantes',
  'domainExpiryWidget.expiredAgo': 'Expirou há {days}d',
  'domainExpiryWidget.expiredToday': 'Expirou hoje',
  'domainExpiryWidget.expiresToday': 'Expira hoje',
  'domainExpiryWidget.noExpiryDate': 'Sem data de expiração RDAP',
  'widgetField.domainExpiry.detail': 'Detalhe de dias restantes',
};
