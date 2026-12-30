import { deepStrictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { decideSlotOffer } from '../../src/scheduling/domain/slot-offer';
import { slotExclusionCases } from '../datasets/seed/slot-exclusion-cases';

if (!slotExclusionCases.length) throw new Error('The slot exclusion seed dataset is empty.');

for (const { id, name, input, expected } of slotExclusionCases) {
  test(`${id} ${name}`, () => {
    deepStrictEqual(decideSlotOffer(input), expected);
  });
}
