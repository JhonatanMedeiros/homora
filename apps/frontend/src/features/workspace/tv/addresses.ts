/** Names typed by people can be addresses or hostnames, which Shared presentations must not show. */
const ADDRESS =
  /:\/\/|\blocalhost\b|\b\d{1,3}(?:\.\d{1,3}){3}\b|\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){3,}|\b(?:[a-z0-9-]+\.)+(?:local|lan|home|internal|arpa|com|net|org|io|dev|app|cloud|xyz|me|co|br|pt|uk|de|info|tech|sh|tv|cc|ai|us)\b/iu;

export const looksLikeAddress = (text: string) => ADDRESS.test(text);

/** An address without credentials, query or fragment, any of which may carry a token. */
export function bareAddress(value: string): string {
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return '';
  }
}
