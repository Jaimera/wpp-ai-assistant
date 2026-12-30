import { regressionOffers } from '../datasets/regression/offer-acceptance-cases';
import { pendingOffers } from '../datasets/edge-cases/offer-acceptance-cases';
import { evaluateOffers } from './offer-acceptance';

evaluateOffers([...regressionOffers, ...pendingOffers], process.argv.includes('--live'));
