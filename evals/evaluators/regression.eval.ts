import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { regressionOffers } from '../datasets/regression/offer-acceptance-cases';
import { evaluateGoldenCases } from './golden-dataset';
import { evaluateOffers } from './offer-acceptance';
import './conversation.eval';
import './slot-holds.eval';

assert.ok(regressionOffers.length, 'The offer regression dataset is empty.');
assert.ok(regressionOffers.every(scenario => !scenario.pending), 'Pending cases belong in edge-cases.');
evaluateOffers(regressionOffers);

// The public runner never opens the application database or reads a local configuration.
const directory = join('evals', 'datasets', 'regression');
const fixtures = readdirSync(directory).filter(file => file.endsWith('.sql')).sort();
assert.ok(fixtures.length, 'No public SQL regression fixtures found.');
const dataset = new DatabaseSync(':memory:');
try {
  dataset.exec(`
    CREATE TABLE golden_dataset_cases (
      case_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      input_json TEXT NOT NULL,
      expected_json TEXT NOT NULL,
      notes TEXT
    ) STRICT
  `);
  for (const file of fixtures) {
    dataset.exec(readFileSync(join(directory, file), 'utf8'));
  }
  evaluateGoldenCases(dataset);
} finally {
  dataset.close();
}
