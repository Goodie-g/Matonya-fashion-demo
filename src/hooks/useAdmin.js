import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import {
  addExpenseRow,
  applyToAdminProducts,
  applyToAdminProduct,
  applyToExpenses,
  applyToInventory,
  applyToOrders,
  deleteExpenseRow,
  getProductSnapshot,
  saveProductSnapshot,
  setOrderOverride,
  setStockAbsolute,
} from '../lib/sandbox'

function useAdminInvalidator(keys) {
  const queryClient = useQueryClient()
  return () => keys.forEach(k => queryClient.invalidateQueries({ queryKey: [k] }))
}

// ------------------------------------------------------------
// Dashboard
// ------------------------------------------------------------
export function useDashboardStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const [ordersRes, customersRes, expensesRes, lowStockRes] = await Promise.all([
        supabase
          .from('orders')
          .select('id, order_number, customer_name, status, payment_status, total, created_at')
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer'),
        supabase.from('expenses').select('amount'),
        supabase
          .from('product_variants')
          .select('id, sku, color, size, stock_quantity, low_stock_threshold, products ( name )')
          .order('stock_quantity', { ascending: true }),
      ])
      for (const r of [ordersRes, customersRes, expensesRes, lowStockRes]) {
        if (r.error) throw r.error
      }

      const orders = applyToOrders(ordersRes.data || [])
      const valid = orders.filter(o => o.status !== 'cancelled')
      const revenue = valid.reduce((s, o) => s + Number(o.total), 0)
      const expenses = applyToExpenses(expensesRes.data || []).reduce((s, e) => s + Number(e.amount), 0)
      const lowStock = applyToInventory(lowStockRes.data || [])

      return {
        revenue,
        expenses,
        net: revenue - expenses,
        orderCount: orders.length,
        avgOrderValue: valid.length ? revenue / valid.length : 0,
        customerCount: customersRes.count ?? 0,
        recentOrders: orders.slice(0, 6),
        lowStock: lowStock.filter(v => v.stock_quantity <= v.low_stock_threshold).slice(0, 8),
      }
    },
  })
}

// ------------------------------------------------------------
// Orders
// ------------------------------------------------------------
export function useAdminOrders(statusFilter) {
  return useQuery({
    queryKey: ['admin-orders', statusFilter || 'all'],
    queryFn: async () => {
      let q = supabase
        .from('orders')
        .select('id, order_number, customer_name, phone, region, status, payment_status, payment_method, total, created_at')
        .order('created_at', { ascending: false })
      if (statusFilter) q = q.eq('status', statusFilter)
      const { data, error } = await q
      if (error) throw error
      return applyToOrders(data || [])
    },
  })
}

export function useAdminOrder(id) {
  return useQuery({
    queryKey: ['admin-order', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items ( id, product_name, variant_label, sku, quantity, unit_price, line_total )
        `)
        .eq('id', id)
        .single()
      if (error) throw error
      return applyToOrders([data])[0]
    },
  })
}

export function useUpdateOrder() {
  const invalidate = useAdminInvalidator(['admin-orders', 'admin-order', 'admin-stats'])
  return useMutation({
    mutationFn: async ({ id, ...fields }) => {
      // Sandbox: order status changes stay in this browser.
      setOrderOverride(id, fields)
    },
    onSuccess: invalidate,
  })
}

// ------------------------------------------------------------
// Products (admin CRUD)
// ------------------------------------------------------------
export function useAdminProducts() {
  return useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select(`
          id, name, slug, base_price, compare_at_price, tags, is_active, created_at,
          categories ( name ),
          product_images ( image_url, position ),
          product_variants ( id, stock_quantity )
        `)
        .order('created_at', { ascending: false })
      if (error) throw error
      return applyToAdminProducts(
        (data || []).map(p => ({
          ...p,
          image: [...(p.product_images || [])].sort((a, b) => a.position - b.position)[0]?.image_url || null,
          variantCount: (p.product_variants || []).length,
          totalStock: (p.product_variants || []).reduce((s, v) => s + v.stock_quantity, 0),
        }))
      )
    },
  })
}

export function useAdminProduct(id) {
  return useQuery({
    queryKey: ['admin-product', id],
    enabled: Boolean(id),
    queryFn: async () => {
      // Sandbox products (created in this browser) never exist in the DB —
      // serve them straight from the overlay.
      const snap = getProductSnapshot(id)
      if (snap && Number(id) < 0) {
        return applyToAdminProduct({
          id: Number(id),
          ...snap.product,
          product_images: [],
          product_variants: [],
        })
      }

      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          product_images ( id, image_url, position ),
          product_variants ( id, sku, color, size, price, stock_quantity, low_stock_threshold )
        `)
        .eq('id', id)
        .single()
      if (error) throw error
      return applyToAdminProduct({
        ...data,
        product_images: [...(data.product_images || [])].sort((a, b) => a.position - b.position),
      })
    },
  })
}

