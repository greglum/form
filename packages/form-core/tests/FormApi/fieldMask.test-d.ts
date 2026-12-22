import { describe, expectTypeOf, it } from 'vitest'
import type {
  DeepKeys,
  FieldMaskMode,
  FormApi,
  ScopedErrorTypes,
} from '../../src'

type FormData = { name: string; people: Array<{ age: number }> }

declare const form: FormApi<FormData, ScopedErrorTypes>

describe('getFieldMask', () => {
  it('returns dirty field paths that other form methods accept', () => {
    const mask = form.getFieldMask('dirty')

    expectTypeOf(mask).toEqualTypeOf<Array<DeepKeys<FormData>>>()
    mask.map((path) => form.getFieldValue(path))
  })

  it('adds an empty path for the whole form to non-default paths', () => {
    const mask = form.getFieldMask('non-default')

    expectTypeOf(mask).toEqualTypeOf<Array<DeepKeys<FormData> | ''>>()
    expectTypeOf(form.getFieldMask({} as FieldMaskMode)).toEqualTypeOf(mask)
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
