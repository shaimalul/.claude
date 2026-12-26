/**
 * The design systems the lint knows: for each package, the component that
 * replaces a native form element. `input` maps by its `type`; `default` covers
 * text-like inputs. A project uses a system when its package.json depends on
 * the package; the system's own repo (package name equal) is left alone.
 */

const path = require('path');
const { findUp } = require('../../lib/find-up');
const { manifestOf } = require('../project-deps');

const COMMON = { checkbox: 'Checkbox', range: 'Slider' };

const DESIGN_SYSTEMS = {
  '@mui/material': { button: 'Button', select: 'Select', textarea: 'TextField multiline', input: { ...COMMON, default: 'TextField', radio: 'Radio' } },
  '@chakra-ui/react': { button: 'Button', select: 'Select', textarea: 'Textarea', input: { ...COMMON, default: 'Input', radio: 'Radio' } },
  antd: { button: 'Button', select: 'Select', textarea: 'Input.TextArea', input: { ...COMMON, default: 'Input', number: 'InputNumber', radio: 'Radio' } },
  '@mantine/core': { button: 'Button', select: 'Select', textarea: 'Textarea', input: { ...COMMON, default: 'TextInput', number: 'NumberInput', radio: 'Radio' } },
  '@radix-ui/themes': { button: 'Button', select: 'Select.Root', textarea: 'TextArea', input: { ...COMMON, default: 'TextField.Root', radio: 'Radio' } },
};

const cache = new Map();

/** `{ name, components }` of the design system the file's project depends on, or null */
function designSystemOf(file) {
  const found = findUp(path.dirname(path.resolve(file)), ['package.json']);
  if (!found) return null;
  if (!cache.has(found.dir)) {
    const { name: own, deps } = manifestOf(found.dir);
    const name = DESIGN_SYSTEMS[own] ? null : Object.keys(DESIGN_SYSTEMS).find(system => deps[system]);
    cache.set(found.dir, name ? { name, components: DESIGN_SYSTEMS[name] } : null);
  }
  return cache.get(found.dir);
}

module.exports = { designSystemOf };
