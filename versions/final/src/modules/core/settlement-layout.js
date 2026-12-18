// Pure coordinate plan for level settlements and their connected landmarks.
// This module deliberately performs no random draws and creates no render objects.
export function createSettlementLayout({ sites, mirror }) {
  if (!sites || typeof sites !== 'object') throw new TypeError('sites must be an object');
  if (mirror !== -1 && mirror !== 1) throw new TypeError('mirror must be -1 or 1');
  for (const id of ['house', 'farm', 'well', 'grove', 'mill', 'camp']) {
    const site = sites[id];
    if (!site || !['x', 'y', 'z'].every(key => Number.isFinite(site[key]))) {
      throw new TypeError(`sites.${id} must contain finite x, y and z coordinates`);
    }
  }
  const { house, farm, well, grove, mill, camp } = sites;
  const millBalcony = { x: mill.x - mirror * 4.67, y: mill.y + 3.03, z: mill.z };
  const wellBench = { x: well.x - 3.35, y: well.y + 1.15, z: well.z + 2.76 };
  const groveLantern = { x: grove.x + 1.45, y: grove.y + 0.68, z: grove.z + 4.37 };
  return {
    house: { entrance: { x: house.x, y: house.y + 1.12, z: house.z + 7.6 / 2 } },
    farm: {
      entrance: { x: farm.x, y: farm.y + 1.12, z: farm.z + 7.6 / 2 },
      bread: { x: farm.x + mirror * 7.55, y: farm.y + 0.8, z: farm.z + 5.24 },
      cropCenter: { x: farm.x - mirror * 9.6, z: farm.z },
      silo: Array.from({ length: 3 }, (_, i) => ({ x: farm.x + mirror * (6.5 + i * 2.1), z: farm.z - 5 })),
      horse: { x: farm.x + mirror * 7.6, z: farm.z + 1.3 }
    },
    well: {
      bench: wellBench,
      herb: { x: well.x + 3.1, z: well.z + 2.18 },
      lantern: wellBench
    },
    grove: {
      lantern: groveLantern,
      geese: Array.from({ length: 3 }, (_, i) => {
        const angle = i * Math.PI * 2 / 3;
        return { x: groveLantern.x + Math.cos(angle) * 2.14, z: groveLantern.z + Math.sin(angle) * 2.14, angle, phase: i * 1.7 };
      })
    },
    mill: {
      balcony: millBalcony,
      ramp: { x: millBalcony.x, y: mill.y, z: mill.z + 12.8 },
      lantern: { x: millBalcony.x, y: mill.y + 3.81, z: mill.z }
    },
    camp: { center: { x: camp.x, y: camp.y, z: camp.z } },
    village: { keeper: { x: -1.6 * mirror, z: 61.2 }, cart: { x: mirror * 5.3, z: 65.1 } }
  };
}