// Create or update a product — but in the sandbox, not the database.
// "Variants are upserted" becomes "snapshotted": the form payload is stored
// whole, so sales history and the shared demo data are never touched.
export function useSaveProduct() {
  const invalidate = useAdminInvalidator(['admin-products', 'admin-product', 'products', 'product', 'admin-stats'])
  return useMutation({
    mutationFn: async ({ id, product, images, variants }) => {
      const productId = id || -Date.now()
      saveProductSnapshot(productId, {
        product: { ...product, id: productId },
        images,
        variants,
      })
      return productId
    },
    onSuccess: invalidate,
  })
}

// ------------------------------------------------------------
// Inventory
// ------------------------------------------------------------
export function useInventory() {
  return useQuery({
    queryKey: ['admin-inventory'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_variants')
        .select('id, sku, color, size, stock_quantity, low_stock_threshold, products ( name, slug )')
        .order('stock_quantity', { ascending: true })
      if (error) throw error
      return applyToInventory(data || [])
    },
  })
}

export function useInventoryMovements(variantId) {
  return useQuery({
    queryKey: ['admin-movements', variantId],
    enabled: Boolean(variantId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_movements')
        .select('id, change, reason, note, order_id, created_at')
        .eq('variant_id', variantId)
        .order('created_at', { ascending: false })
        .limit(20)
      if (error) throw error
      return data || []
    },
  })
}

export function useAdjustInventory() {
  const queryClient = useQueryClient()
  const invalidate = useAdminInvalidator(['admin-inventory', 'admin-stats', 'products', 'product'])
  return useMutation({
    mutationFn: async ({ variantId, change, note }) => {
      // Sandbox: work from the stock the admin currently sees (base + any
      // prior sandbox adjustments) and record the new absolute value.
      const cached = queryClient.getQueryData(['admin-inventory']) || []
      const variant = cached.find(v => v.id === variantId)
      const current = variant ? variant.stock_quantity : 0
      setStockAbsolute(variantId, Math.max(0, current + change))
      return { note }
    },
    onSuccess: invalidate,
  })
}

// ------------------------------------------------------------
// Customers
// ------------------------------------------------------------
export function useAdminCustomers() {
  return useQuery({
    queryKey: ['admin-customers'],
    queryFn: async () => {
      const [profilesRes, ordersRes] = await Promise.all([
        supabase.from('profiles').select('id, full_name, email, phone, created_at').neq('role', 'admin').order('created_at', { ascending: false }),
        supabase.from('orders').select('user_id, total').not('user_id', 'is', null),
      ])
      if (profilesRes.error) throw profilesRes.error
      if (ordersRes.error) throw ordersRes.error

      const byUser = {}
      for (const o of ordersRes.data || []) {
        byUser[o.user_id] = byUser[o.user_id] || { count: 0, spent: 0 }
        byUser[o.user_id].count += 1
        byUser[o.user_id].spent += Number(o.total)
      }
      return (profilesRes.data || []).map(p => ({
        ...p,
        orderCount: byUser[p.id]?.count || 0,
        totalSpent: byUser[p.id]?.spent || 0,
      }))
    },
  })
}

// ------------------------------------------------------------
// Expenses / finance
// ------------------------------------------------------------
export function useExpenses() {
  return useQuery({
    queryKey: ['admin-expenses'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .order('incurred_on', { ascending: false })
      if (error) throw error
      // Sandbox additions carry today's date by construction; keep the list
      // ordered most-recent-first.
      return applyToExpenses(data || []).sort((a, b) =>
        String(b.incurred_on).localeCompare(String(a.incurred_on))
      )
    },
  })
}

export function useAddExpense() {
  const invalidate = useAdminInvalidator(['admin-expenses', 'admin-stats'])
  return useMutation({
    mutationFn: async (expense) => {
      // Sandbox: recorded in this browser only.
      addExpenseRow({ ...expense, id: `tmp-${Date.now()}` })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteExpense() {
  const invalidate = useAdminInvalidator(['admin-expenses', 'admin-stats'])
  return useMutation({
    mutationFn: async (id) => {
      // Sandbox: tombstoned in this browser only.
      deleteExpenseRow(id)
    },
    onSuccess: invalidate,
  })
}
