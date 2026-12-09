// Per-visitor sandbox for the demo admin panel.
//
// The shared demo database is treated as read-only by the app: every admin
// mutation (product saves, stock adjustments, order status changes, expense
// edits) is intercepted and written to this browser's sessionStorage instead.
// A visitor can fully exercise the admin panel, but nothing they do touches
// the live data — and it all resets when they close the tab. Real changes to
// the demo data are made from SQL (supabase/schema.sql + seed.sql).
//
// The overlay is applied when reading too, so a visitor's edits are reflected
// in the admin panel and the storefront for the rest of their visit.

const KEY = 'matonya:sandbox'

function read() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

function write(s) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Session storage quota (mostly from large embedded images) — the demo
    // keeps working against base data; oldest writes are simply lost.
  }
}

// ------------------------------------------------------------
// Product snapshots
// ------------------------------------------------------------

// Full snapshot of one product as saved from the admin form:
// { product: {...}, images: [url], variants: [{ color, size, sku, price, stock_quantity, low_stock_threshold }] }
export function saveProductSnapshot(id, payload) {
  const s = read()
  s.productSnapshots = { ...(s.productSnapshots || {}), [id]: payload }
  write(s)
}

export function getProductSnapshot(id) {
  return read().productSnapshots?.[id] || null
}

// Absolute stock values set through the inventory panel, per variant.
function getStockAbs() {
  return read().stockAbs || {}
}

export function setStockAbsolute(variantId, stockQuantity) {
  const s = read()
  s.stockAbs = { ...(s.stockAbs || {}), [variantId]: stockQuantity }
  write(s)
}

function stockFor(variantId, fallback) {
  const abs = getStockAbs()
  return abs[variantId] ?? fallback
}

// ------------------------------------------------------------
// Order status overrides
// ------------------------------------------------------------

export function setOrderOverride(orderId, fields) {
  const s = read()
  s.orderOverrides = {
    ...(s.orderOverrides || {}),
    [orderId]: { ...(s.orderOverrides?.[orderId] || {}), ...fields },
  }
  write(s)
}

function orderOverrides() {
  return read().orderOverrides || {}
}

// ------------------------------------------------------------
// Expenses
// ------------------------------------------------------------

function expenseState() {
  const s = read()
  return { adds: s.expenseAdds || [], deletes: s.expenseDeletes || [] }
}

export function addExpenseRow(expense) {
  const s = read()
  s.expenseAdds = [...(s.expenseAdds || []), expense]
  write(s)
}

export function deleteExpenseRow(id) {
  const s = read()
  s.expenseDeletes = [...(s.expenseDeletes || []), id]
  write(s)
}

// ------------------------------------------------------------
// Applying the overlay to data read from Supabase
// ------------------------------------------------------------

// Summarise a snapshot into the fields a product card / list row needs.
function cardFieldsFromSnapshot(id, snap) {
  const variants = snap.variants || []
  const prices = variants.map(v => Number(v.price ?? snap.product.base_price))
  return {
    id: Number(id),
    name: snap.product.name,
    slug: snap.product.slug,
    base_price: Number(snap.product.base_price),
    compare_at_price: snap.product.compare_at_price != null ? Number(snap.product.compare_at_price) : null,
    tags: snap.product.tags || [],
    is_active: snap.product.is_active !== false,
    price: prices.length ? Math.min(...prices) : Number(snap.product.base_price),
    image: snap.images[0] || null,
    totalStock: variants.reduce((sum, v) => sum + (v.stock_quantity ?? 0), 0),
    variantCount: variants.length,
    rating: 0,
    reviewCount: 0,
  }
}

function applyStockToVariants(variants) {
  return variants.map(v => ({ ...v, stock_quantity: stockFor(v.id, v.stock_quantity) }))
}

// Admin list rows: base cards, with overlay edits and sandbox-only additions.
export function applyToAdminProducts(cards) {
  const snaps = read().productSnapshots || {}
  const stock = getStockAbs()

  const merged = cards.map(c => {
    const snap = snaps[c.id]
    if (!snap) {
      return {
        ...c,
        totalStock: (c.product_variants || []).reduce(
          (sum, v) => sum + stockFor(v.id, v.stock_quantity),
          0
        ),
      }
    }
    const fields = cardFieldsFromSnapshot(c.id, snap)
    return {
      ...c,
      ...fields,
      categories: c.categories,
      created_at: c.created_at,
    }
  })

  // Products created in the sandbox (negative ids) that the base list doesn't know.
  const extra = Object.entries(snaps)
    .filter(([id, snap]) => Number(id) < 0 && !cards.some(c => String(c.id) === String(id)))
    .map(([id, snap]) => ({
      ...cardFieldsFromSnapshot(id, snap),
      categories: null,
      created_at: new Date().toISOString(),
      product_variants: [],
      totalStock: (snap.variants || []).reduce((sum, v) => sum + (v.stock_quantity ?? 0), 0),
    }))

  return [...merged, ...extra].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
}

// Storefront cards: overlay edits apply, but sandbox-only creations and
// deactivated products stay out of the public shop.
export function applyToStorefrontCards(cards) {
  const snaps = read().productSnapshots || {}
  const out = []
  for (const c of cards) {
    const snap = snaps[c.id]
    if (snap) {
      if (snap.product.is_active === false) continue
      // Snapshot wins on editable fields; keep the base row's rating,
      // reviews and category, which the admin form doesn't touch.
      out.push({
        ...c,
        ...cardFieldsFromSnapshot(c.id, snap),
        rating: c.rating,
        reviewCount: c.reviewCount,
        categorySlug: c.categorySlug,
      })
    } else {
      out.push(c)
    }
  }
  return out
}

// Storefront product detail (PDP).
export function applyToStorefrontProduct(product) {
  const snap = read().productSnapshots?.[product.id]
  if (!snap) return product
  const base = { ...product, ...snap.product }
  const variants = applyStockToVariants(
    (snap.variants || []).map(v => ({ ...v, price: Number(v.price ?? snap.product.base_price) }))
  )
  return {
    ...base,
    base_price: Number(snap.product.base_price),
    compare_at_price: snap.product.compare_at_price != null ? Number(snap.product.compare_at_price) : null,
    images: snap.images,
    variants,
    colors: [...new Set(variants.map(v => v.color))],
    sizes: [...new Set(variants.map(v => v.size))],
  }
}

// Admin product detail (edit form).
export function applyToAdminProduct(product) {
  const snap = read().productSnapshots?.[product.id]
  if (!snap) return { ...product, product_variants: applyStockToVariants(product.product_variants || []) }
  return {
    ...product,
    ...snap.product,
    product_images: snap.images.map((url, i) => ({ id: -(i + 1), image_url: url, position: i })),
    product_variants: applyStockToVariants(
      snap.variants.map((v, i) => ({ id: -(1000 + i), ...v }))
    ),
  }
}

// Inventory rows.
export function applyToInventory(variants) {
  return variants.map(v => ({ ...v, stock_quantity: stockFor(v.id, v.stock_quantity) }))
}

// Admin order rows.
export function applyToOrders(orders) {
  const overrides = orderOverrides()
  if (!Object.keys(overrides).length) return orders
  return orders.map(o => (overrides[o.id] ? { ...o, ...overrides[o.id] } : o))
}

// Expenses list (also returns the adjusted total).
export function applyToExpenses(expenses) {
  const { adds, deletes } = expenseState()
  const filtered = expenses.filter(e => !deletes.includes(e.id))
  return [...filtered, ...adds]
}
