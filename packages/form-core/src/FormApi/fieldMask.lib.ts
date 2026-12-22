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
 */
export function getNonDefaultFieldNames(
  defaultValue: unknown,
  value: unknown,
  name = '',
): Array<string> {
  if (compareDeep(defaultValue, value)) return []

  let names: Array<string> = []
  if (Array.isArray(defaultValue) && Array.isArray(value)) {
    // Indices only line up with the defaults while the length is unchanged.
    if (defaultValue.length === value.length) {
      names = value.flatMap((item, index) =>
        getNonDefaultFieldNames(defaultValue[index], item, `${name}[${index}]`),
      )
    }
  } else if (isPlainObject(defaultValue) && isPlainObject(value)) {
    const keys = Object.keys({ ...defaultValue, ...value })
    // Paths cannot express keys such as `a.b`, so list the parent instead.
    if (!keys.some((key) => /[.[\]]/.test(key))) {
      names = keys.flatMap((key) => {
        const childName = concatenateFieldNames(name, key)
        return key in defaultValue && key in value
          ? getNonDefaultFieldNames(defaultValue[key], value[key], childName)
          : [childName]
      })
    }
  }

  return names.length > 0 ? names : [name]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
