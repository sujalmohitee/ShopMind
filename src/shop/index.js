import { config } from '../config.js';
import { HttpShop } from './http.js';
import { MockShop } from './mock.js';

export const createShop = () => (config.catalogUrl ? new HttpShop(config.catalogUrl) : new MockShop());
