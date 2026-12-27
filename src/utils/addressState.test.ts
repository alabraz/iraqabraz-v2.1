import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAddressSelection,
  applyManualAddressEdit,
  clearAddressState,
  createInitialAddressState,
  isValidStructuredAddress,
  shouldTriggerAddressSearch,
  type StructuredAddress,
} from './addressState.ts';

const SAMPLE_ADDR: StructuredAddress = {
  displayName: 'Al-Mansour, Baghdad, Iraq',
  street: '14th Ramadan Street',
  city: 'Baghdad',
  district: 'Al-Mansour',
  country: 'Iraq',
  latitude: 33.3152,
  longitude: 44.3661,
  provider: 'nominatim',
};

describe('addressState', () => {
  it('triggers search only when trimmed query has >= 3 characters', () => {
    assert.equal(shouldTriggerAddressSearch(''), false);
    assert.equal(shouldTriggerAddressSearch('ab'), false);
    assert.equal(shouldTriggerAddressSearch('  ab  '), false);
    assert.equal(shouldTriggerAddressSearch('Bag'), true);
    assert.equal(shouldTriggerAddressSearch('بغداد'), true);
  });

  it('stores structured address and coordinates on selection', () => {
    const state = applyAddressSelection(SAMPLE_ADDR);
    assert.equal(state.text, SAMPLE_ADDR.displayName);
    assert.deepEqual(state.selected, SAMPLE_ADDR);
    assert.equal(state.requiresReselection, false);
    assert.equal(isValidStructuredAddress(state.selected), true);
  });

  it('immediately clears stale coordinates and sets requiresReselection on manual edit', () => {
    const selected = applyAddressSelection(SAMPLE_ADDR);
    const edited = applyManualAddressEdit(selected, 'Al-Mansour, Baghdad, Iraq #2');
    assert.equal(edited.selected, null);
    assert.equal(edited.text, 'Al-Mansour, Baghdad, Iraq #2');
    assert.equal(edited.requiresReselection, true);

    // Further edits while non-empty keep requiresReselection true
    const editedAgain = applyManualAddressEdit(edited, 'Karrada');
    assert.equal(editedAgain.selected, null);
    assert.equal(editedAgain.requiresReselection, true);

    // Clearing text removes warning
    const emptied = applyManualAddressEdit(editedAgain, '   ');
    assert.equal(emptied.selected, null);
    assert.equal(emptied.requiresReselection, false);
  });

  it('preserves selection if edited text exactly matches displayName', () => {
    const selected = applyAddressSelection(SAMPLE_ADDR);
    const unchanged = applyManualAddressEdit(selected, SAMPLE_ADDR.displayName);
    assert.deepEqual(unchanged.selected, SAMPLE_ADDR);
    assert.equal(unchanged.requiresReselection, false);
  });

  it('resets state cleanly on clear and validates coordinate bounds', () => {
    const cleared = clearAddressState();
    assert.deepEqual(cleared, createInitialAddressState());
    assert.equal(isValidStructuredAddress(null), false);
    assert.equal(isValidStructuredAddress({ ...SAMPLE_ADDR, latitude: 120 }), false);
    assert.equal(isValidStructuredAddress({ ...SAMPLE_ADDR, longitude: -200 }), false);
  });
});
