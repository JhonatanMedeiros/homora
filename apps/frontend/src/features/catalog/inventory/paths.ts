export const inventoryPath = '/inventory';
export const newAssetPath = '/inventory/assets/new';
export const assetPath = (uid: string) => `/inventory/assets/${uid}`;
export const editAssetPath = (uid: string) => `${assetPath(uid)}/edit`;
export const categoriesPath = '/inventory/categories';
export const suggestionsPath = '/inventory/suggestions';
export const locationsPath = '/inventory/locations';
export const racksPath = '/inventory/racks';
export const rackPath = (uid: string) => `${racksPath}/${uid}`;
