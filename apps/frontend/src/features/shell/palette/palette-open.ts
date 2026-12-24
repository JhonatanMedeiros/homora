import { linkOpenTarget, type Service, type ServiceLink } from '@homora/shared';
import { openAddress } from '@/lib/service-links';
import { copyAddress } from '@/lib/copy-address';

export const openServiceAddress = (service: Service) =>
  openAddress(service.url, service.openTarget === 'same-tab' ? 'same-tab' : 'new-tab', service.id);

export const openLinkAddress = (service: Service, link: ServiceLink) =>
  openAddress(link.url, linkOpenTarget(service, link), service.id);

export const copyPaletteAddress = (url: string) => void copyAddress(url);
