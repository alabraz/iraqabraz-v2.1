/**
 * Pure state machine for SmartAddressField.
 * Guarantees stale coordinates are NEVER persisted after manual text edits.
 */

export interface StructuredAddress {
  displayName: string;
  street: string;
  city: string;
  district: string;
  country: string;
  latitude: number;
  longitude: number;
  provider: 'nominatim' | 'google_places';
}

export interface SmartAddressState {
  text: string;
  selected: StructuredAddress | null;
  requiresReselection: boolean;
}

export function createInitialAddressState(
  initialText = '',
  initialSelected: StructuredAddress | null = null
): SmartAddressState {
  return {
    text: initialText,
    selected: initialSelected,
    requiresReselection: false,
  };
}

export function applyAddressSelection(address: StructuredAddress): SmartAddressState {
  return {
    text: address.displayName,
    selected: address,
    requiresReselection: false,
  };
}

/**
 * Any manual modification to the text input after a suggestion was chosen
 * immediately invalidates the structured address & coordinates.
 */
export function applyManualAddressEdit(
  prev: SmartAddressState,
  nextText: string
): SmartAddressState {
  if (prev.selected && nextText === prev.selected.displayName) {
    return {
      text: nextText,
      selected: prev.selected,
      requiresReselection: false,
    };
  }
  const hadSelection = Boolean(prev.selected);
  return {
    text: nextText,
    selected: null,
    requiresReselection: hadSelection || (prev.requiresReselection && nextText.trim().length > 0),
  };
}

export function clearAddressState(): SmartAddressState {
  return {
    text: '',
    selected: null,
    requiresReselection: false,
  };
}

export function shouldTriggerAddressSearch(query: string, minChars = 3): boolean {
  return query.trim().length >= minChars;
}

export function isValidStructuredAddress(addr: StructuredAddress | null | undefined): addr is StructuredAddress {
  if (!addr) return false;
  return (
    typeof addr.displayName === 'string' &&
    addr.displayName.trim().length > 0 &&
    typeof addr.latitude === 'number' &&
    Number.isFinite(addr.latitude) &&
    addr.latitude >= -90 &&
    addr.latitude <= 90 &&
    typeof addr.longitude === 'number' &&
    Number.isFinite(addr.longitude) &&
    addr.longitude >= -180 &&
    addr.longitude <= 180
  );
}
