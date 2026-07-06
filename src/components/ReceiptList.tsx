import React from 'react'
import { Item, Person } from '../types'

interface ReceiptListProps {
  items: Item[]
  people: Person[]
  onDeleteItem: (id: string) => void
  onToggleShare: (itemId: string, personId: string) => void
  onPriceChange: (id: string, newPrice: number) => void
}

export const ReceiptList: React.FC<ReceiptListProps> = ({ items, people, onDeleteItem, onToggleShare, onPriceChange }) => {
  return (
    <ul className="receipt-list">
      {items.map(item => (
        <li key={item.id} className="receipt-item">
          <div className="item-main">
            <span>{item.name}</span>
            <div className="price-input-wrapper">
              <span>£</span>
              <input
                type="number"
                step="0.01"
                value={item.price}
                onChange={(e) => onPriceChange(item.id, parseFloat(e.target.value) || 0)}
                className="item-price-input"
              />
            </div>
          </div>
          <div className="item-details" style={{ marginTop: '5px' }}>
            <div className="sharer-select" style={{ justifyContent: 'flex-start', flex: 1, gap: '4px' }}>
              {people.map(person => {
                const isActive = item.sharedBy.includes(person.id)
                return (
                  <button
                    key={person.id}
                    className={`sharer-btn ${isActive ? 'active' : ''}`}
                    onClick={() => onToggleShare(item.id, person.id)}
                    style={{
                      fontSize: '0.7rem',
                      padding: '2px 6px',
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
            <button
              className="delete-btn"
              onClick={() => onDeleteItem(item.id)}
              aria-label="Delete item"
            >
              [x]
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
