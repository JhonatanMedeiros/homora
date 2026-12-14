export const inventoryPath = '/inventory';
export const newAssetPath = '/inventory/assets/new';
export const assetPath = (uid: string) => `/inventory/assets/${uid}`;
export const editAssetPath = (uid: string) => `${assetPath(uid)}/edit`;
export const categoriesPath = '/inventory/categories';
