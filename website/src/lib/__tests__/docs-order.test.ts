import { describe, expect, test } from 'vitest';

import { groupDocs, neighbours, sortDocs } from '../docs-order';

const doc = (id: string, group: string, order: number) => ({ id, data: { group, order } });
const DOCS = [
  doc('api', 'Reference', 1),
  doc('google-auth-button', 'Components', 1),
  doc('migration', 'Guides', 2),
  doc('installation', 'Get started', 1),
  doc('another-component', 'Components', 3),
  doc('sign-in', 'Guides', 1),
];

describe('sortDocs', () => {
  test('orders by group, then by order inside the group', () => {
    expect(sortDocs(DOCS).map((d) => d.id)).toEqual([
      'installation',
      'sign-in',
      'migration',
      'google-auth-button',
      'another-component',
      'api',
    ]);
  });
});

describe('groupDocs', () => {
  test('returns each group with its pages, in sidebar order, and skips empty groups', () => {
    const groups = groupDocs(DOCS.filter((d) => d.data.group !== 'Reference'));
    expect(groups.map((g) => g.group)).toEqual(['Get started', 'Guides', 'Components']);
    expect(groups[1]!.docs.map((d) => d.id)).toEqual(['sign-in', 'migration']);
  });
});

describe('neighbours', () => {
  test('previous and next follow the sidebar across groups', () => {
    expect(neighbours(DOCS, 'migration')).toMatchObject({ prev: { id: 'sign-in' }, next: { id: 'google-auth-button' } });
  });

  test('the first page has no previous and the last no next', () => {
    expect(neighbours(DOCS, 'installation').prev).toBeUndefined();
    expect(neighbours(DOCS, 'api').next).toBeUndefined();
  });

  test('an unknown page has neither', () => {
    expect(neighbours(DOCS, 'nope')).toEqual({ prev: undefined, next: undefined });
  });
});
