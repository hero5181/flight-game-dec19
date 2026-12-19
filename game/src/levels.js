// The five sorties of the Ember Run, dawn harbour to the peak at night.
// Each palette drives the whole frame: sky bands, sea, terrain and light.
export const LEVELS = [
  {
    name: 'Ember Harbour', sub: 'Thread the harbour rings before the lamps go out',
    rings: 6, crows: 2, rocks: 3, wind: 0, fuel: 100, length: 2600, heading: 42,
    sky: ['#2b3a6e', '#7a4a7e', '#e07856', '#f7b267'], sun: '#ffd98a', sunY: 300,
    sea: '#27567a', seaHi: '#4d8fb5', land: '#3d6b4f', landHi: '#6fae6a', rock: '#5b4a5e',
    cloud: 'rgba(255,214,190,0.55)', fog: 'rgba(247,178,103,0.16)', night: 0,
  },
  {
    name: 'Kite Canyon', sub: 'Gusts funnel between the walls — bank early, bank gently',
    rings: 7, crows: 3, rocks: 6, wind: 14, fuel: 95, length: 3000, heading: 96,
    sky: ['#3a6ea8', '#6fa8c8', '#cfe3d8', '#f2d492'], sun: '#fff3c4', sunY: 150,
    sea: '#8a6a48', seaHi: '#c19a63', land: '#a05c3c', landHi: '#d08a52', rock: '#7a4632',
    cloud: 'rgba(255,255,255,0.65)', fog: 'rgba(242,212,146,0.14)', night: 0, canyon: true,
  },
  {
    name: 'Storm Reef', sub: 'Crows ride the squall. Your flare is your only argument',
    rings: 7, crows: 5, rocks: 5, wind: 22, fuel: 90, length: 3200, heading: 168,
    sky: ['#1d2738', '#33465e', '#5d7488', '#93a8ae'], sun: '#cfd8d4', sunY: 190,
    sea: '#17384a', seaHi: '#2e5f74', land: '#2c4a44', landHi: '#4a7a66', rock: '#33404e',
    cloud: 'rgba(180,196,205,0.5)', fog: 'rgba(147,168,174,0.22)', night: 0.35, rain: true,
  },
  {
    name: 'Night Market', sub: 'A thousand lanterns, one lit runway. Follow the gold rings',
    rings: 8, crows: 4, rocks: 4, wind: 8, fuel: 92, length: 3400, heading: 231,
    sky: ['#0d1230', '#1d2450', '#3a2d63', '#7a3d63'], sun: '#f4ead2', sunY: 120,
    sea: '#14283f', seaHi: '#274a63', land: '#1f3a33', landHi: '#38604c', rock: '#2c2a44',
    cloud: 'rgba(150,150,200,0.35)', fog: 'rgba(122,61,99,0.18)', night: 1, lanterns: true,
  },
  {
    name: 'Ember Peak', sub: 'The Gale Warden guards the last fire. Land it home',
    rings: 8, crows: 3, rocks: 7, wind: 18, fuel: 96, length: 3600, heading: 318,
    sky: ['#241a3e', '#5e2d52', '#c2513f', '#f28c4b'], sun: '#ffb36b', sunY: 330,
    sea: '#3a2c4a', seaHi: '#6e4a63', land: '#4a3348', landHi: '#8a5a52', rock: '#3d2c40',
    cloud: 'rgba(255,190,160,0.45)', fog: 'rgba(242,140,75,0.16)', night: 0.55, boss: true,
  },
];

export const UPGRADES = [
  { id: 'engine', name: 'Ember Engine', icon: 'ENG', text: '+18 kt top speed, climbs harder' },
  { id: 'wings', name: 'Kite Wings', icon: 'WNG', text: 'Bank and pitch answer 35% faster' },
  { id: 'tank', name: 'Long Tank', icon: 'TNK', text: '+30 fuel now and every sortie' },
  { id: 'hull', name: 'Patch & Polish', icon: 'HUL', text: 'Restore 45 hull, +15 max hull' },
  { id: 'flare', name: 'Sun Flare', icon: 'FLR', text: 'Flare scares crows twice as far' },
  { id: 'magnet', name: 'Ember Magnet', icon: 'MAG', text: 'Loose embers drift to your lanterns' },
];
