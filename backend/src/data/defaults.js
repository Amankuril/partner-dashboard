// Platform settings the partner side reads. In Aodo the admin edits these; here they are fixed defaults
// (the Setting collection can override any of them by key).

/** The documents asked for at sign-up (Aodo api/partnerDocs.js DEFAULT_DOCS). */
export const PARTNER_DOCS = {
  restaurant: [
    { key: 'pan', label: 'PAN card', required: true, askNumber: true, numberLabel: 'PAN number', askExpiry: false, foodOnly: false },
    { key: 'gst', label: 'GST certificate', required: false, askNumber: true, numberLabel: 'GST number', askExpiry: false, foodOnly: false },
    { key: 'fssai', label: 'FSSAI licence', required: true, askNumber: true, numberLabel: 'FSSAI number', askExpiry: true, foodOnly: true },
  ],
  grocery: [
    { key: 'pan', label: 'PAN card', required: true, askNumber: true, numberLabel: 'PAN number', askExpiry: false, foodOnly: false },
    { key: 'gst', label: 'GST certificate', required: false, askNumber: true, numberLabel: 'GST number', askExpiry: false, foodOnly: false },
    { key: 'fssai', label: 'FSSAI licence', required: true, askNumber: true, numberLabel: 'FSSAI number', askExpiry: true, foodOnly: true },
  ],
};

export const STORE_TYPES = [
  { id: 'grocery', label: 'Grocery', food: true },
  { id: 'kirana', label: 'Kirana', food: true },
  { id: 'supermarket', label: 'Supermarket', food: true },
  { id: 'pet', label: 'Pet supplies', food: false },
  { id: 'electronics', label: 'Electronics', food: false },
  { id: 'stationery', label: 'Stationery', food: false },
  { id: 'general', label: 'General store', food: false },
];
export const sellsFood = storeType => !!STORE_TYPES.find(t => t.id === storeType)?.food;

export const CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Fast Food', 'Pizza', 'Biryani', 'Desserts', 'Beverages', 'Street Food', 'Healthy', 'Bakery', 'Cafe', 'Continental', 'Mughlai', 'Italian', 'Seafood'];

/** What the platform charges and how payouts work (the Commission & Payouts screen). */
export const RULES = {
  restaurant: {
    commission: { percent: 18, note: 'Charged on the item total of every delivered order (before taxes and packaging).' },
    delivery: { note: 'Delivery partners are assigned by the platform. The delivery fee is paid by the customer and is not shared with you.', freeDeliveryAbove: 299 },
    tax: { gstOnFoodPercent: 5, gstOnCommissionPercent: 18, tdsPercent: 1, note: 'The platform collects and pays 5% GST on food. 18% GST applies on the commission. 1% TDS is deducted under section 194-O.' },
    payouts: { cycle: 'Weekly, every Wednesday', minimumWithdrawal: 500, instantWithdrawal: true, note: 'Earnings move to your wallet when an order is delivered. Withdraw any time once you have the minimum.' },
    cancellation: { note: 'An order you reject or cancel after accepting is not paid out. Repeated rejections lower your ranking.' },
  },
  grocery: {
    commission: { percent: 12, note: 'Charged on the item total of every delivered order.' },
    delivery: { note: 'Delivery partners are assigned by the platform. Packing must be ready within your packing time.', freeDeliveryAbove: 199 },
    tax: { gstOnFoodPercent: 0, gstOnCommissionPercent: 18, tdsPercent: 1, note: 'GST on products is as per the product\'s HSN rate and is included in your selling price. 18% GST applies on the commission. 1% TDS is deducted under section 194-O.' },
    payouts: { cycle: 'Weekly, every Wednesday', minimumWithdrawal: 500, instantWithdrawal: true, note: 'Earnings move to your wallet when an order is delivered. A returned item\'s refund is taken from the next payout.' },
    cancellation: { note: 'Items marked out of stock after an order is placed are refunded to the customer from your earnings.' },
    bulk: { enabled: true, maxDiscountPercent: 40 },
  },
};

export const REFERRAL = { rewardPerApproval: 1000, limit: 20, note: 'You get the reward when the partner you invited completes 25 delivered orders.' };

/** Platform categories (read-only for partners): the starting list on the category picker. */
export const GLOBAL_CATEGORIES = {
  restaurant: ['Starters', 'Main Course', 'Biryani', 'Breads', 'Rice & Noodles', 'Pizza', 'Burgers', 'Rolls & Wraps', 'Desserts', 'Beverages', 'Thali', 'Combos'],
  grocery: ['Fruits & Vegetables', 'Dairy & Bakery', 'Staples & Atta', 'Snacks & Namkeen', 'Beverages', 'Personal Care', 'Household Essentials', 'Packaged Food', 'Baby Care', 'Pet Care'],
};

