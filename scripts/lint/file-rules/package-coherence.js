/**
 * Two libraries doing one job in one package.json: an open or abandoned transition
 * (coherence Signals). Packages of one family (redux, @reduxjs/toolkit, react-redux)
 * count as one library. Reported once per job, on the line of the second library.
 */

const { problem } = require('./common');

// Each job lists its competing libraries; each library is the package names (or `prefix*`) of its family
const JOBS = {
  dates: [['moment', 'moment-timezone'], ['date-fns', 'date-fns-tz'], ['dayjs'], ['luxon']],
  'HTTP client': [['axios'], ['superagent'], ['got'], ['node-fetch'], ['ky'], ['request']],
  'global state': [['redux', '@reduxjs/toolkit', 'react-redux'], ['mobx', 'mobx-react', 'mobx-react-lite'], ['zustand'], ['recoil'], ['jotai'], ['valtio']],
  'data fetching': [['@tanstack/react-query'], ['react-query'], ['swr']],
  utilities: [['lodash', 'lodash-es', 'lodash.*'], ['underscore'], ['ramda']],
  'test runner': [['jest'], ['vitest'], ['mocha'], ['jasmine']],
  'component testing': [['enzyme'], ['@testing-library/react']],
  'CSS-in-JS': [['styled-components'], ['@emotion/react', '@emotion/styled'], ['@stitches/react']],
  forms: [['formik'], ['react-hook-form'], ['react-final-form', 'final-form']],
  validation: [['yup'], ['zod'], ['joi'], ['superstruct'], ['io-ts']],
  'class names': [['classnames'], ['clsx']],
  'e2e testing': [['cypress'], ['@playwright/test', 'playwright']],
};

// A library another dependency requires is that dependency's engine, not a second choice: MUI needs emotion
const REQUIRED_BY = [{ packages: /^@emotion\//, owner: /^@mui\// }];

const matches = (name, pattern) => (pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern);
const parse = text => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

function lineOf(text, name) {
  const index = text.indexOf(`"${name}"`);
  return index < 0 ? 1 : text.slice(0, index).split('\n').length;
}

/** The first declared package of each library family, in manifest order */
function librariesUsed(names, libraries) {
  return libraries
    .map(family => names.find(name => family.some(pattern => matches(name, pattern))))
    .filter(Boolean)
    .sort((a, b) => names.indexOf(a) - names.indexOf(b));
}

function lintCompetingLibs(text) {
  const pkg = parse(text);
  if (!pkg || typeof pkg !== 'object') return [];
  const declared = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
  const required = name => REQUIRED_BY.some(({ packages, owner }) => packages.test(name) && declared.some(other => owner.test(other)));
  const names = declared.filter(name => !required(name));
  return Object.entries(JOBS).flatMap(([job, libraries]) => {
    const used = librariesUsed(names, libraries);
    if (used.length < 2) return [];
    return [problem('package-json/competing-libs', lineOf(text, used[1]), `Two libraries for one job (${job}: ${used.join(', ')}). Keep the dominant one; adding a second is a transition that needs an owner and the change that removes the old one (coherence).`)];
  });
}

module.exports = { lintCompetingLibs };
