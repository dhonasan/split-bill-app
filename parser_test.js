
const lines = [
  'LeDL',
  'LON-lottenham',
  'VAT NO. GB350396892',
  'Enter survey: lidl.co.uk/haveyoursay',
  '& you can win 100 of Lidl Vouchers.',
  '£',
  '',
  '15 Free Range Eggs 2.69 A',
  'Whole Milk 4Pint 1.65 A',
  'Banana Food Bottle 2.59 A',
  'Berry Food Bottle 2.59 A',
  'Vanilla Food Bottle 2.59 A',
  'RedKidneyBeaninWater2 x £0.45 0.90',
  'Pork Mince 15% 800g 3.55 A',
  'Beef Steak Mince 5% 7.15 A',
  'Half Side of Salmon 7.59 A',
  'Medium Egg Noodles4% 0.95 A',
  'Viakal Limesc. Spray 2.65 B',
  'Italian Passata 0.49 A',
  'Basmati Rice 1.79 A',
  'Cayenne Pepper 0.65 A',
  'Sweet Paprika Powder 0.85 A',
  'Italian Linguine 1.29 A',
  'Fresh Cut Parsley 0083566 0.52 A',
  'Sweet Easy Peelers 0080081 1.19 A',
  'Pepper Red Loose 0082616 0.65 A',
  'Garlic 0082706 2 x £0.37 0.74',
  'Bananas Loose 0080000 0.63 A',
  '',
  '0.704 kg @ £ 0.90/kg',
  'Kitchen Towel 2 ply 1.19 B',
  'TOTAL 44.89',
  'CARD 44.89'
];

const newItems = [];

const fs = require('fs');
let output = '';
const log = (msg) => { console.log(msg); output += msg + '\n'; };

log('--- START PARSE ---');

lines.forEach((line) => {
  // Robust parser:
  const priceRegex = /(\d+[.,]\d{2})/g
  const matches = line.match(priceRegex)

  if (matches && matches.length > 0) {
    const priceStr = matches[matches.length - 1]
    const price = parseFloat(priceStr.replace(',', '.'))

    const namePart = line.substring(0, line.lastIndexOf(priceStr)).trim()

    let name = namePart.replace(/^[^a-zA-Z0-9]+/, '').trim()

    name = name.replace(/\d+\s*x\s*£?\s*\d+[.,]\d+\s*$/, '').trim()

    name = name.replace(/\d{6,}\s*$/, '').trim()

    if (name && !isNaN(price) && name.length > 2) {
      if (!/TOTAL|CHANGE|BALANCE|VISA|CARD|NET|VAT/i.test(name)) {
        if (!/@|per kg\/lb/i.test(name)) {
          log(`[MATCH] ${name} (${price})`);
          newItems.push({ name, price })
        } else {
          log(`[SKIP-WEIGHT] ${name}`);
        }
      } else {
        log(`[SKIP-KEYWORD] ${name}`);
      }
    } else {
      log(`[SKIP-INVALID] ${name} | Price: ${price} | Len: ${name.length}`);
    }
  } else {
    log(`[NO-PRICE] ${line}`);
  }
})

log(`--- END PARSE: Found ${newItems.length} items ---`);
fs.writeFileSync('parser_output_direct.txt', output);
