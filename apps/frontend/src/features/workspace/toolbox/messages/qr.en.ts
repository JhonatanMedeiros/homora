/** QR code copy. English defines the keys. */
export const en = {
  'tools.qr.title': 'QR code',
  'tools.qr.description':
    'Make a code for an HTTP or HTTPS address. The image is created in this browser.',
  'tools.qr.keywords': 'qr code url link service share phone',
  'tools.qr.url': 'Address',
  'tools.qr.service': 'Service',
  'tools.qr.manual': 'Type an address',
  'tools.qr.example':
    'The example is https://files.example/library. The code is created only after the destination looks right.',
  'tools.qr.limits':
    'Up to 2000 characters. Only http and https addresses, without a username or password.',
  'tools.qr.warning':
    'Anyone with this image can read the destination. It is not opened or checked from here.',
  'tools.qr.pending': 'Generate a code after the destination looks right.',
  'tools.qr.generate': 'Generate code',
  'tools.qr.downloadSvg': 'Download SVG',
  'tools.qr.downloadPng': 'Download PNG',
  'tools.qr.svgName': 'qr.svg',
  'tools.qr.pngName': 'qr.png',
  'tools.qr.image': 'QR code',
  'tools.qr.error.empty': 'Enter an http or https address.',
  'tools.qr.error.scheme': 'Use an absolute http or https address.',
  'tools.qr.error.credentials': 'Remove the username and password from the address.',
  'tools.qr.error.secret':
    'That address looks like it contains a secret. Remove it before making a code.',
  'tools.qr.error.length': 'That address is longer than {limit} characters.',
  'tools.qr.error.capacity': 'That address is too long to encode.',
} as const;
