import { describe, expect, it } from 'vitest'
import { InternalFormApi } from '../../src/FormApi/FormApi.lib'

const ada = { name: 'Ada', age: 36 }
const grace = { name: 'Grace', age: 45 }

function createPeopleForm() {
  return new InternalFormApi({ defaultValues: { people: [ada, grace] } })
}

describe('InternalFormApi - getFieldMask', () => {
  it('lists changed nested fields that were never mounted', () => {
    const form = new InternalFormApi({
      defaultValues: { title: '', user: { name: '', address: { city: '' } } },
    })
    expect(form.getFieldMask('dirty')).toEqual([])
    expect(form.getFieldMask('non-default')).toEqual([])

    form.setFieldValue('user.address.city', 'Paris')

    expect(form.getFieldMask('dirty')).toEqual(['user.address.city'])
    expect(form.getFieldMask('non-default')).toEqual(['user.address.city'])
  })

  it('covers dirty subfields with their dirty parent', () => {
    const form = new InternalFormApi({
      defaultValues: { user: { first: '', last: '' } },
    })
    form.setFieldValue('user.first', 'Ada')
    form.setFieldValue('user', { first: 'Ada', last: '' })

    expect(form.getFieldMask('dirty')).toEqual(['user'])
    expect(form.getFieldMask('non-default')).toEqual(['user.first'])
  })

  it('keeps a field dirty after it returns to its default', () => {
    const form = new InternalFormApi({ defaultValues: { name: '', age: 0 } })
    form.setFieldValue('name', 'Ada')
    form.setFieldValue('name', '')

    expect(form.getFieldMask('dirty')).toEqual(['name'])
    expect(form.getFieldMask('non-default')).toEqual([])
  })

  it('separates values set without marking the field dirty', () => {
    const form = new InternalFormApi({ defaultValues: { name: '' } })
    form.setFieldValue('name', 'Ada', { markAsDirty: false })

    expect(form.getFieldMask('dirty')).toEqual([])
    expect(form.getFieldMask('non-default')).toEqual(['name'])
  })

  describe('arrays', () => {
    it('lists the field changed inside an element', () => {
      const form = createPeopleForm()
      form.setFieldValue('people[1].name', 'Linus')

      expect(form.getFieldMask('dirty')).toEqual(['people[1].name'])
      expect(form.getFieldMask('non-default')).toEqual(['people[1].name'])
    })

    it('lists the array after an element is added', () => {
      const form = createPeopleForm()
      form.setFieldValue('people[0].name', 'Linus')
      form.pushFieldValue('people', { name: 'Alan', age: 41 })

      expect(form.getFieldMask('dirty')).toEqual(['people'])
      expect(form.getFieldMask('non-default')).toEqual(['people'])
    })

    it('lists the array after an element is removed', () => {
      const form = createPeopleForm()
      form.setFieldValue('people[1].name', 'Linus')
      form.removeFieldValue('people', 0)

      expect(form.getFieldMask('dirty')).toEqual(['people'])
      expect(form.getFieldMask('non-default')).toEqual(['people'])
    })

    it('lists the indices that differ after a reorder', () => {
      const form = createPeopleForm()
      form.swapFieldValues('people', 0, 1)

      expect(form.getFieldMask('dirty')).toEqual(['people'])
      expect(form.getFieldMask('non-default')).toEqual([
        'people[0].name',
        'people[0].age',
        'people[1].name',
        'people[1].age',
      ])

      form.swapFieldValues('people', 0, 1)
      expect(form.getFieldMask('dirty')).toEqual(['people'])
      expect(form.getFieldMask('non-default')).toEqual([])
    })
  })

  describe('reset', () => {
    it('is empty after the form resets', () => {
      const form = createPeopleForm()
      form.setFieldValue('people[0].name', 'Linus')
      form.reset()

      expect(form.getFieldMask('dirty')).toEqual([])
      expect(form.getFieldMask('non-default')).toEqual([])
    })

    it('compares reset values with the defaults that were kept', () => {
      const form = new InternalFormApi({ defaultValues: { name: '', age: 0 } })
      form.reset({ name: 'Ada', age: 0 }, { updateDefaultValues: false })

      expect(form.getFieldMask('dirty')).toEqual([])
      expect(form.getFieldMask('non-default')).toEqual(['name'])
    })

    it('drops a single field after it resets', () => {
      const form = new InternalFormApi({ defaultValues: { name: '', age: 0 } })
      form.setFieldValue('name', 'Ada')
      form.setFieldValue('age', 36)
      form.resetField('name')

      expect(form.getFieldMask('dirty')).toEqual(['age'])
      expect(form.getFieldMask('non-default')).toEqual(['age'])
    })
  })

  // The mask must be empty exactly when `isDefaultValue` is true.
  it.each<{
    name: string
    defaults: Record<string, any>
    values: Record<string, any>
    mask: Array<string>
  }>([
    {
      name: 'equal dates',
      defaults: { at: new Date(0) },
      values: { at: new Date(0) },
      mask: [],
    },
    {
      name: 'different dates',
      defaults: { at: new Date(0) },
      values: { at: new Date(1) },
      mask: ['at'],
    },
    {
      name: 'a null default',
      defaults: { user: null },
      values: { user: { name: 'Ada' } },
      mask: ['user'],
    },
    {
      name: 'an added key',
      defaults: { user: {} },
      values: { user: { name: 'Ada' } },
      mask: ['user.name'],
    },
    {
      name: 'an added key without a value',
      defaults: { user: {} },
      values: { user: { name: undefined } },
      mask: ['user.name'],
    },
    {
      name: 'a removed key',
      defaults: { user: { name: 'Ada', age: 36 } },
      values: { user: { age: 36 } },
      mask: ['user.name'],
    },
    {
      name: 'record keys that a field path cannot express',
      defaults: { roles: { 'ada@example.com': 'user' } },
      values: { roles: { 'ada@example.com': 'admin' } },
      mask: ['roles'],
    },
    {
      name: 'differences that no subfield can name',
      defaults: { tagged: { [Symbol.for('tag')]: 1 } },
      values: { tagged: { [Symbol.for('tag')]: 2 } },
      mask: ['tagged'],
    },
  ])('compares $name', ({ defaults, values, mask }) => {
    const form = new InternalFormApi({ defaultValues: defaults })
    form.reset(values, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(mask)
    expect(form.state.isDefaultValue).toBe(mask.length === 0)
  })

  it('lists other changes next to an unchanged key that no path can express', () => {
    const form = new InternalFormApi({
      defaultValues: { 'a.b': 1, name: 'Ada' },
    })
    form.reset({ 'a.b': 1, name: 'Grace' }, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(['name'])
  })

  it('lists only the parent when the value of an empty key changes', () => {
    const form = new InternalFormApi({
      defaultValues: { map: { '': 'a', ok: 1 } },
    })
    form.reset({ map: { '': 'b', ok: 2 } }, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(['map'])
  })

  it('lists an added key that shares its name with an inherited member', () => {
    const { toString } = Object.prototype
    const form = new InternalFormApi<{ map: Record<string, unknown> }>({
      defaultValues: { map: { ok: 1 } },
    })
    form.reset({ map: { ok: 2, toString } }, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(['map.ok', 'map.toString'])
  })

  it('stops where a changed value refers back to itself', () => {
    type Node = { name: string; self?: Node }
    const createNode = (name: string) => {
      const node: Node = { name }
      node.self = node
      return node
    }
    const form = new InternalFormApi({ defaultValues: createNode('Ada') })
    form.reset(createNode('Grace'), { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(['name', 'self'])
  })

  it('lists an index that became an array hole', () => {
    const form = new InternalFormApi({ defaultValues: { list: [1, 2, 3] } })
    const list = [1, 99, 3]
    delete list[0]
    form.reset({ list }, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual(['list[0]', 'list[1]'])
  })

  it('tells an array hole on either side from an undefined element', () => {
    const filled = [undefined, 2, 3]
    const holed = [undefined, 99, 3]
    delete holed[0]

    for (const [defaults, list] of [
      [filled, holed],
      [holed, filled],
    ]) {
      const form = new InternalFormApi({ defaultValues: { list: defaults } })
      form.reset({ list }, { updateDefaultValues: false })

      expect(form.getFieldMask('non-default')).toEqual(['list[0]', 'list[1]'])
    }
  })

  it('lists the whole form as an empty path when no field path fits', () => {
    const form = new InternalFormApi({ defaultValues: { 'a.b': 1, ok: 1 } })
    form.reset({ 'a.b': 2, ok: 2 }, { updateDefaultValues: false })

    expect(form.getFieldMask('non-default')).toEqual([''])
    expect(form.getFieldValue('')).toBe(form.state.values)
    expect(() => form.setFieldValue('', {})).toThrow()
  })
})
