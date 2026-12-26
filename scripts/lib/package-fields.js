/**
 * The package.json fields that hold dependencies. The manifest-writing rules
 * add the fields only a package manager may change (overrides, resolutions).
 */

const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const MANAGED_FIELDS = [...DEP_FIELDS, 'overrides', 'resolutions', 'pnpm'];

module.exports = { DEP_FIELDS, MANAGED_FIELDS };
