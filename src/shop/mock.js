import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.js';

const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const words = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) || []);
const hit = (p, w) => (p.name.toLowerCase() + ' ' + p.tags.join(' ')).split(/\W+/).some((t) => t.startsWith(w) || w.startsWith(t) && t.length > 3);

/** In-memory shop with the same six products as Desk Supply. Works offline. */
export class MockShop {
  constructor() { this.products = load('products.json'); this.orders = load('orders.json'); }

  async searchProducts(query) {
    const ws = words(query).filter((w) => w.length > 2);
    if (!ws.length) return this.products;
    return this.products.filter((p) => ws.some((w) => hit(p, w)));
  }

  /** Accepts a product id ("p3") or a name ("usb c hub"). */
  async getProduct(ref) {
    const byId = this.products.find((p) => p.id === String(ref).toLowerCase());
    if (byId) return byId;
    const ws = words(ref).filter((w) => w.length > 2);
    const scored = this.products.map((p) => [ws.filter((w) => hit(p, w)).length, p]).sort((a, b) => b[0] - a[0]);
    return scored[0] && scored[0][0] > 0 ? scored[0][1] : null;
  }

  async recommendations(ref) {
    const p = await this.getProduct(ref);
    if (!p) return null;
    return this.products.filter((o) => o.id !== p.id && o.tags.some((t) => p.tags.includes(t))).slice(0, 3);
  }

  async orderStatus(id) {
    const o = this.orders.find((x) => x.id === String(id).toUpperCase());
    if (!o) return null;
    return { ...o, items: o.items.map((i) => ({ ...i, name: this.products.find((p) => p.id === i.productId)?.name })) };
  }
}
