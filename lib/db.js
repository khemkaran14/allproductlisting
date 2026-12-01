'use strict';
// Tiny JSON-file datastore. Fine for a personal shop with hundreds of products/orders;
// writes are atomic (temp file + rename) and the process is single-threaded.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');

const paths = {
  dir: config.dataDir,
  db: path.join(config.dataDir, 'db.json'),
  publicUploads: path.join(config.dataDir, 'uploads', 'public'),
  privateUploads: path.join(config.dataDir, 'uploads', 'private'),
};
for (const d of [paths.dir, paths.publicUploads, paths.privateUploads]) fs.mkdirSync(d, { recursive: true });

let state;
function load() {
  if (fs.existsSync(paths.db)) {
    state = JSON.parse(fs.readFileSync(paths.db, 'utf8'));
  } else {
    state = { products: require('./seed')(), orders: [] };
    save();
    console.log(`[db] Created ${paths.db} with ${state.products.length} starter products.`);
  }
  state.products ||= [];
  state.orders ||= [];
}
function save() {
  const tmp = paths.db + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, paths.db);
}
load();

const now = () => new Date().toISOString();

function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'product';
}
function uniqueSlug(base, exceptId) {
  let slug = slugify(base), n = 2;
  while (state.products.some(p => p.slug === slug && p.id !== exceptId)) slug = `${slugify(base)}-${n++}`;
  return slug;
}

const products = {
  all: () => state.products,
  get: id => state.products.find(p => p.id === id),
  bySlug: slug => state.products.find(p => p.slug === slug),
  // Shown in the shop: published + coming soon
  visible: () => state.products.filter(p => p.status === 'published' || p.status === 'coming_soon'),
  isPurchasable: p => Boolean(p && p.status === 'published' && p.file && p.price >= 0),
  create(data) {
    const p = {
      id: crypto.randomUUID(), images: [], highlights: [], sales: 0,
      ...data, createdAt: now(), updatedAt: now(),
    };
    p.slug = uniqueSlug(data.slug || data.title, p.id);
    state.products.push(p); save();
    return p;
  },
  update(id, data) {
    const p = products.get(id);
    if (!p) return null;
    Object.assign(p, data, { updatedAt: now() });
    if ('slug' in data || 'title' in data) p.slug = uniqueSlug(data.slug || p.slug || p.title, p.id);
    save();
    return p;
  },
  remove(id) {
    state.products = state.products.filter(p => p.id !== id); save();
  },
  categories() {
    const counts = new Map();
    for (const p of products.visible()) counts.set(p.category, (counts.get(p.category) || 0) + 1);
    return [...counts].map(([name, count]) => ({ name, count, slug: slugify(name) }));
  },
  allCategoryNames() {
    return [...new Set(state.products.map(p => p.category).filter(Boolean))].sort();
  },
};

const orders = {
  all: () => [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  get: id => state.orders.find(o => o.id === id),
  byToken: token => state.orders.find(o => o.token === token),
  find: pred => state.orders.find(pred),
  create(data) {
    const o = {
      id: 'ORD-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
      token: crypto.randomBytes(24).toString('base64url'),
      status: 'pending', downloads: {},
      ...data, createdAt: now(),
    };
    state.orders.push(o); save();
    return o;
  },
  update(id, data) {
    const o = orders.get(id);
    if (!o) return null;
    Object.assign(o, data); save();
    return o;
  },
  hasPaidOrderFor: productId => state.orders.some(o => o.status === 'paid' && o.items.some(i => i.productId === productId)),
};

module.exports = { paths, products, orders, slugify, save };
