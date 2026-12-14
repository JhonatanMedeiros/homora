/**
 * An unguessable-enough key for the browser. `crypto.randomUUID` only exists on secure origins,
 * and Homora is often served over plain HTTP on a local network.
 */
export const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
