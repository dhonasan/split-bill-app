import { useState, useMemo } from 'react'
import { Item, Person } from './types'
import { ItemForm } from './components/ItemForm'
import { ReceiptList } from './components/ReceiptList'
import { calculateTotals, formatCurrency } from './utils/calculator'
import { DEFAULT_GEMINI_MODEL, scanReceiptWithGemini } from './utils/geminiScanner'
import './index.css'

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY?.trim() || ''
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).substring(2, 9)
}

const INITIAL_PEOPLE: Person[] = [
  { id: 'p1', name: 'Me' },
  { id: 'p2', name: 'People 1' },
  { id: 'p3', name: 'People 2' },
]

function App() {
  const [items, setItems] = useState<Item[]>([])
  const [people, setPeople] = useState<Person[]>(INITIAL_PEOPLE)
  const [isProcessing, setIsProcessing] = useState(false)
  const [debugText, setDebugText] = useState<string>('')


  const handleAddItem = (name: string, price: number, sharedBy: string[]) => {
    const newItem: Item = {
      id: generateId(),
      name,
      price,
      sharedBy,
    }
    setItems(prev => [...prev, newItem])
  }

  const handleDeleteItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id))
  }

  const handleNameChange = (id: string, newName: string) => {
    setPeople(prev => prev.map(p => p.id === id ? { ...p, name: newName } : p))
  }

  const handlePriceChange = (id: string, newPrice: number) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, price: newPrice } : item))
  }

  const handleToggleShare = (itemId: string, personId: string) => {
    setItems(prevItems => prevItems.map(item => {
      if (item.id !== itemId) return item

      const newSharedBy = item.sharedBy.includes(personId)
        ? item.sharedBy.filter(id => id !== personId)
        : [...item.sharedBy, personId]

      return { ...item, sharedBy: newSharedBy }
    }))
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!GEMINI_API_KEY) {
      setDebugText('Missing VITE_GEMINI_API_KEY. Add it to .env.local and restart the dev server.')
      alert('Missing VITE_GEMINI_API_KEY. Add it to .env.local and restart the dev server.')
      return
    }

    setIsProcessing(true)
    try {
      const result = await scanReceiptWithGemini(file, {
        apiKey: GEMINI_API_KEY,
        model: GEMINI_MODEL,
        onStatus: setDebugText,
      })

      setDebugText(result.rawResponse)

      if (result.items.length > 0) {
        const allIds = people.map(p => p.id)
        const newItems: Item[] = result.items.map(item => ({
          id: generateId(),
          name: item.name,
          price: item.price,
          sharedBy: allIds,
        }))
        setItems(prev => [...prev, ...newItems])
      } else {
        alert('No items were detected on this receipt. Check the debug output below for details.')
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : JSON.stringify(err)
      console.error('Gemini Scan Error:', err)
      setDebugText(prev => `${prev}\n\n=== ERROR ===\n${message}`)
      alert(`Failed to read receipt: ${message}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const totals = useMemo(() => calculateTotals(items, people), [items, people])
  const grandTotal = items.reduce((sum, item) => sum + item.price, 0)

  return (
    <div className="receipt-container">
      <div className="lidl-header">
        <div className="lidl-logo-text">
          L<span className="lidl-logo-i">i</span>DL
        </div>
        <div>Supermarket</div>
      </div>

      <div className="receipt-meta">
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <label className="receipt-upload-btn">
            {isProcessing ? 'SCANNING...' : '📷 TAKE PHOTO'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              disabled={isProcessing}
              style={{ display: 'none' }}
            />
          </label>
          <label className="receipt-upload-btn" style={{ backgroundColor: '#555' }}>
            {isProcessing ? 'SCANNING...' : '🖼️ GALLERY'}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isProcessing}
              style={{ display: 'none' }}
            />
          </label>
          <button
            className="receipt-upload-btn"
            style={{ backgroundColor: '#cc0000' }}
            onClick={() => {
              if (window.confirm('Are you sure you want to clear all items?')) {
                setItems([])
                setDebugText('')
              }
            }}
          >
            CLEAR ALL
          </button>
        </div>
        <br />
        {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}
        <br />

        <div className="people-editor">
          {people.map(person => (
            <input
              key={person.id}
              type="text"
              value={person.name}
              onChange={(e) => handleNameChange(person.id, e.target.value)}
              className="person-name-input"
            />
          ))}
        </div>
      </div>

      <ItemForm people={people} onAddItem={handleAddItem} />

      <hr style={{ border: 'none', borderBottom: '2px dashed #333', margin: '20px 0' }} />

      <ReceiptList
        items={items}
        people={people}
        onDeleteItem={handleDeleteItem}
        onToggleShare={handleToggleShare}
        onPriceChange={handlePriceChange}
      />

      <div className="totals-section">
        {people.map(person => (
          <div key={person.id} className="total-row">
            <span>{person.name}:</span>
            <span>{formatCurrency(totals[person.id] || 0)}</span>
          </div>
        ))}

        <div className="grand-total total-row">
          <span>TOTAL</span>
          <span>{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      <div className="receipt-meta" style={{ marginTop: '20px' }}>
        Card Change: £0.00
      </div>

      {debugText && (
        <details className="debug-section" style={{ marginTop: '20px', textAlign: 'left', fontSize: '0.7rem', border: '1px solid #ccc', padding: '10px' }}>
          <summary>Debug AI Scan Output</summary>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {debugText}
          </pre>
        </details>
      )}

      <div className="barcode">
        ||| || ||| || ||| ||||
      </div>
    </div>
  )
}

export default App
