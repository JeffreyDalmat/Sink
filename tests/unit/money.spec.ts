import { parseEuros } from '../../src/lib/money'

describe('parseEuros', () => {
  it.each([
    ['1500', 150_000],
    ['1 500,50 €', 150_050],
    ['19.99', 1999],
    ['', null],
    ['1.500,00', null],
    ['abc', null],
  ])('reads %j', (value, cents) => {
    expect(parseEuros(value)).toBe(cents)
  })
})
