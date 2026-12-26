import { describe, expect, it } from 'vitest';
import { compose } from '../src/core/compose.ts';
import type { Facts } from '../src/core/facts.ts';
import type { Recipe } from '../src/core/recipe.ts';

const facts: Facts = {
  root: '/repo',
  repo: 'acme/shop',
  sha: 'abc1234',
  symbols: [
    { id: 'tool', name: 'get_orders', kind: 'function', file: 'src/tools/orders/get_orders_tool.py', start: 1, end: 2, doc: 'List orders.' },
    { id: 'svc', name: 'GetOrdersService.run', kind: 'method', file: 'src/tools/orders/get_orders_service.py', start: 1, end: 1 },
    { id: 'helper', name: '_fetch', kind: 'function', file: 'src/tools/orders/get_orders_service.py', start: 3, end: 3 },
    { id: 'client', name: 'OrdersClient.list', kind: 'method', file: 'src/clients/orders.py', start: 1, end: 1 },
    { id: 'unused', name: 'OrdersClient.purge', kind: 'method', file: 'src/clients/orders.py', start: 2, end: 2 },
  ],
  links: [
    { from: 'tool', to: 'svc', kind: 'calls' },
    { from: 'svc', to: 'helper', kind: 'calls' },
    { from: 'helper', to: 'client', kind: 'calls' },
  ],
};

const recipe: Recipe = {
  scan: { adapter: 'none', root: '/repo' },
  meta: { title: 'Shop', subject: 'An order API', kind: 'repo' },
  summary: { lead: 'Lead', points: [] },
  layers: [
    { id: 'tools', name: 'Tools', what: 'Entry points', match: { file: '_tool\\.py$' }, code: true },
    { id: 'services', name: 'Services', what: 'Logic', match: { file: '_service\\.py$', notName: '^_' } },
    { id: 'clients', name: 'Clients', what: 'HTTP', match: { file: '^src/clients/' }, unusedWhenUnreached: true },
  ],
  groups: { pattern: '^src/tools/(\\w+)/', names: { orders: 'Orders' } },
  links: { kinds: ['calls'] },
};

const read = (file: string) => (file === 'src/tools/orders/get_orders_tool.py' ? 'def get_orders():\n    return svc.run()\n' : null);

describe('compose', () => {
  it('links the service straight to the client through the hidden helper', () => {
    const spec = compose(recipe, facts, read);
    expect(spec.edges).toHaveLength(2);
    expect(spec.edges).toEqual(expect.arrayContaining([{ from: 'tool', to: 'svc' }, { from: 'svc', to: 'client' }]));
  });

  it('puts each symbol in the first layer that matches, leaving out the private helper', () => {
    const spec = compose(recipe, facts, read);
    expect(Object.fromEntries(spec.nodes.map(n => [n.id, n.layer]))).toEqual({ tool: 'tools', svc: 'services', client: 'clients', unused: 'clients' });
  });

  it('copies the real code lines for a layer that asks for code', () => {
    const tool = compose(recipe, facts, read).nodes.find(n => n.id === 'tool');
    expect(tool?.code?.text).toBe('def get_orders():\n    return svc.run()');
  });

  it('marks a client method that nothing calls as unused', () => {
    const spec = compose(recipe, facts, read);
    expect(spec.nodes.filter(n => n.unused).map(n => n.id)).toEqual(['unused']);
  });

  it('adds the boxes and links the recipe writes by hand', () => {
    const spec = compose({ ...recipe, extra: { nodes: [{ id: 'agent', layer: 'tools', label: 'AI agent' }], edges: [{ from: 'agent', to: 'tool' }] } }, facts, read);
    expect([spec.nodes.at(-1)?.id, spec.edges.at(-1)]).toEqual(['agent', { from: 'agent', to: 'tool' }]);
  });

  it('names the group a symbol belongs to from its path', () => {
    const spec = compose(recipe, facts, read);
    expect([spec.groups, spec.nodes.find(n => n.id === 'tool')?.group]).toEqual([[{ id: 'orders', name: 'Orders' }], 'orders']);
  });
});

