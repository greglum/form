import { describe, expectTypeOf, it } from 'vitest'
import type { DeepKeys, FormApi, ScopedErrorTypes } from '../../src'

type FormData = { name: string; people: Array<{ age: number }> }

declare const form: FormApi<FormData, ScopedErrorTypes>

describe('getFieldMask', () => {
  it('returns field paths, or an empty path for the whole form', () => {
    const mask = form.getFieldMask('dirty')

    expectTypeOf(mask).toEqualTypeOf<Array<DeepKeys<FormData> | ''>>()
    expectTypeOf(mask).toEqualTypeOf<
      Array<
        '' | 'name' | 'people' | `people[${number}]` | `people[${number}].age`
      >
    >()
    mask.map((path) =>
      path === '' ? form.state.values : form.getFieldValue(path),
    )
    // @ts-expect-error The whole form is not a field, so callers must handle it.
    mask.map((path) => form.getFieldValue(path))
  })

  it('only accepts known modes', () => {
    form.getFieldMask('non-default')
    // @ts-expect-error Unknown modes are rejected.
    form.getFieldMask('touched')
    // @ts-expect-error The mode is required.
    form.getFieldMask()
  })
})
