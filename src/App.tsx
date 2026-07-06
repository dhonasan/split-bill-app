import { useState, useMemo } from 'react'
import Tesseract from 'tesseract.js'
import { Item, Person } from './types'
import { ItemForm } from './components/ItemForm'
import { ReceiptList } from './components/ReceiptList'
import { calculateTotals, formatCurrency } from './utils/calculator'
import './index.css'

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

  // Simple ID generator that works in all contexts
  const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID()
    }
    return Math.random().toString(36).substring(2, 9)
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsProcessing(true)
    try {
      setDebugText('Scanning...')
      const result = await Tesseract.recognize(file, 'eng', {
        logger: m => setDebugText(`Status: ${m.status} (${(m.progress * 100).toFixed(0)}%)`)
      })
      setDebugText(result.data.text)
      const lines = result.data.text.split('\n')

      const newItems: Item[] = []

      lines.forEach((line: string) => {
        try {
          // Robust parser:
          // 1. Look for ANY price-like pattern (digits.digits)
          // 2. Take the LAST match found in the line (usually the line total)
          // 3. Everything before that is the name
          const priceRegex = /(-?\s*£?\s*\d+[.,]\d{2})/g
          const matches = line.match(priceRegex)

          if (matches && matches.length > 0) {
            const priceStr = matches[matches.length - 1]
            // Remove currency symbols and spaces before parsing
            const cleanPriceStr = priceStr.replace(/[£\s]/g, '').replace(',', '.')
            const price = parseFloat(cleanPriceStr)

            // Find where this price is in the line to extract the name
            // Use lastIndexOf in case the same price appears earlier (e.g. unit price)
            const namePart = line.substring(0, line.lastIndexOf(priceStr)).trim()

            // Cleanup name: remove common leading garbage or currency symbols
            // e.g. "£ Beans" -> "Beans"
            let name = namePart.replace(/^[^a-zA-Z0-9]+/, '').trim()

            // Cleanup "2 x 0.45" patterns from the end of the name
            // This matches "2 x £0.45" or "2 x 0.45"
            name = name.replace(/\d+\s*x\s*£?\s*\d+[.,]\d+\s*$/, '').trim()

            // Cleanup Lidl product codes (e.g. "0083566") from the end of the name
            name = name.replace(/\d{6,}\s*$/, '').trim()

            if (name && !isNaN(price) && name.length > 2) {
              // Exclude common receipt keywords
              if (!/TOTAL|CHANGE|BALANCE|VISA|CARD|NET|VAT/i.test(name)) {
                // Exclude weight/unit price lines (e.g. "0.704 kg @ £ 0.90/kg")
                if (!/@|per kg\/lb/i.test(name)) {
                  newItems.push({
                    id: generateId(),
                    name,
                    price,
                    sharedBy: [] // Default to no one, or everyone? Let's default to everyone to make it easier
                  })
                }
              }
            }
          }
        } catch (lineErr) {
          console.warn('Error parsing line:', line, lineErr)
        }
      })

      if (newItems.length > 0) {
        // Default sharedBy to all people for scanned items
        const allIds = people.map(p => p.id)
        const itemsWithShares = newItems.map(item => ({ ...item, sharedBy: allIds }))
        setItems(prev => [...prev, ...itemsWithShares])
      }
    } catch (err: any) {
      console.error('OCR Error:', err)
      // Append error to existing text so we don't lose the scan result
      setDebugText(prev => `${prev}\n\n=== ERROR ===\n${err.message || JSON.stringify(err)}`)
      alert('Failed to read receipt. Check the debug output at the bottom for details.')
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
          <summary>Debug OCR Output</summary>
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
