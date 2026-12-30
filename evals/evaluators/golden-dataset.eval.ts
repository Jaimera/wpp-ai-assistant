import { DatabaseSync } from 'node:sqlite';
import { evaluateGoldenCases } from './golden-dataset';

const dataset = new DatabaseSync(process.env.BOOKINGS_DB_PATH || '.data/bookings.sqlite', { readOnly: true });
try {
  evaluateGoldenCases(dataset, process.argv.includes('--show-conversation'));
} finally {
  dataset.close();
}
