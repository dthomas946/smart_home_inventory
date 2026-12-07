import { RegionStore } from '../../core/region/region.store';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import {
  buildResourceLinks,
  categoryLabel,
  ConnectionDto,
  ConnectionType,
  DeviceDetailDto,
  DiagramDto,
  HaCapabilitySuggestionDto,
  RESOURCE_LINK_GROUP_LABELS,
  ResourceLink,
  ResourceLinkGroup,
  ZigbeeCatalogMatchDto,
} from '@smart-home-inventory/shared';
import {
  mdiArrowLeftThin,
  mdiArrowRightThin,
  mdiBookOpenVariant,
  mdiClose,
  mdiDelete,
  mdiDevices,
  mdiOpenInNew,
  mdiPencil,
  mdiPlus,
} from '@mdi/js';
import {
  attachmentUrl,
  AttachmentsApi,
  CapabilitiesApi,
  ConnectionsApi,
  DevicesApi,
  DiagramsApi,
  HaApi,
  ZigbeeCatalogApi,
} from '../../core/api/api.services';
import { ConfirmService } from '../../core/confirm/confirm.service';
import { ToastService } from '../../core/toast/toast.service';
import { LocaleStore } from '../../core/locale/locale.store';
import { ReturnStore } from '../../core/navigation/return.store';
import { IconComponent } from '../../shared/ui/icon.component';
import { SourceBadgeComponent } from '../../shared/ui/source-badge.component';
import { OwnerItemsComponent } from '../attachments/owner-items.component';
import { ConnectionFormDialogComponent } from '../connections/connection-form-dialog.component';
import { ManualLookupDialogComponent } from './manual-lookup-dialog.component';

