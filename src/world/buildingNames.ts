/** Whether a building has a name of its own, not only a number, a letter or the placeholder of the map data. */
export const hasOwnName = (name: string): boolean => !name.startsWith('OSM Building') && /\p{L}{3}/u.test(name);
