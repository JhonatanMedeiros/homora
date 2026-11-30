// CommonJS lets Metro and Node consume the same JSON without a build step.
// oxlint-disable-next-line typescript/no-require-imports
const native = require('./native.json');
// oxlint-disable-next-line typescript/no-require-imports
const { layout } = require('./tokens.json');
exports.nativeLight = native.light;
exports.nativeDark = native.dark;
exports.layout = layout;