@Component({
  selector: 'app-device-detail-page',
  imports: [
    RouterLink,
    IconComponent,
    SourceBadgeComponent,
    OwnerItemsComponent,
    ConnectionFormDialogComponent,
    ManualLookupDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (device(); as d) {
      @if (returnTo(); as back) {
        <a class="back-link" [routerLink]="backPath(back.url)" [queryParams]="backQuery(back.url)">
          ← Back to {{ back.label }}
        </a>
      }
      <div class="header">
        <div class="title-block">
          @if (d.primaryImageId) {
            <img class="hero" [src]="imageUrl(d.primaryImageId)" alt="" />
          } @else {
            <div class="hero placeholder">
              <app-icon [path]="icons.devices" [size]="32" />
            </div>
          }
          <div>
            <h1>
              {{ d.name }}
              <app-source-badge [source]="d.source" />
            </h1>
            <span class="muted">
              {{ d.brand ?? d.manufacturer }} {{ d.model }}
              @if (d.areaName) {
                · <a [routerLink]="['/areas', d.areaId]">{{ d.areaName }}</a>
              }
              · {{ d.status }}
              @if (d.haOrphaned) {
                · <span class="warn">no longer in HA</span>
              }
              @if (d.integrations.length) {
                · via
                @for (i of d.integrations; track i) {
                  <span class="int-chip">{{ i }}</span>
                }
              }
            </span>
            @if (d.duplicates.length) {
              <div class="dup-banner">
                <strong>Possible duplicate.</strong>
                This may be the same hardware as
                @for (h of d.duplicates; track h.id; let last = $last) {
                  <a [routerLink]="['/devices', h.id]">{{ h.name }}</a>
                  <span class="muted">
                    ({{ h.integrations.join(', ') || 'added by you' }} ·
                    {{ h.reason === 'mac' ? 'same MAC address' : 'same name' }})</span
                  >{{ last ? '.' : ',' }}
                }
                Keep the copy from the device's own integration and use
                <em>Exclude from inventory</em> on the other.
              </div>
            }
            <div class="chips">
              @for (cap of d.capabilities; track cap.key) {
                <span class="chip" [title]="cap.notes ?? ''">{{ cap.label }}</span>
              }
            </div>
          </div>
        </div>
        <div class="header-actions">
          <a class="btn secondary" [routerLink]="['/devices', d.id, 'edit']">
            <app-icon [path]="icons.pencil" [size]="18" /> Edit
          </a>
          @if (d.haDeviceId) {
            <button
              class="btn secondary"
              (click)="excludeDevice()"
              title="Not a physical device — remove it and keep future syncs from adding it back"
            >
              Exclude from inventory
            </button>
          }
          <button class="btn danger" (click)="removeDevice()">
            <app-icon [path]="icons.delete" [size]="18" /> Delete
          </button>
        </div>
      </div>

      @if (zigbeeMatch(); as match) {
        @if (zigbeeSuggestionVisible()) {
          <div class="card section zigbee-suggestion">
            <div class="section-head">
              <h3>Suggested from Zigbee2MQTT</h3>
              <button class="btn icon-only" title="Dismiss" (click)="zigbeeMatch.set(null)">
                <app-icon [path]="icons.close" [size]="16" />
              </button>
            </div>
            <div class="zigbee-row">
              @if (match.imageUrl && !d.primaryImageId) {
                <img class="zigbee-thumb" [src]="match.imageUrl" alt="" />
              }
              <div class="zigbee-info">
                <div>{{ match.vendor }} {{ match.model }} — {{ match.description }}</div>
                <div class="chips">
                  @if (match.imageUrl && !d.primaryImageId) {
                    <button
                      class="btn secondary"
                      [disabled]="applyingImage()"
                      (click)="useZigbeeImage(d.id, match)"
                    >
                      Use as primary image
                    </button>
                  }
                  @if (match.suggestedCapabilities.length > 2) {
                    <button
                      class="btn secondary"
                      (click)="applyAllSuggested(d.id, match.suggestedCapabilities)"
                    >
                      Apply all
                    </button>
                  }
                  @for (cap of match.suggestedCapabilities; track cap.key) {
                    @if (hasCapability(d, cap.key)) {
                      <span class="chip muted">{{ cap.label }} ✓</span>
                    } @else {
                      <button class="chip chip-button" (click)="addSuggestedCapability(d.id, cap)">
                        + {{ cap.label }}
                      </button>
                    }
                  }
                </div>
              </div>
            </div>
          </div>
        }
      }

      @if (haSuggestion(); as suggestion) {
        @if (haSuggestionVisible()) {
          <div class="card section zigbee-suggestion">
            <div class="section-head">
              <h3>Suggested from Home Assistant</h3>
              <button class="btn icon-only" title="Dismiss" (click)="haSuggestion.set(null)">
                <app-icon [path]="icons.close" [size]="16" />
              </button>
            </div>
            <div class="chips">
              @if (suggestion.suggestedCapabilities.length > 2) {
                <button
                  class="btn secondary"
                  (click)="applyAllSuggested(d.id, suggestion.suggestedCapabilities)"
                >
                  Apply all
                </button>
              }
              @for (cap of suggestion.suggestedCapabilities; track cap.key) {
                @if (hasCapability(d, cap.key)) {
                  <span class="chip muted">{{ cap.label }} ✓</span>
                } @else {
                  <button class="chip chip-button" (click)="addSuggestedCapability(d.id, cap)">
                    + {{ cap.label }}
                  </button>
                }
              }
            </div>
          </div>
        }
      }

      <div class="card section">
        <h3>Details</h3>
        <dl>
          @if (d.brand && d.manufacturer) {
            <dt>Brand</dt>
            <dd>{{ d.brand }}</dd>
            <dt>Manufacturer</dt>
            <dd>{{ d.manufacturer }}</dd>
          }
          @if (d.serialNumber) {
            <dt>Serial number</dt>
            <dd>{{ d.serialNumber }}</dd>
          }
          @if (d.category) {
            <dt>Category</dt>
            <dd>{{ categoryLabel(d.category) }}</dd>
          }
          @if (d.location) {
            <dt>Kept at</dt>
            <dd>{{ d.areaName ? d.areaName + ' — ' : '' }}{{ d.location }}</dd>
          }
          @if (d.purchaseDate || d.purchasedFrom) {
            <dt>Purchased</dt>
            <dd>
              {{ d.purchaseDate?.slice(0, 10) }}
              @if (d.purchasePriceCents !== null) {
                for {{ localeStore.money(d.purchasePriceCents, d.purchaseCurrency) }}
              }
              @if (d.purchasedFrom) {
                at {{ d.purchasedFrom }}
              }
            </dd>
          }
          @if (d.productUrl) {
            <dt>Product link</dt>
            <dd>
              <a [href]="d.productUrl" target="_blank" rel="noopener">
                {{ d.productUrl }} <app-icon [path]="icons.openInNew" [size]="14" />
              </a>
            </dd>
          }
          @if (d.manualUrl) {
            <dt>User manual</dt>
            <dd>
              <a [href]="d.manualUrl" target="_blank" rel="noopener">
                {{ d.manualUrl }} <app-icon [path]="icons.openInNew" [size]="14" />
              </a>
            </dd>
          }
          @if (d.warrantyExpires || d.warrantyUrl) {
            <dt>Warranty</dt>
            <dd>
              @if (d.warrantyExpires) {
                {{ warrantyText(d.warrantyExpires) }}
              }
              @if (d.warrantyUrl) {
                <a [href]="d.warrantyUrl" target="_blank" rel="noopener">
                  {{ d.warrantyExpires ? 'details' : d.warrantyUrl }}
                  <app-icon [path]="icons.openInNew" [size]="14" />
                </a>
              }
            </dd>
          }
          @if (!d.haLinked || !d.onNetworkMap) {
            <dt>Smart home</dt>
            <dd class="muted">
              {{
                !d.haLinked && !d.onNetworkMap
                  ? 'General item — not linked to Home Assistant, not on the Network map'
                  : !d.haLinked
                    ? 'Not linked to Home Assistant'
                    : 'Not on the Network map'
              }}
            </dd>
          }
          @if (d.haDeviceId) {
            <dt>HA device</dt>
            <dd class="muted">{{ d.haDeviceId }}</dd>
          }
        </dl>
        @if (d.notes) {
          <p class="notes">{{ d.notes }}</p>
        }
      </div>

      @if (resourceGroups().length > 0) {
        <div class="card section">
          <div class="section-head">
            <h3>Resources</h3>
            <button class="btn secondary" (click)="manualDlg.open()">
              <app-icon [path]="icons.bookOpen" [size]="18" /> Find manual
            </button>
          </div>
          <div class="resource-groups">
            @for (group of resourceGroups(); track group.key) {
              <div class="resource-group">
                <span class="muted group-label">{{ group.label }}</span>
                <div class="chips">
                  @for (link of group.links; track link.url) {
                    <a class="chip chip-link" [href]="link.url" target="_blank" rel="noopener">
                      {{ link.label }} <app-icon [path]="icons.openInNew" [size]="12" />
                    </a>
                  }
                </div>
              </div>
            }
          </div>
          <p class="muted hint">
            Links open external search/parts sites for {{ d.brand ?? d.manufacturer }} {{ d.model }}.
            "Find manual" searches the web and attaches the PDF here.
          </p>
        </div>
      }

      <div class="card section">
        <div class="section-head">
          <h3>Connections ({{ d.connections.length }})</h3>
          <div class="section-actions">
            <button
              class="btn secondary"
              title="A non-smart device this one switches or drives (lamp on a smart plug, pump on a relay, AccuClean on the HVAC board)"
              (click)="openControls()"
            >
              <app-icon [path]="icons.plus" [size]="18" /> Controlled device
            </button>
            <button class="btn secondary" (click)="openConnection()">
              <app-icon [path]="icons.plus" [size]="18" /> Add
            </button>
          </div>
        </div>
        @if (d.connections.length > 0) {
          <table class="data">
            <tbody>
              @for (conn of d.connections; track conn.id) {
                <tr>
                  <td><span class="chip">{{ conn.type }}</span></td>
                  <td>
                    @if (conn.fromDeviceId === d.id) {
                      <app-icon [path]="icons.arrowRight" [size]="16" class="muted" />
                      <a [routerLink]="['/devices', conn.toDeviceId]">
                        {{ conn.toDeviceName }}
                      </a>
                    } @else {
                      <app-icon [path]="icons.arrowLeft" [size]="16" class="muted" />
                      <a [routerLink]="['/devices', conn.fromDeviceId]">
                        {{ conn.fromDeviceName }}
                      </a>
                    }
                  </td>
                  <td class="muted">{{ conn.label }}</td>
                  <td class="row-actions">
                    <button
                      class="btn icon-only"
                      title="Edit connection"
                      (click)="editingConnection.set(conn); connectionDialogOpen.set(true)"
                    >
                      <app-icon [path]="icons.pencil" [size]="18" />
                    </button>
                    <button
                      class="btn icon-only"
                      title="Delete connection"
                      (click)="removeConnection(conn)"
                    >
                      <app-icon [path]="icons.delete" [size]="18" />
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="muted">
            No connections. Wire this device to a breaker, coordinator, switch…
          </p>
        }
      </div>

      <div class="card section">
        <app-owner-items
          [owner]="{ deviceId: d.id }"
          [diagrams]="diagrams()"
          [attachments]="d.attachments"
          (changed)="load()"
        />
      </div>

      <app-connection-form-dialog
        [open]="connectionDialogOpen()"
        [fixedDevice]="d"
        [initialType]="connectionInitialType()"
        [fixedAsSource]="connectionInitialType() === 'controls'"
        [editing]="editingConnection()"
        (closed)="connectionDialogOpen.set(false); editingConnection.set(null)"
        (saved)="connectionDialogOpen.set(false); editingConnection.set(null); load()"
      />

      <app-manual-lookup-dialog
        #manualDlg
        [deviceId]="d.id"
        [initialQuery]="manualQuery()"
        (attached)="load()"
      />
    }
  `,
  styles: `
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .title-block {
      display: flex;
      gap: 16px;
      align-items: center;
    }
    .hero {
      width: 84px;
      height: 84px;
      border-radius: var(--ha-card-border-radius);
      object-fit: cover;
    }
    .hero.placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--secondary-background-color);
      color: var(--secondary-text-color);
    }
    h1 {
      margin-bottom: 2px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chips {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .header-actions {
      display: flex;
      gap: 4px;
    }
    .section {
      margin-bottom: 16px;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .zigbee-row {
      display: flex;
      gap: 12px;
    }
    .zigbee-thumb {
      width: 64px;
      height: 64px;
      object-fit: contain;
      border-radius: 6px;
      background: var(--secondary-background-color);
      flex-shrink: 0;
    }
    .zigbee-info {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }
    .chip-button {
      border: none;
      cursor: pointer;
      font: inherit;
    }
    .section-head h3 {
      margin: 0;
    }
    dl {
      display: grid;
      grid-template-columns: 160px 1fr;
      gap: 4px 16px;
      margin: 0;
    }
    dt {
      color: var(--secondary-text-color);
    }
    dd {
      margin: 0;
    }
    .notes {
      white-space: pre-wrap;
      border-top: 1px solid var(--divider-color);
      padding-top: 8px;
      margin: 12px 0 0;
    }
    .warn {
      color: var(--warning-color);
    }
    .row-actions {
      text-align: right;
    }
    .section-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .back-link {
      display: inline-block;
      margin-bottom: 8px;
      font-size: 0.9em;
    }
    .int-chip {
      display: inline-block;
      font-size: 11px;
      padding: 0 6px;
      margin-right: 3px;
      border-radius: 4px;
      background: var(--chip-background-color);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .dup-banner {
      margin-top: 8px;
      padding: 8px 10px;
      border-radius: 6px;
      font-size: 0.9em;
      background: color-mix(in srgb, var(--warning-color, #f9a825) 18%, transparent);
    }
    .resource-groups {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .group-label {
      font-size: 0.85em;
    }
    .chip-link {
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .hint {
      font-size: 0.85em;
      margin: 10px 0 0;
    }
  `,
})
export class DeviceDetailPageComponent implements OnInit {
  protected readonly categoryLabel = categoryLabel;

  /** "until 2027-05-01 (in 146 days)" / "ended 2025-01-01". */
  protected warrantyText(iso: string): string {
    const end = new Date(iso);
    const date = iso.slice(0, 10);
    const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
    if (days < 0) return `ended ${date}`;
    return `until ${date} (${days === 0 ? 'ends today' : `in ${days} day${days === 1 ? '' : 's'}`})`;
  }
  private readonly region = inject(RegionStore);
  private readonly devicesApi = inject(DevicesApi);
  private readonly connectionsApi = inject(ConnectionsApi);
  private readonly diagramsApi = inject(DiagramsApi);
  private readonly attachmentsApi = inject(AttachmentsApi);
  private readonly capabilitiesApi = inject(CapabilitiesApi);
  private readonly zigbeeCatalogApi = inject(ZigbeeCatalogApi);
  private readonly haApi = inject(HaApi);
  protected readonly localeStore = inject(LocaleStore);
  private readonly returnStore = inject(ReturnStore);
  protected readonly returnTo = computed(() => this.returnStore.for(this.device()?.id));

  protected backPath(url: string): string {
    return url.split('?')[0] || '/devices';
  }
  protected backQuery(url: string): Record<string, string> {
    const q = url.split('?')[1];
    const out: Record<string, string> = {};
    if (q) new URLSearchParams(q).forEach((v, k) => (out[k] = v));
    return out;
  }
  /** After delete/exclude: back to the list it was opened from, else Devices. */
  private leave(deviceId: string): void {
    const back = this.returnStore.for(deviceId);
    if (back) this.router.navigateByUrl(back.url);
    else this.router.navigate(['/devices']);
  }
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly deviceId = input.required<string>();

  protected readonly device = signal<DeviceDetailDto | null>(null);
  protected readonly diagrams = signal<DiagramDto[]>([]);
  protected readonly connectionDialogOpen = signal(false);
  protected readonly editingConnection = signal<ConnectionDto | null>(null);
  protected readonly connectionInitialType = signal<ConnectionType | ''>('');

  protected openConnection(): void {
    this.editingConnection.set(null);
    this.connectionInitialType.set('');
    this.connectionDialogOpen.set(true);
  }

  /** "Controlled device": this device → a non-smart one, type 'controls'. */
  protected openControls(): void {
    this.editingConnection.set(null);
    this.connectionInitialType.set('controls' as ConnectionType);
    this.connectionDialogOpen.set(true);
  }
  protected readonly zigbeeMatch = signal<ZigbeeCatalogMatchDto | null>(null);
  protected readonly haSuggestion = signal<HaCapabilitySuggestionDto | null>(null);
  protected readonly applyingImage = signal(false);

  /** Hides the card once every suggestion is either already on the device
   *  or, for the image, moot because a primary image already exists
   *  (whether it came from this suggestion or not). */
  protected readonly zigbeeSuggestionVisible = computed(() => {
    const match = this.zigbeeMatch();
    const d = this.device();
    if (!match || !d) return false;
    const allCapsApplied = match.suggestedCapabilities.every((c) => this.hasCapability(d, c.key));
    const imageDone = !match.imageUrl || !!d.primaryImageId;
    return !(allCapsApplied && imageDone);
  });

  protected readonly haSuggestionVisible = computed(() => {
    const suggestion = this.haSuggestion();
    const d = this.device();
    if (!suggestion || !d || suggestion.suggestedCapabilities.length === 0) return false;
    return !suggestion.suggestedCapabilities.every((c) => this.hasCapability(d, c.key));
  });

  /** External manual/parts/support links, grouped for display. Empty when
   *  the device has neither manufacturer nor model. */
  protected readonly resourceGroups = computed(() => {
    const d = this.device();
    if (!d) return [];
    const links = buildResourceLinks({
      manufacturer: d.manufacturer,
      brand: d.brand,
      model: d.model,
      category: d.category,
      region: this.region.links(),
    });
    const order: ResourceLinkGroup[] = ['docs', 'parts', 'support'];
    return order
      .map((key) => ({
        key,
        label: RESOURCE_LINK_GROUP_LABELS[key],
        links: links.filter((l: ResourceLink) => l.group === key),
      }))
      .filter((g) => g.links.length > 0);
  });

  protected readonly manualQuery = computed(() => {
    const d = this.device();
    if (!d) return '';
    const parts = [d.brand ?? d.manufacturer, d.model].map((p) => p?.trim()).filter(Boolean);
    return parts.length ? `${parts.join(' ')} manual` : '';
  });

  protected readonly icons = {
    pencil: mdiPencil,
    delete: mdiDelete,
    plus: mdiPlus,
    devices: mdiDevices,
    openInNew: mdiOpenInNew,
    arrowRight: mdiArrowRightThin,
    arrowLeft: mdiArrowLeftThin,
    close: mdiClose,
    bookOpen: mdiBookOpenVariant,
  };

  ngOnInit(): void {
    this.localeStore.ensureLoaded();
    this.load();
  }

  protected imageUrl = (id: string) => attachmentUrl(id, true);

  protected load(): void {
    this.devicesApi.get(this.deviceId()).subscribe((device) => {
      this.device.set(device);
      this.zigbeeMatch.set(null);
      this.haSuggestion.set(null);
      if (device.model?.trim()) {
        this.zigbeeCatalogApi.match(device.model).subscribe((match) => this.zigbeeMatch.set(match));
      }
      if (device.haDeviceId) {
        this.haApi
          .capabilitySuggestions(device.id)
          .subscribe((suggestion) => this.haSuggestion.set(suggestion));
      }
    });
    this.diagramsApi.list({ deviceId: this.deviceId() }).subscribe((d) => this.diagrams.set(d));
  }

  protected hasCapability(device: DeviceDetailDto, key: string): boolean {
    return device.capabilities.some((c) => c.key === key);
  }

  protected addSuggestedCapability(deviceId: string, cap: { key: string; label: string }): void {
    this.capabilitiesApi.setForDevice(deviceId, cap.key).subscribe(() => this.load());
  }

  protected applyAllSuggested(deviceId: string, caps: Array<{ key: string; label: string }>): void {
    const device = this.device();
    const pending = caps.filter((c) => !device || !this.hasCapability(device, c.key));
    if (pending.length === 0) return;
    forkJoin(pending.map((c) => this.capabilitiesApi.setForDevice(deviceId, c.key))).subscribe(() =>
      this.load()
    );
  }

  protected useZigbeeImage(deviceId: string, match: ZigbeeCatalogMatchDto): void {
    const url = match.imageUrl;
    if (!url) return;
    this.applyingImage.set(true);
    fetch(url)
      .then((res) => res.blob())
      .then((blob) => {
        const filename = url.split('/').pop() || `${match.model}.png`;
        const file = new File([blob], filename, { type: blob.type });
        this.attachmentsApi
          .upload({ deviceId }, file, 'image', `${match.vendor} ${match.model}`)
          .subscribe({
            next: (event) => {
              if (event.type === HttpEventType.Response && event.body) {
                this.devicesApi.setPrimaryImage(deviceId, event.body.id).subscribe(() => {
                  this.applyingImage.set(false);
                  this.toast.success('Primary image set');
                  this.load();
                });
              }
            },
            error: () => this.applyingImage.set(false),
          });
      })
      .catch(() => {
        this.applyingImage.set(false);
        this.toast.error('Could not fetch the image from Zigbee2MQTT');
      });
  }

  protected async removeConnection(conn: ConnectionDto): Promise<void> {
    const confirmed = await this.confirm.ask(
      `Delete this ${conn.type} connection?`,
      { confirmLabel: 'Delete' }
    );
    if (!confirmed) return;
    this.connectionsApi.remove(conn.id).subscribe(() => this.load());
  }

  protected async excludeDevice(): Promise<void> {
    const device = this.device();
    if (!device) return;
    const confirmed = await this.confirm.ask(
      `Exclude "${device.name}" from the inventory? It's removed now (with any attachments and connections) and future Home Assistant syncs won't add it back. You can undo this in Settings → Physical devices only.`,
      { confirmLabel: 'Exclude', skipKey: 'exclude-device' }
    );
    if (!confirmed) return;
    this.haApi.excludeDevice(device.id).subscribe(() => {
      this.toast.success(`Excluded ${device.name}`);
      this.leave(device.id);
    });
  }

  protected async removeDevice(): Promise<void> {
    const device = this.device();
    if (!device) return;
    const confirmed = await this.confirm.ask(
      `Delete device "${device.name}" including its attachments and connections?`,
      { confirmLabel: 'Delete' }
    );
    if (!confirmed) return;
    this.devicesApi.remove(device.id).subscribe(() => {
      this.toast.success('Device deleted');
      this.leave(device.id);
    });
  }
}
