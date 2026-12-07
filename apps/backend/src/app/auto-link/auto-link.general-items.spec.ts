import { AutoLinkService } from './auto-link.service';

/** General items (tools, a lawnmower) must never reach the Network map. */
describe('AutoLinkService.graph — general items', () => {
  it('asks only for map devices and drops links that touch hidden items', async () => {
    const findMany = jest.fn(async () => [
      {
        id: 'router',
        name: 'Router',
        category: 'network',
        brand: null,
        manufacturer: null,
        model: null,
        source: 'ha',
        area: null,
      },
      {
        id: 'tv',
        name: 'TV',
        category: 'media',
        brand: null,
        manufacturer: null,
        model: null,
        source: 'ha',
        area: null,
      },
    ]);
    const prisma = {
      device: { findMany },
      connection: {
        findMany: jest.fn(async () => [
          {
            id: 'c1',
            type: 'wifi',
            fromDeviceId: 'router',
            toDeviceId: 'tv',
            label: null,
            metadata: null,
          },
          // charger outlet → mower: the mower is not on the map
          {
            id: 'c2',
            type: 'mains_120v',
            fromDeviceId: 'outlet',
            toDeviceId: 'mower',
            label: null,
            metadata: null,
          },
          {
            id: 'c3',
            type: 'ethernet',
            fromDeviceId: 'router',
            toDeviceId: 'mower',
            label: null,
            metadata: null,
          },
        ]),
      },
    };
    const svc = Object.create(AutoLinkService.prototype) as AutoLinkService;
    (svc as unknown as { prisma: unknown }).prisma = prisma;
    (svc as unknown as { connectionTypes: unknown }).connectionTypes = {
      list: async () => [],
    };

    const g = await svc.graph();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { onNetworkMap: true } }),
    );
    expect(g.nodes.map((n) => n.id)).toEqual(['router', 'tv']);
    expect(g.edges.map((e) => e.id)).toEqual(['c1']);
    // router only controls on-map devices, so it still counts as a controller
    expect(g.nodes.find((n) => n.id === 'router')?.isController).toBe(true);
  });
});
