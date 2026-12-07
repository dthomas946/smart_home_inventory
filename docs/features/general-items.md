# Tools & items (general inventory)

## Intention

Use the inventory for anything you buy that has a manual or a warranty,
not only smart-home gear: a drill, the lawnmower, a pressure washer, the
fridge. For each item you can look up later what it is (brand, model,
serial), where it came from and when, where it's kept, and where its manual
and warranty live, without the item cluttering the Network map or
Home Assistant features.

## What the add-on does with Home Assistant (findings, 0.11.0)

Before this feature existed, devices reached HA-facing features like this:

- **Home Assistant sync** only *reads* HA's registries
  (`config/area_registry|floor_registry|device_registry|entity_registry/list`)
  over the WebSocket API; the connection is read-only (`HA_READ_ONLY`). It
  creates or updates *inventory* rows for HA devices, matched by
  `haDeviceId`. It has never created, changed or deleted anything in Home
  Assistant: **there is no "create an HA entity" path to switch off.**
  Devices you add by hand have no `haDeviceId` and sync never touches them.
- **Network map** (`GET /api/auto-link/graph`) drew *every* device and every
  connection.
- **Auto-link** planned links for every local device that has an
  `haDeviceId`, and removed managed links that no longer apply.
- **Live mesh routes** mapped HA device ids (and Wi-Fi MACs) to inventory
  devices.
- **Duplicate hints** compared every device by MAC and normalised name.

## Design

- General items are ordinary `Device` rows, so they keep everything a device
  already has: Resources card (manual / parts / support / warranty search
  links), Find manual, Scan label, attachments, area, status. No parallel
  table and no duplicated fields.
- New fields on `Device`: `location` (where it's kept within its area),
  `manualUrl`, `warrantyExpires`, `warrantyUrl`. Manual and warranty
  *documents* are attachments (`kind: manual` / new `kind: warranty`).
  Existing fields cover the rest: `productUrl` is the website,
  `purchaseDate` / `purchasedFrom` / price the purchase.
- Two flags per device, both `true` for every existing row (migration
  default), so smart devices behave exactly as before:
  - `haLinked` ("Link with Home Assistant"). When off, HA sync still
    *matches* the device (so it isn't re-created as a new row) but writes
    nothing to it: no rename, area move, orphan flag or integration/MAC
    refresh. Auto-link, live mesh routes and duplicate hints ignore it.
  - `onNetworkMap` ("Show on the Network map"). When off, the device is not
    a node in the graph, and any connection touching it is left out of the
    graph's edges, so no edge points at a missing node. Auto-link and live
    mesh routes also skip it, so no auto links are created for it (stale
    ones are removed on the next run). Saved map positions are not deleted
    (the device still exists), so ticking the box again puts it back where
    it was.
- **Defaults follow the category.** New devices in a general category
  (`tool`, `lawn_garden`, `household`, `vehicle`) start with both flags off.
  Everything else starts with both on. The form switches the boxes as you
  pick a category until you touch them yourself. The API applies the same
  rule when the flags are omitted.
- Hand-drawn connections (e.g. the outlet a battery charger plugs into) are
  still allowed on the Connections page; they just don't appear on the
  Network map.
- **Browsing:** Devices → **Tools & items** shows everything kept off the
  map (`?general=1`); **New item** opens the form as a tool with both boxes
  off. **Warranty ending soon** lists items whose warranty ends in the next
  90 days, and the list marks those (and expired ones) next to the name.
  Search also matches *Kept at* and *Purchased from*.
- Scan label recognises mowers, trimmers, blowers, saws, drills and similar
  wording and suggests `lawn_garden` / `tool`. Resource links give general
  items generic parts searches (the appliance parts houses only for lawn &
  garden in the US), plus a warranty-registration search for everything.

## Code

- Model + migration: `Device` in [schema.prisma](../../libs/prisma/prisma/schema.prisma),
  `20261207080000_general_items`
- Categories, labels, defaults: [enums.ts](../../libs/shared/src/lib/enums.ts)
- API: [devices.service.ts](../../apps/backend/src/app/devices/devices.service.ts)
- Map / auto-link / mesh: [auto-link.service.ts](../../apps/backend/src/app/auto-link/auto-link.service.ts),
  [mesh-routes.service.ts](../../apps/backend/src/app/auto-link/mesh-routes.service.ts)
- HA sync: [ha-sync.service.ts](../../apps/backend/src/app/ha/ha-sync.service.ts)
- UI: device form / list / detail pages under
  [features/devices](../../apps/frontend/src/app/features/devices)
