import React, { useState, useEffect, useMemo, useCallback, createContext, useContext } from "react";
import {
  LayoutGrid, Package, Boxes, ShoppingCart, ClipboardList, History,
  ShieldCheck, Plus, Minus, X, Check, AlertTriangle, TrendingUp,
  TrendingDown, Search, RotateCcw, Trash2, Pencil, ChevronRight,
  ChevronDown, Warehouse, DollarSign, Users, Eye, EyeOff, Languages, Menu
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

/* ============================================================
   DESIGN TOKENS
   Warehouse / logistics aesthetic: slate steel structure,
   copper "packing-tape" accent, mono type for every number
   so costs, SKUs and quantities read like ledger data.
   ============================================================ */
const C = {
  bg: "#12161B",
  bgElevated: "#171C23",
  surface: "#1C222B",
  surfaceHover: "#232A34",
  border: "#2B3340",
  borderSoft: "#232A34",
  text: "#E7EAEE",
  textMuted: "#8B94A3",
  textFaint: "#5B6472",
  copper: "#C97C3D",
  copperSoft: "#3A2A1E",
  copperText: "#E8A566",
  green: "#4FA876",
  greenSoft: "#1B2E24",
  red: "#D9614F",
  redSoft: "#2E1E1C",
  amber: "#D9A93F",
  amberSoft: "#2E2717",
  blue: "#5B8DEF",
};

const FONT_IMPORT =
  "@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Cairo:wght@400;500;600;700&display=swap');";

const fontFamily = (lang) =>
  lang === "ar" ? "'Cairo', 'Space Grotesk', sans-serif" : "'Space Grotesk', sans-serif";

const fmt = (n) =>
  (Math.round((n + Number.EPSILON) * 100) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
const money = (n) => `\u20BA${fmt(n)}`;
const todayStr = () => new Date().toISOString().slice(0, 10);
const monthStr = () => new Date().toISOString().slice(0, 7);
const nowIso = () => new Date().toISOString();

/* ============================================================
   ROLES / PERMISSIONS (client-side demo only — a real deployment
   must re-check every one of these on the server, per spec §32)
   ============================================================ */
const ROLES = {
  OWNER: {
    label: "Owner",
    canManageProducts: true, canEditCost: true, canManageBoxes: true,
    canCreateOrders: true, canCancelOrders: true, canViewProfit: true,
    canAdjustStock: true, canManageUsers: true, canViewAudit: true,
  },
  MANAGER: {
    label: "Manager",
    canManageProducts: true, canEditCost: true, canManageBoxes: true,
    canCreateOrders: true, canCancelOrders: true, canViewProfit: true,
    canAdjustStock: true, canManageUsers: false, canViewAudit: true,
  },
  SALES: {
    label: "Sales",
    canManageProducts: false, canEditCost: false, canManageBoxes: false,
    canCreateOrders: true, canCancelOrders: false, canViewProfit: false,
    canAdjustStock: false, canManageUsers: false, canViewAudit: false,
  },
  WAREHOUSE: {
    label: "Warehouse",
    canManageProducts: false, canEditCost: false, canManageBoxes: false,
    canCreateOrders: false, canCancelOrders: false, canViewProfit: false,
    canAdjustStock: true, canManageUsers: false, canViewAudit: false,
  },
};
const ROLE_LABELS = {
  OWNER: { en: "Owner", ar: "المالك" },
  MANAGER: { en: "Manager", ar: "مدير" },
  SALES: { en: "Sales", ar: "المبيعات" },
  WAREHOUSE: { en: "Warehouse", ar: "المخزن" },
};

/* ============================================================
   SEED DATA — mirrors the acceptance test in spec §44
   (product/box names are business data the owner will customise,
   so they stay as entered — only the interface chrome is translated)
   ============================================================ */
function seedData() {
  const products = [
    { id: "p1", name: "Power Bank", sku: "PB-001", category: "Electronics", cost: 80, price: 140, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p2", name: "Type-C Cable", sku: "CBL-TC", category: "Cables", cost: 20, price: 45, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p3", name: "Type-C Charger", sku: "CHG-TC", category: "Chargers", cost: 40, price: 70, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p4", name: "Packaging Box", sku: "PKG-001", category: "Packaging", cost: 10, price: 15, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p5", name: "Sticker", sku: "STK-001", category: "Packaging", cost: 5, price: 8, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p6", name: "Lightning Cable", sku: "CBL-LT", category: "Cables", cost: 22, price: 48, stock: 20, minStock: 5, unit: "pcs" },
    { id: "p7", name: "Lightning Charger", sku: "CHG-LT", category: "Chargers", cost: 42, price: 72, stock: 20, minStock: 5, unit: "pcs" },
  ];
  const boxes = [
    {
      id: "b1", name: "Type-C Box", price: 250,
      components: [
        { productId: "p1", qty: 1 }, { productId: "p2", qty: 1 },
        { productId: "p3", qty: 1 }, { productId: "p4", qty: 1 },
        { productId: "p5", qty: 1 },
      ],
    },
    {
      id: "b2", name: "Lightning Box", price: 270,
      components: [
        { productId: "p1", qty: 1 }, { productId: "p6", qty: 1 },
        { productId: "p7", qty: 1 }, { productId: "p4", qty: 1 },
        { productId: "p5", qty: 1 },
      ],
    },
  ];
  return {
    products, boxes, orders: [], stockMovements: [], auditLogs: [],
    nextOrderNo: 1048, nextIds: { product: 8, box: 3, order: 1, mv: 1, audit: 1 },
  };
}

const STORAGE_KEY = "ibox_demo_state_v1";
const AUTH_KEY = "ibox_auth_session_v1";
const ATTEMPTS_KEY = "ibox_login_attempts_v1";
const LANG_KEY = "ibox_lang_v1";
// SHA-256 digests — the real password/recovery code are never stored in
// plaintext in the code or in browser storage, only their hashes.
const PASSWORD_HASH = "25c6f49fd81267e1bd9cc3b62f79bc24b9193e56112e243d692bdd7cf35949ff"; // MA123456789
const RECOVERY_HASH = "b1f110ef1da0a8773ee5054722935dc6954af7e821ae89e3d59e4bd5f3156968"; // 25102003
const MAX_ATTEMPTS = 5;

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ============================================================
   TRANSLATIONS
   ============================================================ */
const STRINGS = {
  en: {
    tagline: "Business · Inventory · Profit",
    login_password_label: "Password",
    login_password_placeholder: "Enter password",
    login_btn: "Log in to SHX",
    login_checking: "Checking…",
    login_err_wrong_password: "Incorrect password. Try again.",
    login_err_too_many: "Too many wrong attempts. Use your recovery code below.",
    login_attempts_left: "attempt(s) left before recovery code is required.",
    login_forgot: "Forgot password? Use recovery code",
    login_recovery_locked: "Too many wrong attempts.",
    login_recovery_default: "Recovery mode.",
    login_recovery_suffix: "Enter your recovery code to regain access.",
    login_recovery_label: "Recovery code",
    login_recovery_placeholder: "Enter recovery code",
    login_unlock_btn: "Unlock with recovery code",
    login_back_to_password: "Back to password",
    login_err_wrong_recovery: "Incorrect recovery code.",
    login_footer: "All data you enter is saved automatically and stays here the next time you open SHX.",

    nav_dashboard: "Dashboard", nav_orders: "Orders", nav_boxes: "Boxes",
    nav_products: "Products", nav_movements: "Stock Movements", nav_audit: "Audit Log",
    sidebar_footer: "Interactive prototype — data persists to your browser only. Full production build (Next.js + PostgreSQL) is the next phase.",

    search_placeholder: "Search products, boxes, orders…",
    saved: "Saved",
    reset_demo: "Reset demo data",
    viewing_as: "Viewing as",
    logout: "Log out",
    switch_lang: "العربية",

    no_permission_prefix: "Your role doesn't have permission for",
    managing_products: "managing products",
    managing_boxes: "managing boxes",
    creating_orders: "creating orders",
    viewing_audit_perm: "viewing the audit log",

    dash_title: "Dashboard",
    dash_subtitle: "Live figures computed from real orders, stock movements and cost data.",
    sec_today: "Today", sec_month: "This month", sec_inventory: "Inventory",
    stat_orders: "Orders", stat_boxes_sold: "Boxes sold", stat_revenue: "Revenue",
    stat_product_cost: "Product cost", stat_gross_profit: "Gross profit", stat_net_profit: "Net profit",
    stat_total_orders: "Total orders", stat_total_costs: "Total costs", stat_total_profit: "Total profit",
    stat_total_products: "Total products", stat_total_stock_units: "Total stock units",
    stat_inventory_value: "Inventory value", stat_low_stock_products: "Low-stock products",
    stat_out_of_stock_products: "Out-of-stock products",
    pill_out_of_stock: "OUT OF STOCK",
    pill_low_stock: "LOW STOCK",
    chart_title: "Revenue by box (all-time, confirmed orders)",
    chart_empty: "Confirm an order to see revenue break down here.",
    top_products_title: "Top products",
    top_most_sold_box: "Most sold box", top_highest_revenue_box: "Highest revenue box",
    top_highest_profit_box: "Highest profit box", top_most_consumed: "Most consumed product",
    sold_suffix: "sold", used_suffix: "used",

    products_title: "Products",
    products_subtitle: "Raw inventory items used to build Boxes.",
    add_product: "Add Product",
    col_product: "Product", col_sku: "SKU", col_category: "Category", col_cost: "Cost",
    col_stock: "Stock", col_min: "Min", col_value: "Value", col_status: "Status",
    status_in_stock: "In Stock", status_low_stock: "Low Stock", status_out_of_stock: "Out of Stock",
    btn_stock: "Stock",
    edit_product_title: "Edit Product", add_product_title: "Add Product",
    field_name: "Name", field_sku: "SKU", field_category: "Category", field_unit: "Unit",
    field_purchase_cost: "Purchase cost (₺)", field_default_price: "Default selling price (₺)",
    field_opening_stock: "Opening stock", field_min_stock: "Minimum stock level",
    btn_cancel: "Cancel", btn_save_product: "Save Product",
    add_stock_title: "Add Stock", field_qty_received: "Quantity received",
    field_purchase_cost_per_unit: "Purchase cost per unit (₺)", field_supplier_optional: "Supplier (optional)",
    total_label: "Total", new_stock_label: "New stock", btn_save: "Save",

    boxes_title: "Boxes",
    boxes_subtitle: "Bundles built from Products — the unit customers actually buy.",
    add_box: "Add Box",
    components_suffix: "components",
    mini_cost: "Cost", mini_price: "Price", mini_profit: "Profit", mini_margin: "Margin",
    available_to_sell: "Available to sell", boxes_unit: "Boxes",
    in_stock_suffix: "in stock", limiting_suffix: "· limiting",
    edit_box_title: "Edit Box", add_box_title: "Add Box",
    field_box_name: "Box name", field_default_selling_price: "Default selling price (₺)",
    components_label: "Components", add_component: "Add Component",
    add_at_least_one_component: "Add at least one component.",
    component_cost: "Component Cost", expected_profit: "Expected Profit", expected_margin: "Expected Margin",
    btn_save_box: "Save Box",

    orders_title: "Orders",
    orders_subtitle: "Confirming an order deducts every component automatically.",
    new_order: "New Order",
    col_order_no: "Order #", col_date: "Date", col_items: "Items",
    col_revenue: "Revenue", col_net_profit: "Net Profit", col_status_h: "Status",
    no_orders_yet: "No orders yet — click New Order to create one.",
    btn_view: "View",
    insufficient_stock: "Insufficient stock",
    cannot_fulfil: "Cannot fulfil",
    available_word: "available", required_word: "required", shortage_word: "shortage",
    btn_confirm_order: "Confirm Order",
    order_confirmed_title: "Order Confirmed", order_confirmed_msg: "Order confirmed and stock deducted.",
    btn_done: "Done",
    field_discount: "Discount (₺)",
    field_expenses: "Additional expenses (₺) — shipping, packaging, etc.",
    summary_revenue: "Revenue", summary_cost: "Cost", summary_gross_profit: "Gross Profit",
    summary_net_profit_margin: "Net Profit / Margin",
    available_label: "Available",
    btn_cancel_order: "Cancel Order",
    created_by_label: "Created by",
    stock_impact: "Stock impact", btn_close: "Close",

    movements_title: "Stock Movements",
    movements_subtitle: "Every inventory change, fully traceable — nothing is deducted silently.",
    col_datetime: "Date/Time", col_qty: "Qty", col_type: "Type", col_reason: "Reason", col_user: "User",
    no_movements: "No stock movements yet.",

    audit_title: "Audit Log",
    audit_subtitle: "Read-only history of who changed what, and when.",
    col_action: "Action", col_details: "Details",
    no_activity: "No activity recorded yet.",
  },
  ar: {
    tagline: "الأعمال · المخزون · الأرباح",
    login_password_label: "كلمة المرور",
    login_password_placeholder: "أدخل كلمة المرور",
    login_btn: "تسجيل الدخول إلى SHX",
    login_checking: "جاري التحقق…",
    login_err_wrong_password: "كلمة المرور غير صحيحة. حاول مرة أخرى.",
    login_err_too_many: "عدد كبير من المحاولات الخاطئة. استخدم كود الاسترجاع بالأسفل.",
    login_attempts_left: "محاولة متبقية قبل طلب كود الاسترجاع.",
    login_forgot: "نسيت كلمة المرور؟ استخدم كود الاسترجاع",
    login_recovery_locked: "عدد كبير جدًا من المحاولات الخاطئة.",
    login_recovery_default: "وضع الاسترجاع.",
    login_recovery_suffix: "أدخل كود الاسترجاع لاستعادة الدخول.",
    login_recovery_label: "كود الاسترجاع",
    login_recovery_placeholder: "أدخل كود الاسترجاع",
    login_unlock_btn: "فتح باستخدام كود الاسترجاع",
    login_back_to_password: "العودة لكلمة المرور",
    login_err_wrong_recovery: "كود الاسترجاع غير صحيح.",
    login_footer: "كل البيانات التي تدخلها تُحفظ تلقائيًا وتظل موجودة في المرة القادمة التي تفتح فيها SHX.",

    nav_dashboard: "لوحة التحكم", nav_orders: "الطلبات", nav_boxes: "البوكسات",
    nav_products: "المنتجات", nav_movements: "حركة المخزون", nav_audit: "سجل النشاط",
    sidebar_footer: "نموذج تفاعلي — البيانات محفوظة في متصفحك فقط. النسخة الإنتاجية الكاملة (Next.js + PostgreSQL) هي المرحلة القادمة.",

    search_placeholder: "ابحث في المنتجات، البوكسات، الطلبات…",
    saved: "تم الحفظ",
    reset_demo: "إعادة تعيين البيانات التجريبية",
    viewing_as: "الدخول بصفة",
    logout: "تسجيل الخروج",
    switch_lang: "English",

    no_permission_prefix: "دورك الحالي لا يملك صلاحية",
    managing_products: "إدارة المنتجات",
    managing_boxes: "إدارة البوكسات",
    creating_orders: "إنشاء الطلبات",
    viewing_audit_perm: "عرض سجل النشاط",

    dash_title: "لوحة التحكم",
    dash_subtitle: "أرقام حية محسوبة من الطلبات الفعلية وحركة المخزون وبيانات التكلفة.",
    sec_today: "اليوم", sec_month: "هذا الشهر", sec_inventory: "المخزون",
    stat_orders: "الطلبات", stat_boxes_sold: "البوكسات المباعة", stat_revenue: "الإيرادات",
    stat_product_cost: "تكلفة المنتجات", stat_gross_profit: "إجمالي الربح", stat_net_profit: "صافي الربح",
    stat_total_orders: "إجمالي الطلبات", stat_total_costs: "إجمالي التكاليف", stat_total_profit: "إجمالي الربح",
    stat_total_products: "إجمالي المنتجات", stat_total_stock_units: "إجمالي وحدات المخزون",
    stat_inventory_value: "قيمة المخزون", stat_low_stock_products: "منتجات منخفضة المخزون",
    stat_out_of_stock_products: "منتجات نفدت من المخزون",
    pill_out_of_stock: "نفدت الكمية",
    pill_low_stock: "مخزون منخفض",
    chart_title: "الإيرادات حسب البوكس (كل الوقت، الطلبات المؤكدة)",
    chart_empty: "أكّد طلبًا لرؤية تفصيل الإيرادات هنا.",
    top_products_title: "أفضل المنتجات",
    top_most_sold_box: "الأكثر مبيعًا", top_highest_revenue_box: "الأعلى إيرادًا",
    top_highest_profit_box: "الأعلى ربحًا", top_most_consumed: "الأكثر استهلاكًا",
    sold_suffix: "مباع", used_suffix: "مستخدم",

    products_title: "المنتجات",
    products_subtitle: "عناصر المخزون الأساسية المستخدمة في تركيب البوكسات.",
    add_product: "إضافة منتج",
    col_product: "المنتج", col_sku: "الكود", col_category: "الفئة", col_cost: "التكلفة",
    col_stock: "المخزون", col_min: "الحد الأدنى", col_value: "القيمة", col_status: "الحالة",
    status_in_stock: "متوفر", status_low_stock: "مخزون منخفض", status_out_of_stock: "غير متوفر",
    btn_stock: "إضافة مخزون",
    edit_product_title: "تعديل المنتج", add_product_title: "إضافة منتج",
    field_name: "الاسم", field_sku: "الكود (SKU)", field_category: "الفئة", field_unit: "الوحدة",
    field_purchase_cost: "تكلفة الشراء (₺)", field_default_price: "سعر البيع الافتراضي (₺)",
    field_opening_stock: "الرصيد الافتتاحي", field_min_stock: "الحد الأدنى للمخزون",
    btn_cancel: "إلغاء", btn_save_product: "حفظ المنتج",
    add_stock_title: "إضافة مخزون", field_qty_received: "الكمية المستلمة",
    field_purchase_cost_per_unit: "تكلفة الشراء للوحدة (₺)", field_supplier_optional: "المورد (اختياري)",
    total_label: "الإجمالي", new_stock_label: "المخزون الجديد", btn_save: "حفظ",

    boxes_title: "البوكسات",
    boxes_subtitle: "حزم مكوّنة من المنتجات — الوحدة التي يشتريها العميل فعليًا.",
    add_box: "إضافة بوكس",
    components_suffix: "مكوّنات",
    mini_cost: "التكلفة", mini_price: "السعر", mini_profit: "الربح", mini_margin: "الهامش",
    available_to_sell: "متاح للبيع", boxes_unit: "بوكس",
    in_stock_suffix: "بالمخزون", limiting_suffix: "· العامل المحدِد",
    edit_box_title: "تعديل البوكس", add_box_title: "إضافة بوكس",
    field_box_name: "اسم البوكس", field_default_selling_price: "سعر البيع الافتراضي (₺)",
    components_label: "المكوّنات", add_component: "إضافة مكوّن",
    add_at_least_one_component: "أضف مكوّنًا واحدًا على الأقل.",
    component_cost: "تكلفة المكوّنات", expected_profit: "الربح المتوقع", expected_margin: "الهامش المتوقع",
    btn_save_box: "حفظ البوكس",

    orders_title: "الطلبات",
    orders_subtitle: "تأكيد الطلب يخصم كل مكوّن تلقائيًا من المخزون.",
    new_order: "طلب جديد",
    col_order_no: "رقم الطلب", col_date: "التاريخ", col_items: "العناصر",
    col_revenue: "الإيرادات", col_net_profit: "صافي الربح", col_status_h: "الحالة",
    no_orders_yet: "لا توجد طلبات بعد — اضغط على طلب جديد لإنشاء واحد.",
    btn_view: "عرض",
    insufficient_stock: "المخزون غير كافٍ",
    cannot_fulfil: "لا يمكن تنفيذ الطلب",
    available_word: "المتاح", required_word: "المطلوب", shortage_word: "النقص",
    btn_confirm_order: "تأكيد الطلب",
    order_confirmed_title: "تم تأكيد الطلب", order_confirmed_msg: "تم تأكيد الطلب وخصم الكمية من المخزون.",
    btn_done: "تم",
    field_discount: "الخصم (₺)",
    field_expenses: "مصاريف إضافية (₺) — شحن، تغليف، إلخ.",
    summary_revenue: "الإيرادات", summary_cost: "التكلفة", summary_gross_profit: "إجمالي الربح",
    summary_net_profit_margin: "صافي الربح / الهامش",
    available_label: "المتاح",
    btn_cancel_order: "إلغاء الطلب",
    created_by_label: "أنشأه",
    stock_impact: "أثر المخزون", btn_close: "إغلاق",

    movements_title: "حركة المخزون",
    movements_subtitle: "كل تغيير في المخزون موثّق بالكامل — لا يتم خصم أي شيء بشكل صامت.",
    col_datetime: "التاريخ/الوقت", col_qty: "الكمية", col_type: "النوع", col_reason: "السبب", col_user: "المستخدم",
    no_movements: "لا توجد حركات مخزون بعد.",

    audit_title: "سجل النشاط",
    audit_subtitle: "سجل للقراءة فقط يوضح من قام بأي تغيير ومتى.",
    col_action: "الإجراء", col_details: "التفاصيل",
    no_activity: "لا يوجد نشاط مسجل بعد.",
  },
};

const STATUS_LABELS = {
  Draft: { en: "Draft", ar: "مسودة" },
  Confirmed: { en: "Confirmed", ar: "مؤكد" },
  Completed: { en: "Completed", ar: "مكتمل" },
  Cancelled: { en: "Cancelled", ar: "ملغي" },
  Returned: { en: "Returned", ar: "مرتجع" },
};
const TYPE_LABELS = {
  "Purchase / Stock In": { en: "Purchase / Stock In", ar: "شراء / إدخال مخزون" },
  "Sale / Stock Out": { en: "Sale / Stock Out", ar: "بيع / صرف مخزون" },
  "Order cancellation": { en: "Order cancellation", ar: "إلغاء طلب" },
  "Return": { en: "Return", ar: "مرتجع" },
  "Manual adjustment": { en: "Manual adjustment", ar: "تعديل يدوي" },
  "Damaged": { en: "Damaged", ar: "تالف" },
  "Lost": { en: "Lost", ar: "مفقود" },
  "Stock correction": { en: "Stock correction", ar: "تصحيح مخزون" },
};
const ACTION_LABELS = {
  "Created product": { en: "Created product", ar: "تم إنشاء منتج" },
  "Edited product": { en: "Edited product", ar: "تم تعديل منتج" },
  "Added stock": { en: "Added stock", ar: "تمت إضافة مخزون" },
  "Created box": { en: "Created box", ar: "تم إنشاء بوكس" },
  "Edited box": { en: "Edited box", ar: "تم تعديل بوكس" },
  "Created order": { en: "Created order", ar: "تم إنشاء طلب" },
  "Cancelled order": { en: "Cancelled order", ar: "تم إلغاء طلب" },
};
const statusLabel = (v, lang) => STATUS_LABELS[v]?.[lang] || v;
const typeLabel = (v, lang) => TYPE_LABELS[v]?.[lang] || v;
const actionLabel = (v, lang) => ACTION_LABELS[v]?.[lang] || v;
const roleLabel = (key, lang) => ROLE_LABELS[key]?.[lang] || ROLES[key]?.label || key;

/* ============================================================ LANGUAGE CONTEXT */
const LangContext = createContext({ lang: "ar", dir: "rtl", t: (k) => k, setLang: () => {} });
function useT() {
  return useContext(LangContext);
}
function LangProvider({ children }) {
  const [lang, setLangState] = useState("ar");

  useEffect(() => {
    // Don't block first paint on this — render with the default language
    // immediately and silently switch if the user had picked English before.
    window.storage.get(LANG_KEY, false)
      .then((res) => { if (res && (res.value === "en" || res.value === "ar")) setLangState(res.value); })
      .catch(() => {});
  }, []);

  const setLang = (l) => {
    setLangState(l);
    window.storage.set(LANG_KEY, l, false).catch(() => {});
  };
  const dir = lang === "ar" ? "rtl" : "ltr";
  const t = (key) => STRINGS[lang][key] ?? STRINGS.en[key] ?? key;

  return <LangContext.Provider value={{ lang, dir, t, setLang }}>{children}</LangContext.Provider>;
}
function LangSwitch({ style }) {
  const { lang, setLang, t } = useT();
  return (
    <button onClick={() => setLang(lang === "ar" ? "en" : "ar")} className="px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5" style={{ background: C.surfaceHover, color: C.text, ...style }}>
      <Languages size={13} /> {t("switch_lang")}
    </button>
  );
}

/* ============================================================ LOGIN GATE
   Client-side password screen for this prototype. The password and
   recovery code are compared as SHA-256 hashes so they never sit in
   the code or storage as plain text. Note: this still runs entirely
   in the browser, which is fine for a demo but is NOT real security —
   the production build must verify credentials on the server with a
   proper salted hash (spec §32).
   ============================================================ */
function LoginGate({ onSuccess }) {
  const { t, dir, lang } = useT();
  const [mode, setMode] = useState("password"); // "password" | "recovery"
  const [pw, setPw] = useState("");
  const [recovery, setRecovery] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    // Render the login form immediately; sync the real attempt count
    // in the background so there's no blank screen while it loads.
    window.storage.get(ATTEMPTS_KEY, false)
      .then((res) => {
        const n = res ? parseInt(res.value, 10) || 0 : 0;
        setAttempts(n);
        if (n >= MAX_ATTEMPTS) setMode("recovery");
      })
      .catch(() => setAttempts(0));
  }, []);

  const recordAttempt = async (fail) => {
    if (!fail) {
      try { await window.storage.delete(ATTEMPTS_KEY, false); } catch (e) {}
      setAttempts(0);
      return;
    }
    const next = attempts + 1;
    setAttempts(next);
    try { await window.storage.set(ATTEMPTS_KEY, String(next), false); } catch (e) {}
    if (next >= MAX_ATTEMPTS) setMode("recovery");
  };

  const tryPassword = async () => {
    if (!pw || checking) return;
    setChecking(true);
    setErr("");
    const hash = await sha256Hex(pw);
    if (hash === PASSWORD_HASH) {
      await recordAttempt(false);
      try { await window.storage.set(AUTH_KEY, "1", false); } catch (e) {}
      onSuccess();
    } else {
      await recordAttempt(true);
      setErr(attempts + 1 >= MAX_ATTEMPTS ? t("login_err_too_many") : t("login_err_wrong_password"));
    }
    setChecking(false);
  };

  const tryRecovery = async () => {
    if (!recovery || checking) return;
    setChecking(true);
    setErr("");
    const hash = await sha256Hex(recovery);
    if (hash === RECOVERY_HASH) {
      await recordAttempt(false);
      try { await window.storage.set(AUTH_KEY, "1", false); } catch (e) {}
      onSuccess();
    } else {
      setErr(t("login_err_wrong_recovery"));
    }
    setChecking(false);
  };

  return (
    <div dir={dir} style={{ background: C.bg, color: C.text, fontFamily: fontFamily(lang), minHeight: "100dvh", WebkitFontSmoothing: "antialiased" }} className="min-h-screen w-full flex items-center justify-center p-6">
      <style>{`
        ${FONT_IMPORT}
        .mono { font-family: 'IBM Plex Mono', monospace; direction: ltr; unicode-bidi: isolate; }
        input:focus { box-shadow: 0 0 0 2px ${C.copper}55; border-color: ${C.copper} !important; }
        button { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; touch-action: manipulation; }
        @media (max-width: 767px) { input, select, textarea { font-size: 16px !important; } }
      `}</style>
      <div className="w-full rounded-xl border p-7 flex flex-col gap-4 relative" style={{ maxWidth: 380, background: C.surface, borderColor: C.border }}>
        <LangSwitch style={{ position: "absolute", top: 14, insetInlineEnd: 14 }} />
        <div className="flex flex-col items-center gap-3 mb-1">
          <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ background: C.copper, color: "#1a1208" }}>
            <Warehouse size={24} />
          </div>
          <div className="text-center">
            <div className="font-bold text-2xl tracking-tight">SHX</div>
            <div className="text-[11px] uppercase tracking-widest" style={{ color: C.textFaint }}>{t("tagline")}</div>
          </div>
        </div>

        {mode === "password" && (
          <div className="flex flex-col gap-4">
            <Field label={t("login_password_label")}>
              <div className="relative">
                <TInput
                  type={show ? "text" : "password"}
                  value={pw}
                  onChange={(e) => { setPw(e.target.value); setErr(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") tryPassword(); }}
                  placeholder={t("login_password_placeholder")}
                  className="w-full"
                  style={{ paddingInlineEnd: 36 }}
                  autoFocus
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 -translate-y-1/2" style={{ color: C.textFaint, insetInlineEnd: 10 }}>
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>
            {err && <div className="text-xs flex items-center gap-1.5" style={{ color: C.red }}><AlertTriangle size={13} /> {err}</div>}
            {attempts > 0 && attempts < MAX_ATTEMPTS && (
              <div className="text-[11px]" style={{ color: C.textFaint }}>{MAX_ATTEMPTS - attempts} {t("login_attempts_left")}</div>
            )}
            <Button onClick={tryPassword} disabled={checking || !pw} className="justify-center mt-1">{checking ? t("login_checking") : t("login_btn")}</Button>
            <button type="button" onClick={() => { setMode("recovery"); setErr(""); }} className="text-[11px] text-center underline" style={{ color: C.textFaint }}>
              {t("login_forgot")}
            </button>
          </div>
        )}

        {mode === "recovery" && (
          <div className="flex flex-col gap-4">
            <div className="text-xs p-2.5 rounded-md flex items-center gap-1.5" style={{ background: C.amberSoft, color: C.amber }}>
              <AlertTriangle size={13} /> {attempts >= MAX_ATTEMPTS ? t("login_recovery_locked") : t("login_recovery_default")} {t("login_recovery_suffix")}
            </div>
            <Field label={t("login_recovery_label")}>
              <TInput
                type="password"
                value={recovery}
                onChange={(e) => { setRecovery(e.target.value); setErr(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") tryRecovery(); }}
                placeholder={t("login_recovery_placeholder")}
                className="w-full"
                autoFocus
              />
            </Field>
            {err && <div className="text-xs flex items-center gap-1.5" style={{ color: C.red }}><AlertTriangle size={13} /> {err}</div>}
            <Button onClick={tryRecovery} disabled={checking || !recovery} className="justify-center mt-1">{checking ? t("login_checking") : t("login_unlock_btn")}</Button>
            {attempts < MAX_ATTEMPTS && (
              <button type="button" onClick={() => { setMode("password"); setErr(""); }} className="text-[11px] text-center underline" style={{ color: C.textFaint }}>
                {t("login_back_to_password")}
              </button>
            )}
          </div>
        )}

        <div className="text-[11px] text-center leading-snug" style={{ color: C.textFaint }}>
          {t("login_footer")}
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */
export default function IBoxApp() {
  return (
    <LangProvider>
      <IBoxAppInner />
    </LangProvider>
  );
}

function IBoxAppInner() {
  const { t, dir, lang } = useT();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [role, setRole] = useState("OWNER");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const perms = ROLES[role];

  useEffect(() => {
    // Fetch both keys in parallel (instead of one-after-another) so the
    // app reaches its first real screen roughly twice as fast.
    Promise.allSettled([
      window.storage.get(STORAGE_KEY, false),
      window.storage.get(AUTH_KEY, false),
    ]).then(([dataRes, authRes]) => {
      let parsed;
      try {
        parsed = dataRes.status === "fulfilled" && dataRes.value ? JSON.parse(dataRes.value.value) : seedData();
      } catch (e) {
        parsed = seedData();
      }
      setData(parsed);
      if (authRes.status === "fulfilled" && authRes.value && authRes.value.value === "1") setAuthed(true);
      setAuthChecked(true);
      setLoading(false);
    });
  }, []);

  const persist = useCallback(async (next) => {
    setData(next);
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify(next), false);
    } catch (e) {
      // non-fatal in-memory fallback
    }
  }, []);

  const resetDemo = () => persist(seedData());

  const logout = async () => {
    try { await window.storage.delete(AUTH_KEY, false); } catch (e) {}
    setAuthed(false);
  };

  // All hooks above this line run on every render, regardless of the
  // branches below — required so React's hook order never changes.
  if (loading || !authChecked || !data) {
    return (
      <div style={{ background: C.bg, color: C.textMuted, minHeight: 500 }} className="flex items-center justify-center font-medium">
        Loading SHX…
      </div>
    );
  }
  if (!authed) {
    return <LoginGate onSuccess={() => setAuthed(true)} />;
  }

  return (
    <div dir={dir} style={{ background: C.bg, color: C.text, fontFamily: fontFamily(lang), minHeight: "100dvh", WebkitFontSmoothing: "antialiased" }} className="min-h-screen w-full flex">
      <style>{`
        ${FONT_IMPORT}
        .mono { font-family: 'IBM Plex Mono', monospace; direction: ltr; unicode-bidi: isolate; }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        input, select, textarea { outline: none; }
        input:focus, select:focus, textarea:focus { box-shadow: 0 0 0 2px ${C.copper}55; border-color: ${C.copper} !important; }
        button { cursor: pointer; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; touch-action: manipulation; }
        @media (max-width: 767px) { input, select, textarea { font-size: 16px !important; } }
        .overflow-y-auto, .overflow-x-auto { -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
        .shx-sidebar {
          position: fixed; inset-inline-start: 0; top: 0; bottom: 0; z-index: 40;
          width: 260px; transform: translateX(var(--closed-x, 0));
          transition: transform 0.2s ease;
          padding-bottom: env(safe-area-inset-bottom);
        }
        .shx-sidebar.open { transform: translateX(0) !important; }
        @media (min-width: 768px) {
          .shx-sidebar { position: static; transform: none !important; width: 240px; padding-bottom: 0; }
        }
      `}</style>

      {sidebarOpen && (
        <div className="fixed inset-0 z-30" style={{ background: "#00000080" }} onClick={() => setSidebarOpen(false)} />
      )}

      <Sidebar tab={tab} setTab={setTab} perms={perms} open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} dir={dir} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar role={role} setRole={setRole} onReset={resetDemo} onLogout={logout} onMenuClick={() => setSidebarOpen(true)} />
        <div className="flex-1 overflow-y-auto p-3 sm:p-6" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
          {tab === "dashboard" && <Dashboard data={data} perms={perms} />}
          {tab === "orders" && <OrdersView data={data} persist={persist} perms={perms} role={role} />}
          {tab === "boxes" && <BoxesView data={data} persist={persist} perms={perms} role={role} />}
          {tab === "products" && <ProductsView data={data} persist={persist} perms={perms} role={role} />}
          {tab === "movements" && <MovementsView data={data} />}
          {tab === "audit" && <AuditView data={data} perms={perms} />}
        </div>
      </div>
    </div>
  );
}

/* ============================================================ UI PRIMITIVES */
function Card({ children, style, className = "" }) {
  return (
    <div
      className={`rounded-lg border p-4 ${className}`}
      style={{ background: C.surface, borderColor: C.border, ...style }}
    >
      {children}
    </div>
  );
}
function Pill({ children, tone = "muted" }) {
  const tones = {
    muted: { bg: C.borderSoft, color: C.textMuted },
    green: { bg: C.greenSoft, color: C.green },
    red: { bg: C.redSoft, color: C.red },
    amber: { bg: C.amberSoft, color: C.amber },
    copper: { bg: C.copperSoft, color: C.copperText },
  };
  const tn = tones[tone];
  return (
    <span
      className="px-2 py-0.5 rounded text-xs font-semibold inline-flex items-center gap-1"
      style={{ background: tn.bg, color: tn.color }}
    >
      {children}
    </span>
  );
}
function Button({ children, onClick, variant = "primary", disabled, className = "", type = "button" }) {
  const base = "px-3 py-2 rounded-md text-sm font-semibold inline-flex items-center gap-1.5 transition-colors";
  const styles = {
    primary: { background: disabled ? C.textFaint : C.copper, color: "#181008" },
    ghost: { background: "transparent", color: C.textMuted, border: `1px solid ${C.border}` },
    danger: { background: disabled ? C.textFaint : C.red, color: "#1c0e0c" },
    subtle: { background: C.surfaceHover, color: C.text },
  };
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`${base} ${className}`} style={{ ...styles[variant], opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
      {children}
    </button>
  );
}
function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-xs" style={{ color: C.textMuted }}>
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}
const inputStyle = { background: C.bgElevated, border: `1px solid ${C.border}`, color: C.text };
function TInput(props) {
  return <input {...props} className={`rounded-md px-2.5 py-1.5 text-sm ${props.className || ""}`} style={{ ...inputStyle, ...props.style }} />;
}
function Modal({ title, onClose, children, width = 560 }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "#00000090" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="rounded-xl border max-h-[90vh] overflow-y-auto w-full" style={{ background: C.bgElevated, borderColor: C.border, maxWidth: width }}>
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 z-10" style={{ borderColor: C.border, background: C.bgElevated }}>
          <h3 className="font-semibold text-base">{title}</h3>
          <button onClick={onClose} style={{ color: C.textMuted }}><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
function NoPermission({ what }) {
  const { t } = useT();
  return (
    <div className="flex items-center gap-2 text-sm p-3 rounded-md" style={{ background: C.redSoft, color: C.red }}>
      <ShieldCheck size={16} /> {t("no_permission_prefix")} {what}.
    </div>
  );
}

/* ============================================================ SIDEBAR / TOPBAR */
function Sidebar({ tab, setTab, perms, open, onNavigate, dir }) {
  const { t } = useT();
  const items = [
    { id: "dashboard", label: t("nav_dashboard"), icon: LayoutGrid },
    { id: "orders", label: t("nav_orders"), icon: ShoppingCart },
    { id: "boxes", label: t("nav_boxes"), icon: Boxes },
    { id: "products", label: t("nav_products"), icon: Package },
    { id: "movements", label: t("nav_movements"), icon: History },
    { id: "audit", label: t("nav_audit"), icon: ClipboardList, guard: perms.canViewAudit },
  ];
  return (
    <div
      className={`shx-sidebar flex flex-col shrink-0 ${open ? "open" : ""}`}
      style={{ background: C.bgElevated, borderInlineEnd: `1px solid ${C.border}`, "--closed-x": dir === "rtl" ? "100%" : "-100%" }}
    >
      <div className="px-5 py-5 flex items-center justify-between gap-2 border-b" style={{ borderColor: C.border }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md flex items-center justify-center font-bold" style={{ background: C.copper, color: "#1a1208" }}>
            <Warehouse size={18} />
          </div>
          <div>
            <div className="font-bold text-lg leading-none tracking-tight">SHX</div>
            <div className="text-[10px] uppercase tracking-widest" style={{ color: C.textFaint }}>{t("tagline")}</div>
          </div>
        </div>
        <button onClick={onNavigate} className="md:hidden" style={{ color: C.textFaint }}><X size={18} /></button>
      </div>
      <nav className="flex-1 py-3 px-2 flex flex-col gap-0.5 overflow-y-auto">
        {items.map((it) => {
          if (it.guard === false) return null;
          const active = tab === it.id;
          const Icon = it.icon;
          return (
            <button key={it.id} onClick={() => { setTab(it.id); onNavigate && onNavigate(); }} className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium"
              style={{ background: active ? C.copperSoft : "transparent", color: active ? C.copperText : C.textMuted, textAlign: "start" }}>
              <Icon size={16} /> {it.label}
            </button>
          );
        })}
      </nav>
      <div className="p-3 text-[11px] leading-snug border-t" style={{ borderColor: C.border, color: C.textFaint }}>
        {t("sidebar_footer")}
      </div>
    </div>
  );
}
function TopBar({ role, setRole, onReset, onLogout, onMenuClick }) {
  const { t, lang } = useT();
  return (
    <div className="min-h-14 shrink-0 border-b flex items-center justify-between gap-2 px-3 sm:px-6 py-2 flex-wrap md:flex-nowrap" style={{ borderColor: C.border, background: C.bgElevated, paddingTop: "max(8px, env(safe-area-inset-top))" }}>
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <button onClick={onMenuClick} className="md:hidden shrink-0" style={{ color: C.textMuted }}>
          <Menu size={20} />
        </button>
        <div className="relative flex-1 min-w-0 md:flex-none">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2" style={{ color: C.textFaint, insetInlineStart: 10 }} />
          <TInput placeholder={t("search_placeholder")} className="w-full md:w-72" style={{ paddingInlineStart: 32 }} />
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <span className="text-xs hidden sm:flex items-center gap-1" style={{ color: C.textFaint }}>
          <Check size={12} style={{ color: C.green }} /> {t("saved")}
        </span>
        <LangSwitch />
        <Button variant="ghost" onClick={onReset}><RotateCcw size={14} /> <span className="hidden sm:inline">{t("reset_demo")}</span></Button>
        <div className="flex items-center gap-2 text-sm">
          <Users size={14} className="hidden sm:block" style={{ color: C.textFaint }} />
          <span className="hidden lg:inline" style={{ color: C.textFaint }}>{t("viewing_as")}</span>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md px-2 py-1.5 text-sm font-semibold" style={{ ...inputStyle, color: C.copperText }}>
            {Object.keys(ROLES).map((k) => <option key={k} value={k}>{roleLabel(k, lang)}</option>)}
          </select>
        </div>
        <Button variant="ghost" onClick={onLogout}>{t("logout")}</Button>
      </div>
    </div>
  );
}

/* ============================================================ DOMAIN HELPERS */
function boxCost(box, products) {
  return box.components.reduce((sum, c) => {
    const p = products.find((x) => x.id === c.productId);
    return sum + (p ? p.cost : 0) * c.qty;
  }, 0);
}
function boxAvailable(box, products) {
  let min = Infinity;
  for (const c of box.components) {
    const p = products.find((x) => x.id === c.productId);
    if (!p) return 0;
    const can = Math.floor(p.stock / c.qty);
    if (can < min) min = can;
  }
  return min === Infinity ? 0 : min;
}
function stockStatus(p) {
  if (p.stock <= 0) return "out";
  if (p.stock <= p.minStock) return "low";
  return "ok";
}

/* ============================================================ DASHBOARD */
function Dashboard({ data, perms }) {
  const { t, lang } = useT();
  const { products, orders, boxes } = data;
  const confirmed = orders.filter((o) => o.status === "Confirmed" || o.status === "Completed");
  const today = todayStr();
  const month = monthStr();

  const todayOrders = confirmed.filter((o) => o.createdAt.slice(0, 10) === today);
  const monthOrders = confirmed.filter((o) => o.createdAt.slice(0, 7) === month);

  const totals = (list) => ({
    orders: list.length,
    boxesSold: list.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0),
    revenue: list.reduce((s, o) => s + o.revenue, 0),
    cost: list.reduce((s, o) => s + o.cost, 0),
    gross: list.reduce((s, o) => s + o.grossProfit, 0),
    net: list.reduce((s, o) => s + o.netProfit, 0),
  });
  const td = totals(todayOrders);
  const md = totals(monthOrders);

  const totalStockUnits = products.reduce((s, p) => s + p.stock, 0);
  const inventoryValue = products.reduce((s, p) => s + p.stock * p.cost, 0);
  const lowStock = products.filter((p) => stockStatus(p) === "low");
  const outStock = products.filter((p) => stockStatus(p) === "out");

  const boxAgg = {};
  confirmed.forEach((o) =>
    o.items.forEach((it) => {
      boxAgg[it.boxId] = boxAgg[it.boxId] || { qty: 0, revenue: 0, profit: 0 };
      boxAgg[it.boxId].qty += it.qty;
      boxAgg[it.boxId].revenue += it.qty * it.price;
      boxAgg[it.boxId].profit += it.qty * (it.price - it.unitCost);
    })
  );
  const boxRows = Object.entries(boxAgg).map(([id, v]) => ({ name: boxes.find((b) => b.id === id)?.name || id, ...v }));
  const topByQty = [...boxRows].sort((a, b) => b.qty - a.qty)[0];
  const topByRevenue = [...boxRows].sort((a, b) => b.revenue - a.revenue)[0];
  const topByProfit = [...boxRows].sort((a, b) => b.profit - a.profit)[0];

  const consumedByProduct = {};
  data.stockMovements.forEach((mv) => {
    if (mv.type === "Sale / Stock Out") consumedByProduct[mv.productId] = (consumedByProduct[mv.productId] || 0) + Math.abs(mv.qty);
  });
  const topConsumedId = Object.entries(consumedByProduct).sort((a, b) => b[1] - a[1])[0];
  const topConsumed = topConsumedId ? products.find((p) => p.id === topConsumedId[0]) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold">{t("dash_title")}</h1>
        <p className="text-sm" style={{ color: C.textMuted }}>{t("dash_subtitle")}</p>
      </div>

      <Section title={t("sec_today")}>
        <StatGrid>
          <Stat label={t("stat_orders")} value={td.orders} />
          <Stat label={t("stat_boxes_sold")} value={td.boxesSold} />
          <Stat label={t("stat_revenue")} value={money(td.revenue)} mono />
          {perms.canViewProfit && <Stat label={t("stat_product_cost")} value={money(td.cost)} mono />}
          {perms.canViewProfit && <Stat label={t("stat_gross_profit")} value={money(td.gross)} mono tone={td.gross >= 0 ? "green" : "red"} />}
          {perms.canViewProfit && <Stat label={t("stat_net_profit")} value={money(td.net)} mono tone={td.net >= 0 ? "green" : "red"} />}
        </StatGrid>
      </Section>

      <Section title={t("sec_month")}>
        <StatGrid>
          <Stat label={t("stat_total_orders")} value={md.orders} />
          <Stat label={t("stat_boxes_sold")} value={md.boxesSold} />
          <Stat label={t("stat_revenue")} value={money(md.revenue)} mono />
          {perms.canViewProfit && <Stat label={t("stat_total_costs")} value={money(md.cost)} mono />}
          {perms.canViewProfit && <Stat label={t("stat_total_profit")} value={money(md.net)} mono tone={md.net >= 0 ? "green" : "red"} />}
        </StatGrid>
      </Section>

      <Section title={t("sec_inventory")}>
        <StatGrid>
          <Stat label={t("stat_total_products")} value={products.length} />
          <Stat label={t("stat_total_stock_units")} value={totalStockUnits} />
          <Stat label={t("stat_inventory_value")} value={money(inventoryValue)} mono />
          <Stat label={t("stat_low_stock_products")} value={lowStock.length} tone={lowStock.length ? "amber" : undefined} />
          <Stat label={t("stat_out_of_stock_products")} value={outStock.length} tone={outStock.length ? "red" : undefined} />
        </StatGrid>
        {(lowStock.length > 0 || outStock.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {outStock.map((p) => <Pill key={p.id} tone="red">{p.name} · {t("pill_out_of_stock")}</Pill>)}
            {lowStock.map((p) => <Pill key={p.id} tone="amber">{p.name} · {t("pill_low_stock")} ({p.stock}/{p.minStock})</Pill>)}
          </div>
        )}
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="font-semibold text-sm mb-3">{t("chart_title")}</div>
          {boxRows.length === 0 ? (
            <EmptyNote text={t("chart_empty")} />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={boxRows}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: C.textMuted, fontSize: 11 }} />
                <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} />
                <Tooltip contentStyle={{ background: C.bgElevated, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }} />
                <Bar dataKey="revenue" fill={C.copper} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
        <Card>
          <div className="font-semibold text-sm mb-3">{t("top_products_title")}</div>
          <div className="flex flex-col gap-3 text-sm">
            <TopRow label={t("top_most_sold_box")} value={topByQty ? `${topByQty.name} — ${topByQty.qty} ${t("sold_suffix")}` : "—"} />
            <TopRow label={t("top_highest_revenue_box")} value={topByRevenue ? `${topByRevenue.name} — ${money(topByRevenue.revenue)}` : "—"} />
            {perms.canViewProfit && <TopRow label={t("top_highest_profit_box")} value={topByProfit ? `${topByProfit.name} — ${money(topByProfit.profit)}` : "—"} />}
            <TopRow label={t("top_most_consumed")} value={topConsumed ? `${topConsumed.name} — ${consumedByProduct[topConsumed.id]} ${t("used_suffix")}` : "—"} />
          </div>
        </Card>
      </div>
    </div>
  );
}
function Section({ title, children }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: C.textFaint }}>{title}</div>
      {children}
    </div>
  );
}
function StatGrid({ children }) {
  return <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))" }}>{children}</div>;
}
function Stat({ label, value, mono, tone }) {
  const toneColor = tone === "green" ? C.green : tone === "red" ? C.red : tone === "amber" ? C.amber : C.text;
  return (
    <Card>
      <div className="text-xs mb-1" style={{ color: C.textMuted }}>{label}</div>
      <div className={`text-xl font-bold ${mono ? "mono" : ""}`} style={{ color: toneColor }}>{value}</div>
    </Card>
  );
}
function TopRow({ label, value }) {
  return (
    <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: C.borderSoft }}>
      <span style={{ color: C.textMuted }}>{label}</span>
      <span className="font-semibold mono">{value}</span>
    </div>
  );
}
function EmptyNote({ text }) {
  return <div className="text-sm py-8 text-center" style={{ color: C.textFaint }}>{text}</div>;
}

