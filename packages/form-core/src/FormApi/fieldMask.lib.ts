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
  defaultValue: unknown,
  value: unknown,
  name = '',
  parents: Array<unknown> = [],
): Array<string> {
  if (compareDeep(defaultValue, value)) return []
  // Cyclic values have no deepest path.
  if (parents.includes(value)) return [name]

  const path = [...parents, value]
  let names: Array<string> = []
  if (Array.isArray(defaultValue) && Array.isArray(value)) {
    // Indices only line up with the defaults while the length is unchanged.
    if (defaultValue.length === value.length) {
      // `Array.from` keeps holes, which `flatMap` would skip.
      names = Array.from(value).flatMap((item, index) =>
        getNonDefaultFieldNames(
          defaultValue[index],
          item,
          `${name}[${index}]`,
          path,
        ),
      )
    }
  } else if (isPlainObject(defaultValue) && isPlainObject(value)) {
    names = Object.keys({ ...defaultValue, ...value }).flatMap((key) => {
      const childName = concatenateFieldNames(name, key)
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
      const isPathKey = /^[^.[\]]+$/.test(key)
      return childNames.length > 0 && !isPathKey ? [name] : childNames
    })
  }

  // A listed parent covers all of its subfields.
  return names.length > 0 && !names.includes(name) ? names : [name]
}

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
