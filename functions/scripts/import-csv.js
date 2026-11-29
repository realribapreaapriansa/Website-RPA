const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');
const { APP_CONFIG } = require('../src/config');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && input[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  row.push(cell);
  if (row.some(value => value !== '')) rows.push(row);
  if (quoted) throw new Error('CSV memiliki kutip yang tidak ditutup.');
  return rows;
}

async function main() {
  const inputDirectory = path.resolve(process.argv[2] || path.join(__dirname, '..', 'data'));
  if (!fs.existsSync(inputDirectory)) throw new Error(`Folder CSV tidak ditemukan: ${inputDirectory}`);
  if (admin.apps.length === 0) admin.initializeApp();
  const db = admin.firestore();

  for (const [collectionName, schema] of Object.entries(APP_CONFIG.schemas)) {
    const csvPath = path.join(inputDirectory, `${collectionName}.csv`);
    if (!fs.existsSync(csvPath)) continue;

    const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
    if (rows.length < 2) {
      console.log(`${collectionName}: dilewati (tidak ada baris data).`);
      continue;
    }
    const headers = rows[0].map(value => value.trim());
    if (!headers.includes(schema.id)) {
      throw new Error(`${path.basename(csvPath)} harus memiliki kolom ${schema.id}.`);
    }

    const records = rows.slice(1).map((values, rowIndex) => {
      const record = {};
      headers.forEach((header, columnIndex) => {
        if (header) record[header] = values[columnIndex] || '';
      });
      if (!record[schema.id]) {
        throw new Error(`${path.basename(csvPath)} baris ${rowIndex + 2}: ${schema.id} kosong.`);
      }
      return record;
    });

    const refs = records.map(record => db.collection(collectionName).doc(String(record[schema.id])));
    for (let offset = 0; offset < refs.length; offset += 400) {
      const chunk = refs.slice(offset, offset + 400);
      const existing = await db.getAll(...chunk);
      if (existing.some(document => document.exists)) {
        throw new Error(`${collectionName} memiliki dokumen yang sudah ada; impor dihentikan agar data tidak tertimpa.`);
      }
    }

    for (let offset = 0; offset < records.length; offset += 400) {
      const batch = db.batch();
      records.slice(offset, offset + 400).forEach(record => {
        const ref = db.collection(collectionName).doc(String(record[schema.id]));
        batch.create(ref, record);
      });
      await batch.commit();
    }
    console.log(`${collectionName}: ${records.length} dokumen diimpor.`);
  }
}

main().catch(error => {
  console.error('Impor CSV gagal:', error.message);
  process.exitCode = 1;
});
