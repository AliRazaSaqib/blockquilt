/**
 * Reads `map[key]` only when `key` is the map's own property.
 *
 * Use it whenever the key comes from model output (column keys, field names,
 * block types): a plain `map[key]` would otherwise find inherited members such
 * as `toString` or `constructor` on Object.prototype.
 */
export function ownValue<T>(map: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}
