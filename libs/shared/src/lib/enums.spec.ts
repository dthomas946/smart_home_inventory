import {
  categoryLabel,
  DEVICE_CATEGORIES,
  GENERAL_ITEM_CATEGORIES,
  isGeneralItemCategory,
} from './enums';

describe('general item categories', () => {
  it('are all real device categories', () => {
    for (const c of GENERAL_ITEM_CATEGORIES)
      expect(DEVICE_CATEGORIES).toContain(c);
  });

  it('separates tools and equipment from smart-home categories', () => {
    expect(isGeneralItemCategory('tool')).toBe(true);
    expect(isGeneralItemCategory('lawn_garden')).toBe(true);
    expect(isGeneralItemCategory('light')).toBe(false);
    expect(isGeneralItemCategory(null)).toBe(false);
  });

  it('labels categories for people', () => {
    expect(categoryLabel('lawn_garden')).toBe('Lawn & garden');
    expect(categoryLabel('water_heater')).toBe('Water heater');
    expect(categoryLabel('camera')).toBe('Camera');
    expect(categoryLabel(null)).toBe('');
  });
});
