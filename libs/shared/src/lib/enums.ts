import { z } from 'zod';

export const DEVICE_STATUSES = [
  'installed',
  'stored',
  'retired',
  'planned',
  'broken',
] as const;
export const DeviceStatusSchema = z.enum(DEVICE_STATUSES);
export type DeviceStatus = z.infer<typeof DeviceStatusSchema>;

export const DEVICE_CATEGORIES = [
  'light',
  'switch_actor',
  'sensor',
  'thermostat',
  'media',
  'appliance',
  'breaker',
  'junction_box',
  'outlet',
  'wall_switch',
  'network',
  'hub',
  'camera',
  'valve',
  'pump',
  'water_heater',
  'radiator',
  'fan',
  'air_handling_unit',
  'meter',
  'tool',
  'lawn_garden',
  'household',
  'vehicle',
  'other',
] as const;
export const DeviceCategorySchema = z.enum(DEVICE_CATEGORIES);
export type DeviceCategory = z.infer<typeof DeviceCategorySchema>;

/** Categories for things that aren't part of the smart home — tools, yard
 *  equipment, household goods. New items in these categories start with
 *  Home Assistant linking and the Network map switched off. */
export const GENERAL_ITEM_CATEGORIES: readonly DeviceCategory[] = [
  'tool',
  'lawn_garden',
  'household',
  'vehicle',
];
const CATEGORY_LABELS: Partial<Record<DeviceCategory, string>> = {
  switch_actor: 'Switch actor',
  junction_box: 'Junction box',
  wall_switch: 'Wall switch',
  water_heater: 'Water heater',
  air_handling_unit: 'HVAC / air handler',
  tool: 'Tool',
  lawn_garden: 'Lawn & garden',
  household: 'Household item',
  vehicle: 'Vehicle / ride-on',
};
/** Human-readable category name ("lawn_garden" → "Lawn & garden"). */
export function categoryLabel(c: DeviceCategory | null | undefined): string {
  if (!c) return '';
  return CATEGORY_LABELS[c] ?? c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ');
}

export const isGeneralItemCategory = (c: DeviceCategory | null | undefined): boolean =>
  !!c && GENERAL_ITEM_CATEGORIES.includes(c);

export const ATTACHMENT_KINDS = [
  'manual',
  'image',
  'invoice',
  'warranty',
  'diagram',
  'plan',
  'other',
] as const;
export const AttachmentKindSchema = z.enum(ATTACHMENT_KINDS);
export type AttachmentKind = z.infer<typeof AttachmentKindSchema>;

/** The physical/protocol medium a connection runs over — a user-editable
 *  list (see ConnectionTypeDto), not a fixed union: Settings lets you add
 *  new ones alongside the built-ins (mains_230v, zigbee_network, ...). This
 *  schema just shapes the key itself; whether it's a *real* type is checked
 *  against the live list at the API layer, not here. The same key format is
 *  reused on diagram ports/edges (see WireOrCableType in diagram-content.ts). */
export const ConnectionTypeSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-z0-9_]+$/, 'lowercase letters, digits and underscores only');
export type ConnectionType = z.infer<typeof ConnectionTypeSchema>;

export const CAPABILITY_CATEGORIES = [
  'protocol',
  'network',
  'power',
  'other',
] as const;
export const CapabilityCategorySchema = z.enum(CAPABILITY_CATEGORIES);
export type CapabilityCategory = z.infer<typeof CapabilityCategorySchema>;

export const ENTITY_SOURCES = ['manual', 'ha'] as const;
export const EntitySourceSchema = z.enum(ENTITY_SOURCES);
export type EntitySource = z.infer<typeof EntitySourceSchema>;

export const HA_MODES = ['supervisor', 'direct', 'mock'] as const;
export type HaMode = (typeof HA_MODES)[number];
