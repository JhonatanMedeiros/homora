/** A short random id. `crypto.randomUUID` needs a secure context, which plain HTTP on a LAN is not. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