describe('compose extras', () => {
  const withEntry: Recipe = {
    ...recipe,
    layers: [{ id: 'entry', name: 'Entry', what: 'In', match: { kind: ['none'] } }, ...recipe.layers],
    extra: { nodes: [{ id: 'agent', layer: 'entry', label: 'Agent' }], edges: [], links: [{ from: 'agent', toLayer: 'tools' }] },
  };

  it('links a hand-written box to every box in a layer', () => {
    expect(compose(withEntry, facts, read).edges.filter(e => e.from === 'agent')).toEqual([{ from: 'agent', to: 'tool' }]);
  });

  it('builds one flow per box from its real path, layer by layer', () => {
    const auto: Recipe = { ...withEntry, autoFlows: { layer: 'tools', lanes: [{ id: 'agent', name: 'Agent' }, { id: 'tools', name: 'Tools' }, { id: 'services', name: 'Services' }, { id: 'clients', name: 'Clients' }],
      before: [{ from: 'agent', to: 'tools', kind: 'in', label: 'call {label}', detail: 'The agent calls.' }], after: [] } };
    const flow = compose(auto, facts, read).flows?.[0];
    expect(flow?.steps.map(s => `${s.from}>${s.to} ${s.label}`)).toEqual(['agent>tools call get_orders', 'tools>services GetOrdersService.run', 'services>clients OrdersClient.list']);
  });
});

describe('compose groups', () => {
  const ordered: Facts = { ...facts, symbols: [...facts.symbols].reverse(), links: [...facts.links, { from: 'client', to: 'url', kind: 'calls' }] };
  const withUrl: Facts = { ...ordered, symbols: [{ id: 'url', name: 'GET /orders', kind: 'url', file: 'src/clients/orders.py', start: 1, end: 1 }, ...ordered.symbols] };
  const urlRecipe: Recipe = { ...recipe, layers: [...recipe.layers, { id: 'urls', name: 'URLs', what: 'http', match: { kind: ['url'] } }] };

  it('passes a group down a whole path whatever order the files come in', () => {
    expect(compose(urlRecipe, withUrl, read).nodes.find(n => n.id === 'url')?.group).toBe('orders');
  });

  it('places a box no one calls by a second pattern and its alias', () => {
    const aliased: Recipe = { ...recipe, groups: { pattern: ['^src/tools/(\\w+)/', '^src/clients/(\\w+)\\.py$'], names: { orders: 'Orders' } } };
    expect(compose(aliased, facts, read).nodes.find(n => n.id === 'unused')?.group).toBe('orders');
  });
});

describe('compose prune', () => {
  it('keeps only boxes reachable from the starting layer', () => {
    const pruned = compose({ ...recipe, prune: { from: 'tools' } }, facts, read);
    expect(pruned.nodes.map(n => n.id).sort()).toEqual(['client', 'svc', 'tool']);
  });
});

describe('compose hand-written code', () => {
  it('fills a hand-written box\'s code from the lines it points at', () => {
    const box = { id: 'note', layer: 'tools', label: 'Note', code: { file: 'src/tools/orders/get_orders_tool.py', start: 2, end: 2, lang: 'python' } };
    const spec = compose({ ...recipe, extra: { nodes: [box], edges: [] } }, facts, read);
    expect(spec.nodes.find(n => n.id === 'note')?.code?.text).toBe('    return svc.run()');
  });
});

describe('compose order', () => {
  it('orders scanned boxes by file, then line, whatever order the scanner returned them in', () => {
    const shuffled = { ...facts, symbols: [...facts.symbols].reverse() };
    expect(compose(recipe, shuffled, read).nodes.map(n => n.id)).toEqual(['client', 'unused', 'svc', 'tool']);
  });
});

describe('compose shared boxes', () => {
  it('leaves a box that two groups reach without a group, so it sits in the shared band', () => {
    const users = { id: 'users', name: 'get_users', kind: 'function', file: 'src/tools/users/get_users_tool.py', start: 1, end: 1 };
    const both = { ...facts, symbols: [...facts.symbols, users], links: [...facts.links, { from: 'users', to: 'client', kind: 'calls' }] };
    const spec = compose({ ...recipe, layers: recipe.layers.map(l => ({ ...l, code: false })) }, both, read);
    expect(spec.nodes.find(n => n.id === 'client')?.group).toBeUndefined();
    expect(spec.nodes.find(n => n.id === 'svc')?.group).toBe('orders');
  });
});