export const ITEM_BRANDS = {
  restaurant: ['House Special', 'Chef\'s Choice', 'Healthy Bowl'],
  grocery: ['Amul', 'Tata', 'Aashirvaad', 'Fortune', 'Britannia', 'Haldiram\'s', 'Nestle', 'Patanjali', 'Dabur', 'Parle'],
};

export const FAQS = [
  { q: 'How do I go offline for some time?', a: 'Use the Online switch at the top of the dashboard. You can pause for 15, 30 or 60 minutes, or go offline until you switch back.' },
  { q: 'When do I get paid?', a: 'Every delivered order credits your wallet with your earning (order value less commission). Withdraw from Earnings & Wallet once you have the minimum amount.' },
  { q: 'How do I add a new dish or product?', a: 'Open Menu (or Products), pick a category and press Add item. You can also upload many items at once from a sheet in Bulk Upload.' },
  { q: 'Can I run my own discount?', a: 'Yes. In Offers & Coupons create a coupon code, a buy-one-get-one offer or a free gift above an order amount. You fund these discounts.' },
  { q: 'How do I change my bank account?', a: 'Open Business Profile > Bank account. A change applies to the next payout.' },
  { q: 'An order was cancelled by mistake. What now?', a: 'Raise a ticket from Support with the order number. Our team will look into it within 24 hours.' },
];

export const CMS_PAGES = [
  {
    slug: 'partner-terms',
    title: 'Partner Terms of Service',
    summary: 'The agreement between you and the platform for listing and selling.',
    body: `1. Listing. You agree that the name, address, menu or product list, prices and photos you provide are accurate and that you have the right to use them.

2. Orders. You will accept or reject each order promptly, prepare it as described and hand it over to the assigned delivery partner within the time you set.

3. Pricing. Prices you list must not be higher than the prices you charge at your own counter for the same item.

4. Commission and payouts. The platform keeps the commission shown in Commission & Payouts from every delivered order. The rest is credited to your wallet and paid out to your bank account on request.

5. Taxes. You are responsible for your own GST registration and returns. The platform collects and deposits tax where the law requires it to.

6. Food safety and quality. Restaurant partners must hold a valid FSSAI licence. Grocery partners must not sell expired, damaged or restricted goods.

7. Customer data. Customer details shared with you for an order may only be used to fulfil that order.

8. Suspension. The platform may pause your listing for repeated cancellations, poor ratings, invalid documents or a breach of these terms, after giving you notice.

9. Ending the agreement. You can close your account at any time from Settings when you have no open orders and no pending payout.`,
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    summary: 'What we collect about your business and how we use it.',
    body: `We collect the details you give us at sign-up (business and owner details, documents and bank account), the details of your outlets and the orders you receive.

We use them to verify your business, show your outlets to customers, pay you, send you order alerts and improve the service.

Your documents and bank details are stored privately and are only seen by our verification and finance teams.

We do not sell your data. We share order details with the delivery partner assigned to an order, and with authorities when the law requires.

You can ask for a copy of your data or ask us to delete it by raising a support ticket.`,
  },
  {
    slug: 'cancellation-refund',
    title: 'Cancellation & Refund Policy',
    summary: 'Who pays when an order is cancelled or refunded.',
    body: `Cancelled by you before preparing: no payout, no penalty beyond the ranking impact.

Cancelled by you after accepting: no payout; repeated cases can pause your listing.

Cancelled by the customer before you accept: no impact.

Cancelled by the customer after you start preparing: you are paid for the order.

Missing or wrong items reported by the customer: the refund is taken from your payout when the complaint is upheld.

Returns (grocery): an approved return is refunded to the customer and taken from your next payout. Restocked items are added back to your inventory.`,
  },
  {
    slug: 'commission-policy',
    title: 'Commission Policy',
    summary: 'How commission and charges are calculated.',
    body: `Commission is a percentage of the item total of each delivered order, before taxes, packaging charges and delivery fees.

Discounts you fund (your own coupons, buy-one-get-one and free-gift offers) are taken from your earning, not from the commission base.

18% GST is charged on the commission. 1% TDS is deducted under section 194-O of the Income Tax Act and is shown in your monthly statement.

Your exact commission rate is shown in Commission & Payouts.`,
  },
];
