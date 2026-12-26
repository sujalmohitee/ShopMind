/** Talks to the Desk Supply catalog-api (Fastify + MongoDB): GET /search?q= and GET /recommendations/:id. */
export class HttpShop {
  constructor(baseUrl) { this.base = baseUrl.replace(/\/$/, ''); }

  async #get(path) {
    const res = await fetch(this.base + path);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Catalog API error ${res.status}`);
    return res.json();
  }
  #norm = (p) => ({ id: p._id, name: p.name, tags: p.tags, price: p.price, stock: p.stock });

  async searchProducts(query) { return ((await this.#get('/search?q=' + encodeURIComponent(query))) || []).map(this.#norm); }

  async getProduct(ref) {
    const all = await this.searchProducts('');
    return all.find((p) => p.id === ref) || (await this.searchProducts(ref))[0] || null;
  }

  async recommendations(ref) {
    const p = await this.getProduct(ref);
    if (!p) return null;
    return ((await this.#get('/recommendations/' + p.id)) || []).map(this.#norm);
  }

  async orderStatus() {
    throw new Error('Order lookups need the store API, which requires a login. Use the built-in demo shop for order status.');
  }
}
