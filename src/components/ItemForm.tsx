import React, { useState } from 'react'
import { Person } from '../types'

interface ItemFormProps {
  people: Person[]
  onAddItem: (name: string, price: number, sharedBy: string[]) => void
}

export const ItemForm: React.FC<ItemFormProps> = ({ people, onAddItem }) => {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [sharedBy, setSharedBy] = useState<string[]>(people.map(p => p.id))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const numericPrice = parseFloat(price)
    if (!name || isNaN(numericPrice) || sharedBy.length === 0) return

    onAddItem(name, numericPrice, sharedBy)

    // Reset form but keep sharers
    setName('')
    setPrice('')
  }

  const toggleSharer = (personId: string) => {
    setSharedBy(prev => {
      if (prev.includes(personId)) {
        return prev.filter(id => id !== personId)
      } else {
        return [...prev, personId]
      }
    })
  }

  const selectAll = () => {
    setSharedBy(people.map(p => p.id))
  }

  return (
    <form className="item-form" onSubmit={handleSubmit}>
      <div className="form-row">
        <input
          className="form-input"
          type="text"
          placeholder="Item Name"
          value={name}
          onChange={e => setName(e.target.value)}
          required
        />
        <input
          className="form-input price-input"
          type="number"
          step="0.01"
          placeholder="0.00"
          value={price}
          onChange={e => setPrice(e.target.value)}
          required
        />
      </div>

      <div className="sharer-select" style={{ gap: '6px' }}>
        <button type="button" className="sharer-btn" onClick={selectAll}>
          All
        </button>
        {people.map(person => {
          const isActive = sharedBy.includes(person.id)
          return (
            <button
              key={person.id}
              type="button"
              className={`sharer-btn ${isActive ? 'active' : ''}`}
              onClick={() => toggleSharer(person.id)}
              style={{
                opacity: isActive ? 1 : 0.5,
                textDecoration: isActive ? 'none' : 'line-through',
                backgroundColor: isActive ? 'var(--lidl-blue)' : '#eee',
                color: isActive ? 'white' : '#666',
                borderColor: isActive ? 'var(--lidl-blue)' : '#ccc'
              }}
            >
              {isActive ? '✓ ' : ''}{person.name}
            </button>
          )
        })}
      </div>

      <button className="add-btn" type="submit">Add Item</button>
    </form>
  )
}
