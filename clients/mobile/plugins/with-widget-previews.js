// expo-widgets cannot declare a picture for the widget picker, which then shows only the app icon.
// This adds `android:previewImage` to each generated widget description.
// Expo loads config plugins as CommonJS.
/* oxlint-disable typescript/no-require-imports */
const fs = require('node:fs');
const path = require('node:path');
const { withFinalizedMod } = require('expo/config-plugins');

const WIDGETS = ['homora_services', 'homora_summary', 'homora_compact'];
const PICTURES = { en: 'drawable-nodpi', 'pt-BR': 'drawable-pt-rBR-nodpi' };

// A finalized mod runs after every other one, so the files from expo-widgets already exist.
module.exports = (config) =>
  withFinalizedMod(config, [
    'android',
    (result) => {
      const { projectRoot, platformProjectRoot } = result.modRequest;
      const resources = path.join(platformProjectRoot, 'app/src/main/res');
      for (const [language, folder] of Object.entries(PICTURES)) {
        fs.mkdirSync(path.join(resources, folder), { recursive: true });
        for (const widget of WIDGETS)
          fs.copyFileSync(
            path.join(projectRoot, 'assets/widget-previews', language, `${widget}_preview.png`),
            path.join(resources, folder, `${widget}_preview.png`),
          );
      }
      for (const widget of WIDGETS) {
        const file = path.join(resources, 'xml', `${widget}_info.xml`);
        const xml = fs.readFileSync(file, 'utf8');
        if (xml.includes('android:previewImage')) continue;
        const attribute = `android:previewImage="@drawable/${widget}_preview"`;
        const changed = xml.replace(
          'android:widgetCategory=',
          `${attribute}\n  android:widgetCategory=`,
        );
        // Fails loudly if a new expo-widgets version writes the file differently.
        if (changed === xml) throw new Error(`Could not add a preview to ${file}`);
        fs.writeFileSync(file, changed);
      }
      return result;
    },
  ]);
