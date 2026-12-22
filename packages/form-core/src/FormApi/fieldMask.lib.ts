import { compareDeep } from '@tanstack/store'
import { concatenateFieldNames } from '../utils.lib'
import type { AnyInternalFieldApi } from '../FieldApi/FieldApi.lib'
import type { InternalRootFieldApi } from '../FieldApi/RootFieldApi.lib'

/** Lists the highest fields marked dirty. A listed field covers its subfields. */
export function getDirtyFieldNames(
  node: AnyInternalFieldApi | InternalRootFieldApi,
): Array<string> {
  if (!node._isRoot && node._getBaseMeta().isDirty) return [node.name]
  return node._children.flatMap(getDirtyFieldNames)
}

/**
 * Lists the deepest paths where `value` differs from `defaultValue`.
 * Reads values instead of field nodes, since unmounted fields can differ too.
 * An empty path stands for the whole form.
 */
export function getNonDefaultFieldNames(
  defaultValue: any,
  value: any,
  name = '',
  parents: Array<unknown> = [],
): Array<string> {
  if (compareDeep(defaultValue, value)) return []
  // Cyclic values have no deepest path.
  if (parents.includes(value)) return [name]

  const isArray = Array.isArray(value)
  // Indices only line up with the defaults while the length is unchanged.
  const hasComparableKeys = isArray
    ? Array.isArray(defaultValue) && defaultValue.length === value.length
    : isPlainObject(defaultValue) && isPlainObject(value)
  if (!hasComparableKeys) return [name]

  const path = [...parents, value]
  const keys = Object.keys({ ...defaultValue, ...value })
  const names = keys.flatMap((key) => {
    const childName = isArray
      ? `${name}[${key}]`
      : concatenateFieldNames(name, key)
    const childNames =
      hasOwn(defaultValue, key) && hasOwn(value, key)
        ? getNonDefaultFieldNames(
            defaultValue[key],
            value[key],
            childName,
            path,
          )
        : [childName]
    // Paths cannot express keys such as `a.b` or ``, so list the parent.
    const isPathKey = (isArray ? /^\d+$/ : /^[^.[\]]+$/).test(key)
    return childNames.length > 0 && !isPathKey ? [name] : childNames
  })

  // A listed parent covers all of its subfields.
  return names.length > 0 && !names.includes(name) ? names : [name]
}

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function isPlainObject(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
