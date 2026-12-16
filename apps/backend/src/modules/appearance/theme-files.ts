import { createHash } from 'node:crypto';
import {
  THEME_FILE_FORMAT,
  THEME_FILE_VERSION,
  themeSettingsById,
  sameThemeName,
  parseThemeFile,
  type ThemeFile,
  type ThemeFileError,
  type ThemeImport,
} from '@homora/shared';
import type { AppearanceStore } from './appearance.js';
import type { AssetStore } from './asset-store.js';
import { ImageRejected, processBackgroundImage, type BackgroundStore } from './background-image.js';

type Files = {
  appearance: AppearanceStore;
  customCss: { get: () => { css: string } };
  assets?: AssetStore;
  background?: BackgroundStore;
};

/** `own` is the installation's own look; anything else is a theme id. */
export const OWN_LOOK = 'own';

/** Writing a theme to a file and reading one back. Reading applies nothing. */
export function createThemeFiles({ appearance, customCss, assets, background }: Files) {
  /** The bytes of a picture, from the library or from the file of an earlier release. */
  async function picture(id: string) {
    if (assets?.row(id)) return assets.read(id);
    return appearance.get().image?.name === `${id}.webp` ? await background?.read() : null;
  }

  return {
    async write(
      theme: string,
      name: string,
      include: { wallpaper: boolean; css: boolean },
    ): Promise<ThemeFile | null> {
      const state = appearance.state();
      const settings = theme === OWN_LOOK ? state.own : themeSettingsById(state, theme);
      if (!settings) return null;
      const { wallpaper, ...visual } = settings;
      const data = include.wallpaper && wallpaper ? await picture(wallpaper.asset) : null;
      const sha256 = data && createHash('sha256').update(data).digest('hex');
      // A theme without a stylesheet of its own offers the installation's.
      const css = include.css ? appearance.themes.css(theme) || customCss.get().css : undefined;
      return {
        format: THEME_FILE_FORMAT,
        version: THEME_FILE_VERSION,
        name: state.themes.find((item) => item.id === theme)?.name ?? name,
        settings: {
          ...visual,
          wallpaper:
            data && sha256 && wallpaper
              ? { sha256, position: wallpaper.position, dim: wallpaper.dim }
              : null,
        },
        ...(data && sha256 ? { wallpapers: [{ sha256, data: data.toString('base64') }] } : {}),
        ...(css ? { css } : {}),
      };
    },
    /**
     * Validates a file and prepares what a preview needs. The picture is decoded and re-encoded
     * like any upload and kept aside; nothing else is stored.
     */
    async inspect(
      input: unknown,
    ): Promise<ThemeImport | ThemeFileError | ImageRejected['code'] | 'image-storage-unavailable'> {
      const file = parseThemeFile(input);
      if (typeof file === 'string') return file;
      let settings = file.settings;
      if (file.wallpaper && file.image !== null) {
        if (!assets) return 'image-storage-unavailable';
        try {
          const image = await processBackgroundImage(Buffer.from(file.image, 'base64'));
          const { id } = await assets.stage(image);
          const { position, dim } = file.wallpaper;
          settings = { ...settings, wallpaper: { asset: id, position, dim } };
        } catch (error) {
          if (error instanceof ImageRejected) return error.code;
          throw error;
        }
      }
      const asset = settings.wallpaper?.asset;
      const facts = asset ? assets?.facts(asset) : undefined;
      return {
        name: file.name,
        settings,
        assets: facts ? [facts] : [],
        css: file.css,
        cssProblem: file.cssProblem,
        missingWallpaper: file.wallpaper !== null && file.image === null,
        nameTaken: appearance.state().themes.some((theme) => sameThemeName(theme.name, file.name)),
      };
    },
  };
}

export type ThemeFiles = ReturnType<typeof createThemeFiles>;