/* ============================================================ PRODUCTS */
function ProductsView({ data, persist, perms, role }) {
  const { t, lang } = useT();
  const [editing, setEditing] = useState(null); // product or null
  const [stockFor, setStockFor] = useState(null);

  const saveProduct = (p) => {
    const products = p.id
      ? data.products.map((x) => (x.id === p.id ? p : x))
      : [...data.products, { ...p, id: `p${data.nextIds.product}` }];
    const audit = logEntry(data, role, p.id ? "Edited product" : "Created product", p.name);
    persist({ ...data, products, nextIds: { ...data.nextIds, product: data.nextIds.product + (p.id ? 0 : 1) }, auditLogs: [audit, ...data.auditLogs] });
    setEditing(null);
  };

  const addStock = (productId, qty, cost, supplier) => {
    const product = data.products.find((p) => p.id === productId);
    const products = data.products.map((p) => (p.id === productId ? { ...p, cost: cost, stock: p.stock + qty } : p));
    const mv = { id: `mv${data.nextIds.mv}`, date: nowIso(), productId, qty, type: "Purchase / Stock In", reason: supplier ? `Purchase from ${supplier}` : "Manual stock in", orderId: null, user: roleLabel(role, "en") };
    const audit = logEntry(data, role, "Added stock", `${product.name} +${qty} (new stock ${product.stock + qty})`);
    persist({ ...data, products, stockMovements: [mv, ...data.stockMovements], nextIds: { ...data.nextIds, mv: data.nextIds.mv + 1 }, auditLogs: [audit, ...data.auditLogs] });
    setStockFor(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{t("products_title")}</h1>
          <p className="text-sm" style={{ color: C.textMuted }}>{t("products_subtitle")}</p>
        </div>
        {perms.canManageProducts && <Button onClick={() => setEditing({})}><Plus size={15} /> {t("add_product")}</Button>}
      </div>

      <Card style={{ padding: 0 }}>
        <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: 760 }}>
          <thead>
            <tr className="border-b" style={{ borderColor: C.border, color: C.textFaint, textAlign: "start" }}>
              {[t("col_product"), t("col_sku"), t("col_category"), t("col_cost"), t("col_stock"), t("col_min"), t("col_value"), t("col_status"), ""].map((h, i) => (
                <th key={i} className="px-4 py-2.5 font-semibold text-xs uppercase tracking-wide" style={{ textAlign: "start" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.products.map((p) => {
              const status = stockStatus(p);
              return (
                <tr key={p.id} className="border-b" style={{ borderColor: C.borderSoft }}>
                  <td className="px-4 py-2.5 font-medium">{p.name}</td>
                  <td className="px-4 py-2.5 mono" style={{ color: C.textMuted }}>{p.sku}</td>
                  <td className="px-4 py-2.5" style={{ color: C.textMuted }}>{p.category}</td>
                  <td className="px-4 py-2.5 mono">{perms.canEditCost ? money(p.cost) : "—"}</td>
                  <td className="px-4 py-2.5 mono">{p.stock} {p.unit}</td>
                  <td className="px-4 py-2.5 mono" style={{ color: C.textFaint }}>{p.minStock}</td>
                  <td className="px-4 py-2.5 mono">{perms.canViewProfit ? money(p.stock * p.cost) : "—"}</td>
                  <td className="px-4 py-2.5">
                    {status === "ok" && <Pill tone="green">{t("status_in_stock")}</Pill>}
                    {status === "low" && <Pill tone="amber">{t("status_low_stock")}</Pill>}
                    {status === "out" && <Pill tone="red">{t("status_out_of_stock")}</Pill>}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex gap-1.5 justify-end">
                      {perms.canAdjustStock && <Button variant="subtle" onClick={() => setStockFor(p)}><Plus size={13}/>{t("btn_stock")}</Button>}
                      {perms.canManageProducts && <Button variant="ghost" onClick={() => setEditing(p)}><Pencil size={13} /></Button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </Card>

      {editing !== null && (
        perms.canManageProducts
          ? <ProductModal product={editing} onSave={saveProduct} onClose={() => setEditing(null)} />
          : <Modal title={t("add_product_title")} onClose={() => setEditing(null)}><NoPermission what={t("managing_products")} /></Modal>
      )}
      {stockFor && <StockInModal product={stockFor} onSave={addStock} onClose={() => setStockFor(null)} />}
    </div>
  );
}
function ProductModal({ product, onSave, onClose }) {
  const { t } = useT();
  const [f, setF] = useState({ name: "", sku: "", category: "", cost: 0, price: 0, stock: 0, minStock: 5, unit: "pcs", ...product });
  return (
    <Modal title={product?.id ? t("edit_product_title") : t("add_product_title")} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t("field_name")}><TInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={t("field_sku")}><TInput value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} /></Field>
        <Field label={t("field_category")}><TInput value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
        <Field label={t("field_unit")}><TInput value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
        <Field label={t("field_purchase_cost")}><TInput type="number" value={f.cost} onChange={(e) => setF({ ...f, cost: +e.target.value })} /></Field>
        <Field label={t("field_default_price")}><TInput type="number" value={f.price} onChange={(e) => setF({ ...f, price: +e.target.value })} /></Field>
        <Field label={t("field_opening_stock")}><TInput type="number" value={f.stock} onChange={(e) => setF({ ...f, stock: +e.target.value })} /></Field>
        <Field label={t("field_min_stock")}><TInput type="number" value={f.minStock} onChange={(e) => setF({ ...f, minStock: +e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>{t("btn_cancel")}</Button>
        <Button onClick={() => onSave(f)} disabled={!f.name || !f.sku}><Check size={14} /> {t("btn_save_product")}</Button>
      </div>
    </Modal>
  );
}
function StockInModal({ product, onSave, onClose }) {
  const { t } = useT();
  const [qty, setQty] = useState(0);
  const [cost, setCost] = useState(product.cost);
  const [supplier, setSupplier] = useState("");
  return (
    <Modal title={`${t("add_stock_title")} — ${product.name}`} onClose={onClose} width={420}>
      <div className="flex flex-col gap-3">
        <Field label={t("field_qty_received")}><TInput type="number" value={qty} onChange={(e) => setQty(+e.target.value)} /></Field>
        <Field label={t("field_purchase_cost_per_unit")}><TInput type="number" value={cost} onChange={(e) => setCost(+e.target.value)} /></Field>
        <Field label={t("field_supplier_optional")}><TInput value={supplier} onChange={(e) => setSupplier(e.target.value)} /></Field>
        <div className="text-sm mono p-2.5 rounded-md" style={{ background: C.bgElevated, color: C.textMuted }}>
          {t("total_label")}: {money(qty * cost)} · {t("new_stock_label")}: {product.stock + qty}
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>{t("btn_cancel")}</Button>
        <Button onClick={() => onSave(product.id, qty, cost, supplier)} disabled={qty <= 0}><Check size={14} /> {t("btn_save")}</Button>
      </div>
    </Modal>
  );
}

/* ============================================================ BOXES */
function BoxesView({ data, persist, perms, role }) {
  const { t } = useT();
  const [editing, setEditing] = useState(null);
  const [expanded, setExpanded] = useState(null);

  const saveBox = (b) => {
    const boxes = b.id ? data.boxes.map((x) => (x.id === b.id ? b : x)) : [...data.boxes, { ...b, id: `b${data.nextIds.box}` }];
    const audit = logEntry(data, role, b.id ? "Edited box" : "Created box", b.name);
    persist({ ...data, boxes, nextIds: { ...data.nextIds, box: data.nextIds.box + (b.id ? 0 : 1) }, auditLogs: [audit, ...data.auditLogs] });
    setEditing(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{t("boxes_title")}</h1>
          <p className="text-sm" style={{ color: C.textMuted }}>{t("boxes_subtitle")}</p>
        </div>
        {perms.canManageBoxes && <Button onClick={() => setEditing({})}><Plus size={15} /> {t("add_box")}</Button>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {data.boxes.map((b) => {
          const cost = boxCost(b, data.products);
          const available = boxAvailable(b, data.products);
          const profit = b.price - cost;
          const margin = b.price ? (profit / b.price) * 100 : 0;
          const isOpen = expanded === b.id;
          return (
            <Card key={b.id}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold text-base">{b.name}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.textFaint }}>{b.components.length} {t("components_suffix")}</div>
                </div>
                <div className="flex gap-1.5">
                  {perms.canManageBoxes && <Button variant="ghost" onClick={() => setEditing(b)}><Pencil size={13} /></Button>}
                  <button onClick={() => setExpanded(isOpen ? null : b.id)} style={{ color: C.textMuted }}>
                    {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                <MiniStat label={t("mini_cost")} value={money(cost)} show={perms.canViewProfit} />
                <MiniStat label={t("mini_price")} value={money(b.price)} show />
                <MiniStat label={t("mini_profit")} value={money(profit)} show={perms.canViewProfit} tone={profit >= 0 ? "green" : "red"} />
                <MiniStat label={t("mini_margin")} value={`${fmt(margin)}%`} show={perms.canViewProfit} />
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm" style={{ color: C.textMuted }}>{t("available_to_sell")}</span>
                {available > 0 ? <Pill tone="green">{available} {t("boxes_unit")}</Pill> : <Pill tone="red">{t("pill_out_of_stock")}</Pill>}
              </div>

              {isOpen && (
                <div className="mt-3 pt-3 border-t flex flex-col gap-1.5" style={{ borderColor: C.borderSoft }}>
                  {b.components.map((c) => {
                    const p = data.products.find((x) => x.id === c.productId);
                    const can = p ? Math.floor(p.stock / c.qty) : 0;
                    const limiting = can === available && available >= 0;
                    return (
                      <div key={c.productId} className="flex items-center justify-between text-sm">
                        <span>{p?.name || c.productId} <span className="mono" style={{ color: C.textFaint }}>×{c.qty}</span></span>
                        <span className="mono text-xs" style={{ color: limiting ? C.copperText : C.textFaint }}>
                          {p?.stock ?? 0} {t("in_stock_suffix")} {limiting && t("limiting_suffix")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {editing !== null && (
        perms.canManageBoxes
          ? <BoxModal box={editing} products={data.products} onSave={saveBox} onClose={() => setEditing(null)} />
          : <Modal title={t("add_box_title")} onClose={() => setEditing(null)}><NoPermission what={t("managing_boxes")} /></Modal>
      )}
    </div>
  );
}
function MiniStat({ label, value, show, tone }) {
  const color = tone === "green" ? C.green : tone === "red" ? C.red : C.text;
  return (
    <div className="rounded-md px-2 py-1.5" style={{ background: C.bgElevated }}>
      <div className="text-[10px]" style={{ color: C.textFaint }}>{label}</div>
      <div className="text-sm font-semibold mono" style={{ color: show ? color : C.textFaint }}>{show ? value : "—"}</div>
    </div>
  );
}
function BoxModal({ box, products, onSave, onClose }) {
  const { t } = useT();
  const [name, setName] = useState(box?.name || "");
  const [price, setPrice] = useState(box?.price || 0);
  const [components, setComponents] = useState(box?.components || []);

  const cost = components.reduce((s, c) => { const p = products.find((x) => x.id === c.productId); return s + (p ? p.cost * c.qty : 0); }, 0);
  const profit = price - cost;
  const margin = price ? (profit / price) * 100 : 0;

  const addComp = () => setComponents([...components, { productId: products[0]?.id, qty: 1 }]);
  const updateComp = (i, patch) => setComponents(components.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const removeComp = (i) => setComponents(components.filter((_, idx) => idx !== i));

  return (
    <Modal title={box?.id ? t("edit_box_title") : t("add_box_title")} onClose={onClose} width={620}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Field label={t("field_box_name")}><TInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t("field_default_selling_price")}><TInput type="number" value={price} onChange={(e) => setPrice(+e.target.value)} /></Field>
      </div>

      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-bold uppercase tracking-widest" style={{ color: C.textFaint }}>{t("components_label")}</div>
        <Button variant="subtle" onClick={addComp}><Plus size={13} /> {t("add_component")}</Button>
      </div>
      <div className="flex flex-col gap-2 mb-4">
        {components.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <select value={c.productId} onChange={(e) => updateComp(i, { productId: e.target.value })} className="flex-1 rounded-md px-2.5 py-1.5 text-sm" style={inputStyle}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({money(p.cost)})</option>)}
            </select>
            <TInput type="number" value={c.qty} onChange={(e) => updateComp(i, { qty: +e.target.value })} className="w-20" />
            <button onClick={() => removeComp(i)} style={{ color: C.textFaint }}><Trash2 size={15} /></button>
          </div>
        ))}
        {components.length === 0 && <EmptyNote text={t("add_at_least_one_component")} />}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-md" style={{ background: C.bgElevated }}>
        <MiniStat label={t("component_cost")} value={money(cost)} show />
        <MiniStat label={t("expected_profit")} value={money(profit)} show tone={profit >= 0 ? "green" : "red"} />
        <MiniStat label={t("expected_margin")} value={`${fmt(margin)}%`} show />
      </div>

      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>{t("btn_cancel")}</Button>
        <Button onClick={() => onSave({ id: box?.id, name, price, components })} disabled={!name || components.length === 0}><Check size={14} /> {t("btn_save_box")}</Button>
      </div>
    </Modal>
  );
}

/* ============================================================ ORDERS */
function OrdersView({ data, persist, perms, role }) {
  const { t, lang } = useT();
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState(null);

  const confirmOrder = (draftItems, discount, expenses) => {
    // aggregate required qty per product
    const required = {};
    draftItems.forEach((it) => {
      const box = data.boxes.find((b) => b.id === it.boxId);
      box.components.forEach((c) => { required[c.productId] = (required[c.productId] || 0) + c.qty * it.qty; });
    });
    const shortages = [];
    Object.entries(required).forEach(([pid, need]) => {
      const p = data.products.find((x) => x.id === pid);
      if (!p || p.stock < need) shortages.push({ name: p?.name || pid, need, available: p?.stock || 0 });
    });
    if (shortages.length > 0) return { ok: false, shortages };

    const orderNo = data.nextOrderNo;
    let products = [...data.products];
    const movements = [];
    let cost = 0, revenue = 0;

    draftItems.forEach((it) => {
      const box = data.boxes.find((b) => b.id === it.boxId);
      const unitCost = boxCost(box, data.products);
      cost += unitCost * it.qty;
      revenue += it.price * it.qty;
      box.components.forEach((c) => {
        products = products.map((p) => (p.id === c.productId ? { ...p, stock: p.stock - c.qty * it.qty } : p));
        movements.push({
          id: `mv${data.nextIds.mv + movements.length}`, date: nowIso(), productId: c.productId,
          qty: -(c.qty * it.qty), type: "Sale / Stock Out",
          reason: `${box.name} × ${it.qty} — Order #${orderNo}`, orderId: orderNo, user: roleLabel(role, "en"),
        });
      });
      it.unitCost = unitCost;
    });

    const grossProfit = revenue - cost;
    const netProfit = revenue - cost - discount - expenses;
    const order = {
      id: `o${data.nextIds.order}`, number: orderNo, createdAt: nowIso(), status: "Confirmed",
      items: draftItems, discount, expenses, revenue, cost, grossProfit, netProfit,
      createdBy: roleLabel(role, "en"),
    };
    const audit = logEntry(data, role, "Created order", `Order #${orderNo} — ${money(revenue)} revenue`);

    persist({
      ...data, products, orders: [order, ...data.orders],
      stockMovements: [...movements, ...data.stockMovements],
      nextOrderNo: orderNo + 1,
      nextIds: { ...data.nextIds, mv: data.nextIds.mv + movements.length, order: data.nextIds.order + 1 },
      auditLogs: [audit, ...data.auditLogs],
    });
    return { ok: true };
  };

  const cancelOrder = (order) => {
    let products = [...data.products];
    const movements = [];
    order.items.forEach((it) => {
      const box = data.boxes.find((b) => b.id === it.boxId);
      box.components.forEach((c) => {
        products = products.map((p) => (p.id === c.productId ? { ...p, stock: p.stock + c.qty * it.qty } : p));
        movements.push({
          id: `mv${data.nextIds.mv + movements.length}`, date: nowIso(), productId: c.productId,
          qty: c.qty * it.qty, type: "Order cancellation",
          reason: `Reversal — Order #${order.number} cancelled`, orderId: order.number, user: roleLabel(role, "en"),
        });
      });
    });
    const orders = data.orders.map((o) => (o.id === order.id ? { ...o, status: "Cancelled" } : o));
    const audit = logEntry(data, role, "Cancelled order", `Order #${order.number}`);
    persist({
      ...data, products, orders,
      stockMovements: [...movements, ...data.stockMovements],
      nextIds: { ...data.nextIds, mv: data.nextIds.mv + movements.length },
      auditLogs: [audit, ...data.auditLogs],
    });
    setViewing(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{t("orders_title")}</h1>
          <p className="text-sm" style={{ color: C.textMuted }}>{t("orders_subtitle")}</p>
        </div>
        {perms.canCreateOrders && <Button onClick={() => setCreating(true)}><Plus size={15} /> {t("new_order")}</Button>}
      </div>

      <Card style={{ padding: 0 }}>
        <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: 820 }}>
          <thead>
            <tr className="border-b" style={{ borderColor: C.border, color: C.textFaint }}>
              {[t("col_order_no"), t("col_date"), t("col_items"), t("col_revenue"), t("col_net_profit"), t("col_status_h"), ""].map((h, i) => (
                <th key={i} className="px-4 py-2.5 font-semibold text-xs uppercase tracking-wide" style={{ textAlign: "start" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.orders.length === 0 && (
              <tr><td colSpan={7}><EmptyNote text={t("no_orders_yet")} /></td></tr>
            )}
            {data.orders.map((o) => (
              <tr key={o.id} className="border-b" style={{ borderColor: C.borderSoft }}>
                <td className="px-4 py-2.5 font-semibold mono">#{o.number}</td>
                <td className="px-4 py-2.5 mono text-xs" style={{ color: C.textMuted }}>{new Date(o.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2.5">{o.items.map((i) => `${data.boxes.find((b) => b.id === i.boxId)?.name} ×${i.qty}`).join(", ")}</td>
                <td className="px-4 py-2.5 mono">{money(o.revenue)}</td>
                <td className="px-4 py-2.5 mono" style={{ color: perms.canViewProfit ? (o.netProfit >= 0 ? C.green : C.red) : C.textFaint }}>
                  {perms.canViewProfit ? money(o.netProfit) : "—"}
                </td>
                <td className="px-4 py-2.5">
                  <Pill tone={o.status === "Confirmed" ? "green" : o.status === "Cancelled" ? "red" : "muted"}>{statusLabel(o.status, lang)}</Pill>
                </td>
                <td className="px-4 py-2.5" style={{ textAlign: "end" }}><Button variant="ghost" onClick={() => setViewing(o)}><Eye size={13} /> {t("btn_view")}</Button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>

      {creating && <NewOrderModal data={data} perms={perms} onConfirm={confirmOrder} onClose={() => setCreating(false)} />}
      {viewing && <OrderDetailModal order={viewing} data={data} perms={perms} onCancel={cancelOrder} onClose={() => setViewing(null)} />}
    </div>
  );
}

function NewOrderModal({ data, perms, onConfirm, onClose }) {
  const { t } = useT();
  const [items, setItems] = useState([]); // {boxId, qty, price}
  const [discount, setDiscount] = useState(0);
  const [expenses, setExpenses] = useState(0);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const addBox = (box) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.boxId === box.id);
      if (existing) return prev.map((i) => (i.boxId === box.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { boxId: box.id, qty: 1, price: box.price }];
    });
  };
  const updateItem = (boxId, patch) => setItems(items.map((i) => (i.boxId === boxId ? { ...i, ...patch } : i)));
  const removeItem = (boxId) => setItems(items.filter((i) => i.boxId !== boxId));

  const revenue = items.reduce((s, i) => s + i.qty * i.price, 0);
  const cost = items.reduce((s, i) => { const box = data.boxes.find((b) => b.id === i.boxId); return s + boxCost(box, data.products) * i.qty; }, 0);
  const grossProfit = revenue - cost;
  const netProfit = revenue - cost - discount - expenses;
  const margin = revenue ? (netProfit / revenue) * 100 : 0;

  const handleConfirm = () => {
    const res = onConfirm(items, discount, expenses);
    if (!res.ok) setError(res.shortages);
    else setDone(true);
  };

  if (!perms.canCreateOrders) {
    return <Modal title={t("new_order")} onClose={onClose}><NoPermission what={t("creating_orders")} /></Modal>;
  }
  if (done) {
    return (
      <Modal title={t("order_confirmed_title")} onClose={onClose} width={420}>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: C.greenSoft, color: C.green }}><Check size={24} /></div>
          <div className="font-semibold">{t("order_confirmed_msg")}</div>
          <Button onClick={onClose}>{t("btn_done")}</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={t("new_order")} onClose={onClose} width={720}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        {data.boxes.map((b) => {
          const available = boxAvailable(b, data.products);
          return (
            <button key={b.id} onClick={() => available > 0 && addBox(b)} disabled={available <= 0}
              className="rounded-lg border p-3" style={{ textAlign: "start", borderColor: C.border, background: C.bgElevated, opacity: available > 0 ? 1 : 0.5, cursor: available > 0 ? "pointer" : "not-allowed" }}>
              <div className="font-semibold text-sm">{b.name}</div>
              <div className="text-xs mono mt-1" style={{ color: C.textFaint }}>{t("mini_cost")} {money(boxCost(b, data.products))} · {t("mini_price")} {money(b.price)}</div>
              <div className="mt-1.5">{available > 0 ? <Pill tone="green">{t("available_label")}: {available}</Pill> : <Pill tone="red">{t("pill_out_of_stock")}</Pill>}</div>
            </button>
          );
        })}
      </div>

      {items.length > 0 && (
        <div className="flex flex-col gap-2 mb-4">
          {items.map((it) => {
            const box = data.boxes.find((b) => b.id === it.boxId);
            return (
              <div key={it.boxId} className="flex items-center gap-2 flex-wrap p-2.5 rounded-md" style={{ background: C.bgElevated }}>
                <div className="text-sm font-medium flex-1 min-w-[110px]">{box.name}</div>
                <button onClick={() => updateItem(it.boxId, { qty: Math.max(1, it.qty - 1) })} className="w-6 h-6 rounded flex items-center justify-center" style={{ background: C.surfaceHover }}><Minus size={12} /></button>
                <span className="w-6 text-center mono text-sm">{it.qty}</span>
                <button onClick={() => updateItem(it.boxId, { qty: it.qty + 1 })} className="w-6 h-6 rounded flex items-center justify-center" style={{ background: C.surfaceHover }}><Plus size={12} /></button>
                <TInput type="number" value={it.price} onChange={(e) => updateItem(it.boxId, { price: +e.target.value })} className="w-24" />
                <button onClick={() => removeItem(it.boxId)} style={{ color: C.textFaint }}><Trash2 size={14} /></button>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Field label={t("field_discount")}><TInput type="number" value={discount} onChange={(e) => setDiscount(+e.target.value)} /></Field>
        <Field label={t("field_expenses")}><TInput type="number" value={expenses} onChange={(e) => setExpenses(+e.target.value)} /></Field>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-md" style={{ background: C.bgElevated }}>
        <MiniStat label={t("summary_revenue")} value={money(revenue)} show />
        <MiniStat label={t("summary_cost")} value={money(cost)} show={perms.canViewProfit} />
        <MiniStat label={t("summary_gross_profit")} value={money(grossProfit)} show={perms.canViewProfit} tone={grossProfit >= 0 ? "green" : "red"} />
        <MiniStat label={t("summary_net_profit_margin")} value={`${money(netProfit)} · ${fmt(margin)}%`} show={perms.canViewProfit} tone={netProfit >= 0 ? "green" : "red"} />
      </div>

      {error && (
        <div className="mt-3 p-3 rounded-md text-sm flex flex-col gap-1" style={{ background: C.redSoft, color: C.red }}>
          <div className="font-semibold flex items-center gap-1.5"><AlertTriangle size={14} /> {t("insufficient_stock")}</div>
          {error.map((s) => <div key={s.name}>{t("cannot_fulfil")} — {s.name}: {t("available_word")} {s.available}, {t("required_word")} {s.need} ({t("shortage_word")} {s.need - s.available}).</div>)}
        </div>
      )}

      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>{t("btn_cancel")}</Button>
        <Button onClick={handleConfirm} disabled={items.length === 0}><Check size={14} /> {t("btn_confirm_order")}</Button>
      </div>
    </Modal>
  );
}

function OrderDetailModal({ order, data, perms, onCancel, onClose }) {
  const { t, lang } = useT();
  const movements = data.stockMovements.filter((m) => m.orderId === order.number);
  return (
    <Modal title={`${t("col_order_no")} #${order.number}`} onClose={onClose} width={560}>
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm" style={{ color: C.textMuted }}>
          {t("created_by_label")} <span className="font-semibold" style={{ color: C.text }}>{order.createdBy}</span> · {new Date(order.createdAt).toLocaleString()}
        </div>
        <Pill tone={order.status === "Confirmed" ? "green" : order.status === "Cancelled" ? "red" : "muted"}>{statusLabel(order.status, lang)}</Pill>
      </div>

      <div className="flex flex-col gap-2 mb-4">
        {order.items.map((it) => {
          const box = data.boxes.find((b) => b.id === it.boxId);
          return (
            <div key={it.boxId} className="flex items-center justify-between text-sm p-2.5 rounded-md" style={{ background: C.bgElevated }}>
              <span>{box?.name} × {it.qty}</span>
              <span className="mono">{money(it.price)} / unit</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm mb-4">
        <RowKV label={t("summary_revenue")} value={money(order.revenue)} />
        {perms.canViewProfit && <RowKV label={t("summary_cost")} value={money(order.cost)} />}
        <RowKV label={t("field_discount").replace(" (₺)", "")} value={money(order.discount)} />
        <RowKV label={t("field_expenses").split(" (")[0]} value={money(order.expenses)} />
        {perms.canViewProfit && <RowKV label={t("stat_net_profit")} value={money(order.netProfit)} tone={order.netProfit >= 0 ? "green" : "red"} bold />}
      </div>

      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: C.textFaint }}>{t("stock_impact")}</div>
      <div className="flex flex-col gap-1 mb-4">
        {movements.map((m) => {
          const p = data.products.find((x) => x.id === m.productId);
          return (
            <div key={m.id} className="flex items-center justify-between text-xs mono">
              <span style={{ color: C.textMuted }}>{p?.name}</span>
              <span style={{ color: m.qty < 0 ? C.red : C.green }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</span>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>{t("btn_close")}</Button>
        {order.status === "Confirmed" && perms.canCancelOrders && (
          <Button variant="danger" onClick={() => onCancel(order)}><RotateCcw size={14} /> {t("btn_cancel_order")}</Button>
        )}
      </div>
    </Modal>
  );
}
function RowKV({ label, value, tone, bold }) {
  const color = tone === "green" ? C.green : tone === "red" ? C.red : C.text;
  return (
    <div className="flex items-center justify-between p-2 rounded-md" style={{ background: C.bgElevated }}>
      <span style={{ color: C.textMuted }}>{label}</span>
      <span className={`mono ${bold ? "font-bold" : ""}`} style={{ color }}>{value}</span>
    </div>
  );
}

/* ============================================================ STOCK MOVEMENTS */
function MovementsView({ data }) {
  const { t, lang } = useT();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold">{t("movements_title")}</h1>
        <p className="text-sm" style={{ color: C.textMuted }}>{t("movements_subtitle")}</p>
      </div>
      <Card style={{ padding: 0 }}>
        <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: 760 }}>
          <thead>
            <tr className="border-b" style={{ borderColor: C.border, color: C.textFaint }}>
              {[t("col_datetime"), t("col_product"), t("col_qty"), t("col_type"), t("col_reason"), t("col_user")].map((h, i) => (
                <th key={i} className="px-4 py-2.5 font-semibold text-xs uppercase tracking-wide" style={{ textAlign: "start" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.stockMovements.length === 0 && <tr><td colSpan={6}><EmptyNote text={t("no_movements")} /></td></tr>}
            {data.stockMovements.slice(0, 200).map((m) => {
              const p = data.products.find((x) => x.id === m.productId);
              return (
                <tr key={m.id} className="border-b" style={{ borderColor: C.borderSoft }}>
                  <td className="px-4 py-2.5 mono text-xs" style={{ color: C.textMuted }}>{new Date(m.date).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium">{p?.name || m.productId}</td>
                  <td className="px-4 py-2.5 mono" style={{ color: m.qty < 0 ? C.red : C.green }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                  <td className="px-4 py-2.5"><Pill>{typeLabel(m.type, lang)}</Pill></td>
                  <td className="px-4 py-2.5" style={{ color: C.textMuted }}>{m.reason}</td>
                  <td className="px-4 py-2.5" style={{ color: C.textFaint }}>{m.user}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </Card>
    </div>
  );
}

/* ============================================================ AUDIT LOG */
function logEntry(data, role, action, details) {
  return { id: `a${data.nextIds.audit}`, date: nowIso(), user: roleLabel(role, "en"), action, details };
}
function AuditView({ data, perms }) {
  const { t, lang } = useT();
  if (!perms.canViewAudit) return <NoPermission what={t("viewing_audit_perm")} />;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold">{t("audit_title")}</h1>
        <p className="text-sm" style={{ color: C.textMuted }}>{t("audit_subtitle")}</p>
      </div>
      <Card style={{ padding: 0 }}>
        <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: 640 }}>
          <thead>
            <tr className="border-b" style={{ borderColor: C.border, color: C.textFaint }}>
              {[t("col_datetime"), t("col_user"), t("col_action"), t("col_details")].map((h, i) => (
                <th key={i} className="px-4 py-2.5 font-semibold text-xs uppercase tracking-wide" style={{ textAlign: "start" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.auditLogs.length === 0 && <tr><td colSpan={4}><EmptyNote text={t("no_activity")} /></td></tr>}
            {data.auditLogs.slice(0, 200).map((a) => (
              <tr key={a.id} className="border-b" style={{ borderColor: C.borderSoft }}>
                <td className="px-4 py-2.5 mono text-xs" style={{ color: C.textMuted }}>{new Date(a.date).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-medium">{a.user}</td>
                <td className="px-4 py-2.5"><Pill tone="copper">{actionLabel(a.action, lang)}</Pill></td>
                <td className="px-4 py-2.5" style={{ color: C.textMuted }}>{a.details}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </div>
  );
}
