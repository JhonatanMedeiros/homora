import type { en } from './status.en';

export const ptBR: Record<keyof typeof en, string> = {
  'publicStatus.title': 'Status dos serviços',
  'publicStatus.loading': 'Carregando status…',
  'publicStatus.unavailable': 'Esta página não está disponível.',
  'publicStatus.gateway':
    'Um portão de login está bloqueando esta página. O administrador precisa liberar /status e /api/public/status sem login.',
  'publicStatus.error': 'Não foi possível carregar o status. Tentando de novo…',
  'publicStatus.updated': 'Atualizado {time}',
  'publicStatus.checked': 'verificado {ago}',
  'publicStatus.neverChecked': 'ainda não verificado',
  'publicStatus.allUp': 'Todos os sistemas operacionais',
  'publicStatus.someDown': 'Alguns serviços estão fora do ar',
  'publicStatus.someUnknown': 'Alguns serviços estão sem informação recente',
  'publicStatus.monitoringDown': 'Monitoramento indisponível',
  'publicStatus.monitoringDown.detail':
    'Não conseguimos confirmar o estado dos serviços agora. Isto não é um aviso de que estejam fora do ar.',
  'publicStatus.uptime': '{value}% nas últimas 24 horas',
  'publicStatus.barsLabel': 'Últimas 24 horas, uma barra por hora',
  'publicStatus.barUp': 'no ar',
  'publicStatus.barDown': 'teve falhas',
  'publicStatus.barUnknown': 'sem dados',
  'publicStatus.footer': 'Página somente leitura. Atualiza sozinha.',
  'publicStatus.daysLabel': 'Últimos 90 dias, uma barra por dia',
  'publicStatus.uptime90': '{value}% nos últimos 90 dias',
  'publicStatus.hours24': 'Últimas 24 horas',
  'publicStatus.days90': 'Últimos 90 dias',
  'publicStatus.maint.now': 'Manutenção em andamento',
  'publicStatus.maint.next': 'Manutenção programada',
  'publicStatus.maint.item': '{name}: {start} – {end}',
  'publicStatus.incidents': 'Incidentes nos últimos 30 dias',
  'publicStatus.incidents.resolved': 'Resolvido',
  'publicStatus.incidents.ongoing': 'Em andamento',
  'publicStatus.incidents.none': 'Nenhum incidente nos últimos 30 dias.',
  'publicStatus.incidents.open': '{name}: em andamento desde {start}',
  'publicStatus.incidents.closed': '{name}: {start}, durou {duration}',
  'form.public': 'Mostrar na página pública de status',
  'form.publicHint':
    'Somente o nome, o grupo e o estado no ar/fora do ar ficam visíveis para quem tiver o link. A página também precisa estar ativada em Configurações.',
  'error.savePublic':
    'O serviço foi salvo, mas não foi possível alterar a visibilidade pública dele.',
  'settings.public.title': 'Página pública de status',
  'settings.public.hint':
    'Uma página somente leitura em /status que mostra se os serviços escolhidos estão no ar. Fica fechada até você ativar e marcar cada serviço.',
  'settings.public.enable': 'Ativar a página pública',
  'settings.public.enableHint':
    'Qualquer pessoa que alcance este endereço poderá abrir /status sem entrar.',
  'settings.public.titleLabel': 'Título da página (opcional)',
  'settings.public.titlePlaceholder': 'Meu homelab',
  'settings.public.save': 'Salvar título',
  'settings.public.previewTitle': 'O que os visitantes verão',
  'settings.public.previewHint':
    'Somente isto é exposto: nome, grupo, estado no ar/fora do ar, horário da última verificação e barras por hora. Nunca endereços, descrições, latência ou detalhes internos.',
  'settings.public.previewEmpty':
    'Nenhum serviço está marcado como público. Enquanto você não marcar ao menos um (no formulário de cada serviço), a página fica oculta.',
  'settings.public.notice':
    'Atrás do Cloudflare Access ou similar, o /status precisa de um hostname próprio ou de uma política de bypass; senão os visitantes ainda serão enviados ao login.',
  'settings.public.error': 'Não foi possível atualizar a página pública de status.',
  'settings.public.saved': 'Configurações da página pública salvas.',
  'apiError.too-many-requests': 'Muitas requisições. Tente novamente mais tarde.',
  'activity.event.public-status-update': 'Página pública de status alterada',
  'activity.event.service-public': 'Visibilidade pública de serviço alterada',
  'activity.event.service-defaults-update': 'Padrões de novos serviços alterados',
  'activity.event.monitoring-tls-insecure': 'Validação TLS do serviço alterada',
  'activity.event.monitoring-ca-update': 'Certificados de monitoramento alterados',
  'activity.event.monitoring-measurement.failure':
    'O monitoramento não conseguiu medir os serviços',
  'activity.event.monitoring-measurement.success': 'O monitoramento voltou a medir os serviços',
};
