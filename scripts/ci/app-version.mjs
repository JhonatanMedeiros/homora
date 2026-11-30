// Prints the version of the phone and watch apps for a release tag, as GitHub step outputs.
// Usage: node scripts/ci/app-version.mjs v1.2.3
//
// Android installs an update only over a lower version code, so it grows with the version:
// 1.2.3 is 1002003. A pre-release has the code of its final version.
const match = /^v(\d+)\.(\d{1,3})\.(\d{1,3})(-[0-9A-Za-z.-]+)?$/.exec(process.argv[2] ?? '');
if (!match) {
  console.error('Usage: node scripts/ci/app-version.mjs vMAJOR.MINOR.PATCH');
  process.exit(2);
}
const [tag, major, minor, patch] = match;
console.log(`version=${tag.slice(1)}`);
console.log(`version-code=${major * 1_000_000 + minor * 1_000 + Number(patch)}`);
