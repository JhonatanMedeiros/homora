export const inventoryPath = '/inventory';
export const newAssetPath = '/inventory/assets/new';
export const assetPath = (uid: string) => `/inventory/assets/${uid}`;
export const editAssetPath = (uid: string) => `${assetPath(uid)}/edit`;
export const importPath = '/inventory/import';
export const labelsPath = '/inventory/labels';
/** What a label's code holds: this installation and the record's opaque id, nothing else. */
export const labelAddress = (origin: string, uid: string) => `${origin}${assetPath(uid)}`;
export const labelPath = (uid: string) => `${labelsPath}?asset=${uid}`;
export const categoriesPath = '/inventory/categories';
export const suggestionsPath = '/inventory/suggestions';
export const locationsPath = '/inventory/locations';
export const racksPath = '/inventory/racks';
export const rackPath = (uid: string) => `${racksPath}/${uid}`;
export const networkPath = '/inventory/network';
export const subnetPath = (uid: string) => `${networkPath}/subnets/${uid}`;
export const diagramsPath = '/inventory/diagrams';
export const diagramPath = (uid: string) => `${diagramsPath}/${uid}`;
export const energyPath = '/inventory/energy';
