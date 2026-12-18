package expo.modules.apkinstaller

import androidx.core.content.FileProvider

/** Separate from the file-system provider so its paths stay limited to downloaded updates. */
class UpdatesFileProvider : FileProvider()
