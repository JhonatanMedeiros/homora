const imageUrl = (name: string) => `/api/appearance/background/${name}`;
export const wallpaperUrl = (asset: string) => imageUrl(`${asset}.webp`);
export { imageUrl };
