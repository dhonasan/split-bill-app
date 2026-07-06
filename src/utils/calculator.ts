import { Item, Person } from '../types'

export const calculateTotals = (items: Item[], people: Person[]): Record<string, number> => {
  const totals: Record<string, number> = {}

  // Initialize totals for each person
  people.forEach(person => {
    totals[person.id] = 0
  })

  items.forEach(item => {
    const sharerCount = item.sharedBy.length
    if (sharerCount > 0) {
      const splitAmount = item.price / sharerCount
      item.sharedBy.forEach(personId => {
        if (totals[personId] !== undefined) {
          totals[personId] += splitAmount
        }
      })
    }
  })

  return totals
}

export const formatCurrency = (amount: number): string => {
  return amount.toLocaleString('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
