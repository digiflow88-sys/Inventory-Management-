import { format, subDays, subMonths } from 'date-fns';
import {
  BusinessSettings,
  Category,
  Customer,
  Expense,
  InventoryDatabase,
  Product,
  ProductUnit,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
  Sale,
  SaleItem,
  StockAdjustment,
  StockMovement,
  Supplier,
} from '../types/inventory';

function daysAgoISO(days: number): string {
  return format(subDays(new Date(), days), 'yyyy-MM-dd');
}

function daysAgoTimestamp(days: number, hourOffset = 10): string {
  const d = subDays(new Date(), days);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: 'Ceylon Trade & Distribution (Pvt) Ltd',
  businessAddress: 'No. 142, Galle Road, Colombo 03, Sri Lanka',
  phone: '+94 11 234 5678',
  email: 'accounts@ceylontrade-demo.lk',
  currency: 'LKR',
  taxEnabled: false,
  defaultTaxRate: 0,
  invoicePrefix: 'INV-',
  productCodePrefix: 'DF-',
  businessLogo: '',
  language: 'en',
  defaultMinStockLevel: 15,
};

export function createSeedDatabase(preserveLanguage?: 'en' | 'ta'): InventoryDatabase {
  const settings: BusinessSettings = {
    ...DEFAULT_SETTINGS,
    language: preserveLanguage || 'en',
  };

  const createdBase = daysAgoTimestamp(180, 9);

  const categories: Category[] = [
    {
      id: 'CAT-001',
      name: 'Grains, Rice & Pulses',
      tamilName: 'தானியங்கள் & பருப்பு வகைகள்',
      description: 'Sri Lankan rice varieties, lentils, chickpeas, and dry grains for retail and wholesale.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-002',
      name: 'Spices & Condiments',
      tamilName: 'மசாலா & சுவையூட்டிகள்',
      description: 'Ceylon cinnamon, Jaffna curry powders, black pepper, cardamom, and chili.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-003',
      name: 'Tea, Coffee & Beverages',
      tamilName: 'தேயிலை, காபி & பானங்கள்',
      description: 'Highland Ceylon black tea, green tea, roasted coffee, and malted beverages.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-004',
      name: 'Cooking Oils & Dairy',
      tamilName: 'சமையல் எண்ணெய் & பால் பொருட்கள்',
      description: 'Virgin coconut oil, vegetable oil, full-cream milk powder, and ghee.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-005',
      name: 'Household & Cleaning',
      tamilName: 'வீட்டு உபயோக & சுத்திகரிப்பு',
      description: 'Laundry detergents, dishwashing liquids, disinfectants, and paper products.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-006',
      name: 'Personal Care',
      tamilName: 'தனிநபர் பராமரிப்பு',
      description: 'Herbal soaps, toothpaste, coconut hair oils, and personal hygiene essentials.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-007',
      name: 'Snacks & Confectionery',
      tamilName: 'தின்பண்டங்கள் & இனிப்புகள்',
      description: 'Biscuits, savoury mixtures, kithul treacle, and packaged snacks.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'CAT-008',
      name: 'Stationery & Packaging',
      tamilName: 'எழுதுபொருள் & பொதியிடல்',
      description: 'Thermal receipt rolls, kraft paper bags, cartons, and retail office supplies.',
      status: 'Active',
      createdAt: createdBase,
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'SUP-001',
      name: 'Lankaputra Agro Mills (Pvt) Ltd',
      contactPerson: 'Nimal Wijeratne',
      phone: '+94 27 222 4110',
      email: 'sales@lankaputra-demo.lk',
      address: 'No. 45, Rice Mill Zone, Polonnaruwa',
      businessRegNo: 'PV-00214891',
      notes: 'Primary supplier for Samba, Nadu, and Kekulu rice bags.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-002',
      name: 'Ruhuna Spice Exporters Co-op',
      contactPerson: 'Kamal Jayasinghe',
      phone: '+94 41 223 7890',
      email: 'orders@ruhunaspice-demo.lk',
      address: 'No. 18, Tangalle Road, Matara',
      businessRegNo: 'PV-00194320',
      notes: 'Cinnamon quills, black pepper, and bulk whole spices.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-003',
      name: 'Kandy Highland Tea Estates',
      contactPerson: 'Ruwan Bandara',
      phone: '+94 81 220 5541',
      email: 'dispatch@highlandtea-demo.lk',
      address: 'No. 72, Peradeniya Road, Kandy',
      businessRegNo: 'PV-00308112',
      notes: 'Weekly deliveries of BOPF and Pekoe packeted teas.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-004',
      name: 'Kurunegala Coconut & Oil Mills',
      contactPerson: 'Samanthi Silva',
      phone: '+94 37 222 8812',
      email: 'trade@coconutmill-demo.lk',
      address: 'No. 110, Colombo Road, Kurunegala',
      businessRegNo: 'PV-00178452',
      notes: 'Virgin coconut oil and desiccated coconut products.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-005',
      name: 'Colombo Metro FMCG Distributors',
      contactPerson: 'Ashan Perera',
      phone: '+94 11 269 3310',
      email: 'b2b@metrofmcg-demo.lk',
      address: 'No. 280, Pettah Market Lane, Colombo 11',
      businessRegNo: 'PV-00441205',
      notes: 'Dairy powders, biscuits, and fast-moving consumer goods.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-006',
      name: 'Jaffna Northern Heritage Foods',
      contactPerson: 'Sivakumar Selvarajah',
      phone: '+94 21 222 6190',
      email: 'supply@northernfoods-demo.lk',
      address: 'No. 34, Hospital Street, Jaffna',
      businessRegNo: 'PV-00291045',
      notes: 'Jaffna roasted curry powder, palmyra jaggery, and gingelly oil.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-007',
      name: 'Kelani Hygiene & Chemical Works',
      contactPerson: 'Dilshan Fernando',
      phone: '+94 11 291 4400',
      email: 'accounts@kelanichem-demo.lk',
      address: 'Lot 14, Industrial Estate, Biyagama',
      businessRegNo: 'PV-00334918',
      notes: 'Detergents, floor cleaners, and dishwashing liquids.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-008',
      name: 'Serendib Herbal & Personal Care',
      contactPerson: 'Anushka Rodrigo',
      phone: '+94 11 285 7711',
      email: 'orders@serendibherbal-demo.lk',
      address: 'No. 55, High Level Road, Maharagama',
      businessRegNo: 'PV-00258109',
      notes: 'Ayurvedic soaps, herbal toothpaste, and coconut hair oil.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-009',
      name: 'Negombo Coastal Packaging Ltd',
      contactPerson: 'Roshan De Mel',
      phone: '+94 31 223 1900',
      email: 'sales@coastalpack-demo.lk',
      address: 'No. 91, Chilaw Road, Negombo',
      businessRegNo: 'PV-00412033',
      notes: 'Kraft bags, corrugated boxes, packing tape, and thermal rolls.',
      status: 'Active',
      createdAt: createdBase,
    },
    {
      id: 'SUP-010',
      name: 'Ratnapura Kithul & Sweet Co.',
      contactPerson: 'Chaminda Ekanayake',
      phone: '+94 45 222 9302',
      email: 'hello@kithulco-demo.lk',
      address: 'No. 22, Main Street, Ratnapura',
      businessRegNo: 'PV-00163490',
      notes: 'Pure kithul treacle and jaggery blocks.',
      status: 'Active',
      createdAt: createdBase,
    },
  ];

  const customers: Customer[] = [
    { id: 'CUS-001', name: 'Perera Supermart', phone: '+94 77 312 4501', email: 'purchasing@pererasuper-demo.lk', address: 'No. 14, Kandy Road, Kadawatha', customerType: 'Wholesale', notes: 'Weekly bulk rice and oil order.', createdAt: createdBase },
    { id: 'CUS-002', name: 'Nallur Family Stores', phone: '+94 77 458 9021', email: 'nallurstores@demo.lk', address: 'No. 88, Point Pedro Road, Jaffna', customerType: 'Wholesale', notes: 'Monthly spice and beverage stockist.', createdAt: createdBase },
    { id: 'CUS-003', name: 'Galle Fort Grocers', phone: '+94 71 224 7810', email: 'gallefortgrocers@demo.lk', address: 'No. 29, Lighthouse Street, Galle', customerType: 'Regular Customer', notes: 'Prefers morning delivery.', createdAt: createdBase },
    { id: 'CUS-004', name: 'Thilakawardhana Mini Mart', phone: '+94 76 890 1122', email: 'thilakamart@demo.lk', address: 'No. 102, Negombo Road, Wattala', customerType: 'Wholesale', notes: '14-day credit terms approved.', createdAt: createdBase },
    { id: 'CUS-005', name: 'Kandy Central Provision Store', phone: '+94 77 511 3344', email: 'kandycentral@demo.lk', address: 'No. 41, Colombo Street, Kandy', customerType: 'Wholesale', notes: 'High volume tea & biscuit buyer.', createdAt: createdBase },
    { id: 'CUS-006', name: 'Meenakshi Sundaram', phone: '+94 77 620 4418', email: 'meenakshi.s@demo.lk', address: 'No. 19, Wellawatte Station Rd, Colombo 06', customerType: 'Regular Customer', notes: 'Household monthly groceries.', createdAt: createdBase },
    { id: 'CUS-007', name: 'Kasun Rajapaksa', phone: '+94 71 445 9901', email: 'kasun.r@demo.lk', address: 'No. 73, Nawala Road, Nugegoda', customerType: 'Retail', notes: 'Cash buyer.', createdAt: createdBase },
    { id: 'CUS-008', name: 'Batticaloa Lagoon Traders', phone: '+94 77 732 1045', email: 'lagoontraders@demo.lk', address: 'No. 64, Trinco Road, Batticaloa', customerType: 'Wholesale', notes: 'Wholesale rice and dry goods.', createdAt: createdBase },
    { id: 'CUS-009', name: 'Lanka Spice Café & Bakery', phone: '+94 77 889 2300', email: 'kitchen@lankaspicecafe-demo.lk', address: 'No. 09, Park Street, Colombo 02', customerType: 'Regular Customer', notes: 'Purchases oils, tea, spices, and packaging.', createdAt: createdBase },
    { id: 'CUS-010', name: 'Dambulla Agro Mart', phone: '+94 71 609 3211', email: 'dambullaagro@demo.lk', address: 'No. 150, Anuradhapura Rd, Dambulla', customerType: 'Wholesale', notes: 'Bulk regional distributor.', createdAt: createdBase },
    { id: 'CUS-011', name: 'Farook Mohamed', phone: '+94 77 201 7788', email: 'farook.m@demo.lk', address: 'No. 33, Main Street, Dehiwala', customerType: 'Retail', notes: 'Retail customer.', createdAt: createdBase },
    { id: 'CUS-012', name: 'Ruhunu Catering Services', phone: '+94 71 399 6520', email: 'orders@ruhunucatering-demo.lk', address: 'No. 21, Hakmana Road, Matara', customerType: 'Regular Customer', notes: 'Event bulk orders.', createdAt: createdBase },
    { id: 'CUS-013', name: 'Vavuniya Town Super', phone: '+94 77 914 2876', email: 'vavuniyasuper@demo.lk', address: 'No. 112, Kandy Road, Vavuniya', customerType: 'Wholesale', notes: 'Bi-weekly dispatch.', createdAt: createdBase },
    { id: 'CUS-014', name: 'Shanika Jayawardena', phone: '+94 76 551 0042', email: 'shanika.j@demo.lk', address: 'No. 48, Havelock Road, Colombo 05', customerType: 'Retail', notes: 'Prefers bank transfer.', createdAt: createdBase },
    { id: 'CUS-015', name: 'Kurunegala Green Mart', phone: '+94 77 380 9944', email: 'greenmart.k@demo.lk', address: 'No. 77, Bauddhaloka Mawatha, Kurunegala', customerType: 'Wholesale', notes: 'Regular wholesale account.', createdAt: createdBase },
    { id: 'CUS-016', name: 'Pradeepan Nadarajah', phone: '+94 77 119 4820', email: 'pradeepan.n@demo.lk', address: 'No. 12, Bambalapitiya Drive, Colombo 04', customerType: 'Regular Customer', notes: 'Monthly household supply.', createdAt: createdBase },
    { id: 'CUS-017', name: 'Negombo Seaside Hotel Supply', phone: '+94 77 645 3399', email: 'stores@seasidehotel-demo.lk', address: 'No. 201, Lewis Place, Negombo', customerType: 'Wholesale', notes: 'Hospitality cleaning & pantry stock.', createdAt: createdBase },
    { id: 'CUS-018', name: 'Malini Senanayake', phone: '+94 71 772 1904', email: 'malini.s@demo.lk', address: 'No. 05, Temple Road, Maharagama', customerType: 'Retail', notes: 'Walk-in regular.', createdAt: createdBase },
    { id: 'CUS-019', name: 'Ratnapura Gem City Stores', phone: '+94 77 503 8810', email: 'gemcitystores@demo.lk', address: 'No. 95, Colombo Road, Ratnapura', customerType: 'Wholesale', notes: 'General retail partner.', createdAt: createdBase },
    { id: 'CUS-020', name: 'Trinco Harbour Mart', phone: '+94 76 412 5567', email: 'trincomart@demo.lk', address: 'No. 38, Dockyard Road, Trincomalee', customerType: 'Regular Customer', notes: 'Beverages and snacks.', createdAt: createdBase },
  ];

  // 50 realistic products across 8 categories (with mixed stock statuses: ~41 In Stock, ~6 Low Stock, ~3 Out of Stock)
  type RawProduct = [
    string, // sku
    string, // name
    string, // tamilName
    string, // categoryId
    string, // brand
    ProductUnit, // unit
    number, // purchasePrice
    number, // sellingPrice
    number, // currentStock
    number, // minStockLevel
    number, // maxStockLevel
    string, // supplierId
    string // description
  ];

  const rawProducts: RawProduct[] = [
    ['DF-0001', 'White Samba Rice 5kg', 'வெள்ளை சம்பா அரிசி 5kg', 'CAT-001', 'Lankaputra', 'Packet', 1120, 1290, 84, 20, 200, 'SUP-001', 'Polished Sri Lankan white samba rice 5kg retail pack.'],
    ['DF-0002', 'Red Kekulu Rice 5kg', 'சிவப்பு ககுலு அரிசி 5kg', 'CAT-001', 'Lankaputra', 'Packet', 980, 1150, 92, 20, 200, 'SUP-001', 'Unpolished nutritious red kekulu rice 5kg pack.'],
    ['DF-0003', 'Keeri Samba Rice 5kg', 'கீரி சம்பா அரிசி 5kg', 'CAT-001', 'Lankaputra', 'Packet', 1350, 1550, 12, 18, 150, 'SUP-001', 'Aromatic short-grain keeri samba rice 5kg bag.'], // Low stock
    ['DF-0004', 'Red Split Lentils (Dhal) 1kg', 'மைசூர் பருப்பு 1kg', 'CAT-001', 'Ceylon Harvest', 'Packet', 330, 395, 110, 25, 250, 'SUP-005', 'Cleaned Australian red split lentils 1kg pouch.'],
    ['DF-0005', 'Green Gram (Mung) 1kg', 'பாசிப்பயறு 1kg', 'CAT-001', 'Ceylon Harvest', 'Packet', 680, 790, 45, 15, 120, 'SUP-001', 'Whole green gram beans 1kg packet.'],
    ['DF-0006', 'White Chickpeas (Kadala) 1kg', 'வெள்ளை கொண்டைக்கடலை 1kg', 'CAT-001', 'Ceylon Harvest', 'Packet', 540, 640, 0, 15, 100, 'SUP-005', 'Large white chickpeas 1kg pack.'], // Out of stock
    ['DF-0007', 'Kurakkan (Finger Millet) Flour 400g', 'குரக்கன் மாவு 400g', 'CAT-001', 'Lankaputra', 'Packet', 260, 320, 38, 12, 100, 'SUP-001', 'Stone-milled Sri Lankan finger millet flour.'],

    ['DF-0008', 'Ceylon Alba Cinnamon Quills 100g', 'இலங்கை இலவங்கப்பட்டை 100g', 'CAT-002', 'Ruhuna Gold', 'Packet', 490, 620, 64, 15, 150, 'SUP-002', 'Export-grade Alba Ceylon cinnamon quills.'],
    ['DF-0009', 'Jaffna Roasted Curry Powder 250g', 'யாழ்ப்பாண கறித்தூள் 250g', 'CAT-002', 'Northern Heritage', 'Packet', 380, 470, 52, 15, 120, 'SUP-006', 'Traditional spicy Jaffna dark roasted curry blend.'],
    ['DF-0010', 'Ceylon Black Peppercorns 200g', 'கருமிளகு 200g', 'CAT-002', 'Ruhuna Gold', 'Packet', 520, 650, 9, 15, 100, 'SUP-002', 'Sun-dried Matara whole black peppercorns.'], // Low stock
    ['DF-0011', 'Chilli Powder Extra Hot 250g', 'மிளகாய் தூள் 250g', 'CAT-002', 'Ruhuna Gold', 'Packet', 340, 420, 75, 20, 180, 'SUP-002', 'Pure ground red chilli powder 250g.'],
    ['DF-0012', 'Turmeric Powder 100g', 'மஞ்சள் தூள் 100g', 'CAT-002', 'Northern Heritage', 'Packet', 195, 250, 88, 20, 150, 'SUP-006', 'Pure aromatic ground turmeric 100g pouch.'],
    ['DF-0013', 'Green Cardamom Pods 50g', 'ஏலக்காய் 50g', 'CAT-002', 'Ruhuna Gold', 'Packet', 460, 580, 29, 10, 80, 'SUP-002', 'Hand-picked whole green cardamom pods.'],
    ['DF-0014', 'Goraka (Garcinia) Dried 200g', 'கொரக்கா 200g', 'CAT-002', 'Ruhuna Gold', 'Packet', 280, 350, 41, 10, 90, 'SUP-002', 'Smoked dried goraka segments for curries.'],

    ['DF-0015', 'Nuwara Eliya Pekoe Tea 400g', 'நுவரெலியா தேயிலை 400g', 'CAT-003', 'Highland Leaf', 'Box', 760, 940, 58, 15, 140, 'SUP-003', 'Single-origin Nuwara Eliya Pekoe loose leaf tea.'],
    ['DF-0016', 'Kandy BOPF Black Tea 500g', 'கண்டி கருப்பு தேயிலை 500g', 'CAT-003', 'Highland Leaf', 'Packet', 690, 850, 74, 20, 160, 'SUP-003', 'Strong rich Kandy BOPF tea ideal for milk tea.'],
    ['DF-0017', 'Ceylon Green Tea Bags (50s)', 'இலங்கை பசுமை தேயிலை பைகள்', 'CAT-003', 'Highland Leaf', 'Box', 540, 690, 11, 15, 100, 'SUP-003', 'Individually wrapped pure Ceylon green tea bags.'], // Low stock
    ['DF-0018', 'Roasted Ceylon Coffee 200g', 'வறுத்த காபி தூள் 200g', 'CAT-003', 'Highland Leaf', 'Packet', 590, 740, 33, 12, 80, 'SUP-003', 'Medium roast Sri Lankan Arabica-Robusta blend.'],
    ['DF-0019', 'Ginger Tea Instant Sachets (20s)', 'இஞ்சி தேயிலை பாக்கெட் (20)', 'CAT-003', 'Highland Leaf', 'Box', 430, 540, 47, 15, 120, 'SUP-003', 'Warming spicy ginger black tea sachets.'],
    ['DF-0020', 'Malt Chocolate Drink 400g', 'மால்ட் சாக்லேட் பானம் 400g', 'CAT-003', 'Metro Choice', 'Packet', 780, 920, 0, 12, 100, 'SUP-005', 'Fortified chocolate malt beverage refill pack.'], // Out of stock

    ['DF-0021', 'Virgin Coconut Oil 750ml', 'சுத்தமான தேங்காய் எண்ணெய் 750ml', 'CAT-004', 'Kurunegala Pure', 'Bottle', 890, 1080, 62, 15, 150, 'SUP-004', 'Cold-pressed white virgin coconut oil in glass bottle.'],
    ['DF-0022', 'Cooking Vegetable Oil 1 Litre', 'சமையல் தாவர எண்ணெய் 1L', 'CAT-004', 'Metro Choice', 'Bottle', 720, 860, 79, 20, 180, 'SUP-005', 'Refined multi-purpose vegetable cooking oil.'],
    ['DF-0023', 'Full Cream Milk Powder 400g', 'முழு கிரீம் பால் மாவு 400g', 'CAT-004', 'Metro Choice', 'Packet', 940, 1090, 95, 25, 220, 'SUP-005', 'Instant full cream milk powder 400g foil pack.'],
    ['DF-0024', 'Jaffna Pure Gingelly Oil 375ml', 'யாழ்ப்பாண நல்லெண்ணெய் 375ml', 'CAT-004', 'Northern Heritage', 'Bottle', 820, 990, 27, 10, 80, 'SUP-006', 'Traditional cold-pressed sesame oil.'],
    ['DF-0025', 'Coconut Cream Pack 200ml', 'தேங்காய்ப்பால் க்ரீம் 200ml', 'CAT-004', 'Kurunegala Pure', 'Packet', 175, 225, 120, 30, 300, 'SUP-004', 'UHT thick coconut milk cream tetra pack.'],
    ['DF-0026', 'Pure Cow Ghee 250g', 'சுத்தமான பசு நெய் 250g', 'CAT-004', 'Metro Choice', 'Bottle', 960, 1180, 8, 12, 60, 'SUP-005', 'Clarified butter ghee in glass jar.'], // Low stock

    ['DF-0027', 'Laundry Detergent Powder 1kg', 'சலவை சவர்க்கார தூள் 1kg', 'CAT-005', 'Kelani Clean', 'Packet', 420, 520, 68, 20, 150, 'SUP-007', 'High-foam lemon fresh washing powder.'],
    ['DF-0028', 'Lime Dishwashing Liquid 500ml', 'பாத்திரம் கழுவும் திரவம் 500ml', 'CAT-005', 'Kelani Clean', 'Bottle', 290, 370, 85, 20, 160, 'SUP-007', 'Concentrated lime grease-cutter dish liquid.'],
    ['DF-0029', 'Pine Floor Disinfectant 1L', 'தரை கிருமிநாசினி 1L', 'CAT-005', 'Kelani Clean', 'Bottle', 380, 480, 44, 15, 120, 'SUP-007', 'Antibacterial pine-scented floor cleaner.'],
    ['DF-0030', 'Toilet Bowl Cleaner 500ml', 'கழிப்பறை சுத்திகரிப்பான் 500ml', 'CAT-005', 'Kelani Clean', 'Bottle', 310, 395, 39, 15, 100, 'SUP-007', 'Thick gel scale and stain remover.'],
    ['DF-0031', 'Kitchen Paper Towel (2 Rolls)', 'சமையலறை காகித சுருள் (2)', 'CAT-005', 'Coastal Pack', 'Packet', 350, 440, 51, 15, 120, 'SUP-009', '2-ply absorbent kitchen paper towel twin pack.'],
    ['DF-0032', 'Heavy Duty Scouring Pads (Dozen)', 'பாத்திரம் தேய்க்கும் நார் (12)', 'CAT-005', 'Kelani Clean', 'Dozen', 480, 600, 19, 10, 70, 'SUP-007', 'Bulk dozen pack of green nylon scrubbers.'],

    ['DF-0033', 'Sandalwood Herbal Bath Soap 100g', 'சந்தன மூலிகை சோப்பு 100g', 'CAT-006', 'Serendib Herbal', 'Piece', 115, 150, 145, 30, 300, 'SUP-008', 'Ayurvedic sandalwood and turmeric bath soap.'],
    ['DF-0034', 'Herbal Clove Toothpaste 120g', 'கிராம்பு மூலிகை பற்பசை 120g', 'CAT-006', 'Serendib Herbal', 'Piece', 210, 270, 96, 25, 200, 'SUP-008', 'Fluoride-free clove and neem herbal toothpaste.'],
    ['DF-0035', 'King Coconut Hair Oil 200ml', 'தெம்பிலி முடி எண்ணெய் 200ml', 'CAT-006', 'Serendib Herbal', 'Bottle', 420, 530, 37, 12, 100, 'SUP-008', 'Nourishing king coconut & gotukola hair oil.'],
    ['DF-0036', 'Aloe Vera Hand Wash 250ml', 'கற்றாழை கை கழுவும் திரவம்', 'CAT-006', 'Serendib Herbal', 'Bottle', 295, 375, 10, 15, 100, 'SUP-008', 'Moisturizing aloe vera pump hand wash.'], // Low stock
    ['DF-0037', 'Neem & Kohomba Antiseptic Soap', 'வேம்பு கிருமிநாசினி சோப்பு', 'CAT-006', 'Serendib Herbal', 'Piece', 120, 155, 112, 25, 250, 'SUP-008', 'Traditional neem leaf skin care bar soap.'],
    ['DF-0038', 'Cotton Buds Pack (200 Sticks)', 'பஞ்சு குச்சிகள் (200)', 'CAT-006', 'Serendib Herbal', 'Box', 140, 185, 0, 15, 100, 'SUP-008', 'Hygienic double-tipped cotton swabs box.'], // Out of stock

    ['DF-0039', 'Cream Cracker Biscuits 500g', 'கிரீம் கிராக்கர் பிஸ்கட் 500g', 'CAT-007', 'Metro Choice', 'Packet', 390, 470, 88, 25, 200, 'SUP-005', 'Crispy lightly salted cream cracker family pack.'],
    ['DF-0040', 'Marie Biscuits Family Pack 350g', 'மாரி பிஸ்கட் 350g', 'CAT-007', 'Metro Choice', 'Packet', 260, 325, 105, 25, 220, 'SUP-005', 'Classic tea-time Marie biscuits.'],
    ['DF-0041', 'Pure Kithul Treacle 350ml', 'சுத்தமான கித்துள் பாகு 350ml', 'CAT-007', 'Ratnapura Sweet', 'Bottle', 780, 960, 31, 10, 80, 'SUP-010', 'Unadulterated artisanal Ratnapura kithul treacle.'],
    ['DF-0042', 'Kithul Jaggery Block 500g', 'கித்துள் கருப்பட்டி 500g', 'CAT-007', 'Ratnapura Sweet', 'Packet', 580, 720, 26, 10, 80, 'SUP-010', 'Traditional wrapped kithul palm jaggery.'],
    ['DF-0043', 'Palmyra Jaggery Pack 400g', 'பனை வெல்லம் 400g', 'CAT-007', 'Northern Heritage', 'Packet', 490, 610, 22, 10, 75, 'SUP-006', 'Natural Jaffna palmyra jaggery cubes.'],
    ['DF-0044', 'Spicy Cashew & Cassava Mix 150g', 'கார முந்திரி மிக்சர் 150g', 'CAT-007', 'Metro Choice', 'Packet', 310, 395, 43, 15, 120, 'SUP-005', 'Crunchy Sri Lankan savoury snack mix.'],

    ['DF-0045', 'Thermal POS Receipt Rolls (10pk)', 'POS பில் காகித சுருள் (10)', 'CAT-008', 'Coastal Pack', 'Box', 1150, 1450, 28, 10, 80, 'SUP-009', '80mm x 80mm thermal POS printer paper rolls.'],
    ['DF-0046', 'Kraft Brown Paper Bags (100s)', 'கிராஃப்ட் காகித பைகள் (100)', 'CAT-008', 'Coastal Pack', 'Packet', 890, 1120, 42, 15, 100, 'SUP-009', 'Medium gusseted eco-friendly kraft grocery bags.'],
    ['DF-0047', 'Corrugated Shipping Cartons (L)', 'அட்டைப் பெட்டிகள் (பெரியது)', 'CAT-008', 'Coastal Pack', 'Piece', 165, 220, 130, 30, 300, 'SUP-009', 'Heavy-duty double-wall corrugated cartons.'],
    ['DF-0048', 'Clear Packing Tape 48mm (6 Rolls)', 'பேக்கிங் டேப் 48mm (6)', 'CAT-008', 'Coastal Pack', 'Box', 780, 960, 11, 15, 90, 'SUP-009', 'Acrylic adhesive clear carton sealing tape.'], // Low stock
    ['DF-0049', 'Nylon Twine String Roll 50m', 'நைலான் கயிறு சுருள் 50m', 'CAT-008', 'Coastal Pack', 'Meter', 180, 240, 60, 15, 150, 'SUP-009', 'Strong multipurpose packaging twine per 50m roll.'],
    ['DF-0050', 'A4 Printing Paper Ream (500s)', 'A4 காகித கட்டு (500)', 'CAT-008', 'Coastal Pack', 'Other', 1850, 2250, 24, 10, 60, 'SUP-009', '80gsm bright white A4 office ream.'],
  ];

  const products: Product[] = rawProducts.map((row, idx) => ({
    id: `PRD-${String(idx + 1).padStart(4, '0')}`,
    sku: row[0],
    barcode: `890410${String(1001 + idx)}`,
    name: row[1],
    tamilName: row[2],
    categoryId: row[3],
    brand: row[4],
    unit: row[5],
    purchasePrice: row[6],
    sellingPrice: row[7],
    currentStock: row[8],
    minStockLevel: row[9],
    maxStockLevel: row[10],
    supplierId: row[11],
    description: row[12],
    imageUrl: '',
    status: 'Active',
    createdAt: createdBase,
    updatedAt: daysAgoTimestamp(Math.max(1, 30 - (idx % 25)), 11),
  }));

  const prodMap = new Map(products.map((p) => [p.id, p]));
  const supMap = new Map(suppliers.map((s) => [s.id, s]));
  const cusMap = new Map(customers.map((c) => [c.id, c]));

  const movements: StockMovement[] = [];

  // 20 Purchase Records across last 150 days
  const purchasePlans: Array<{
    daysAgo: number;
    supplierId: string;
    status: PurchaseStatus;
    method: Purchase['paymentMethod'];
    discount: number;
    items: Array<[string, number]>;
    notes?: string;
  }> = [
    { daysAgo: 145, supplierId: 'SUP-001', status: 'Paid', method: 'Bank Transfer', discount: 1500, items: [['PRD-0001', 40], ['PRD-0002', 45]] },
    { daysAgo: 132, supplierId: 'SUP-002', status: 'Paid', method: 'Bank Transfer', discount: 500, items: [['PRD-0008', 30], ['PRD-0011', 40]] },
    { daysAgo: 118, supplierId: 'SUP-003', status: 'Paid', method: 'Cheque', discount: 1000, items: [['PRD-0015', 30], ['PRD-0016', 35]] },
    { daysAgo: 105, supplierId: 'SUP-004', status: 'Paid', method: 'Bank Transfer', discount: 0, items: [['PRD-0021', 35], ['PRD-0025', 60]] },
    { daysAgo: 92, supplierId: 'SUP-005', status: 'Paid', method: 'Bank Transfer', discount: 2000, items: [['PRD-0022', 40], ['PRD-0023', 50], ['PRD-0039', 45]] },
    { daysAgo: 80, supplierId: 'SUP-006', status: 'Paid', method: 'Cash', discount: 500, items: [['PRD-0009', 30], ['PRD-0012', 40], ['PRD-0024', 20]] },
    { daysAgo: 70, supplierId: 'SUP-007', status: 'Paid', method: 'Bank Transfer', discount: 800, items: [['PRD-0027', 40], ['PRD-0028', 45], ['PRD-0029', 25]] },
    { daysAgo: 61, supplierId: 'SUP-008', status: 'Paid', method: 'Cheque', discount: 500, items: [['PRD-0033', 60], ['PRD-0034', 50], ['PRD-0035', 25]] },
    { daysAgo: 52, supplierId: 'SUP-009', status: 'Paid', method: 'Bank Transfer', discount: 0, items: [['PRD-0045', 20], ['PRD-0046', 25], ['PRD-0047', 60]] },
    { daysAgo: 44, supplierId: 'SUP-010', status: 'Paid', method: 'Cash', discount: 400, items: [['PRD-0041', 20], ['PRD-0042', 20]] },
    { daysAgo: 36, supplierId: 'SUP-001', status: 'Paid', method: 'Bank Transfer', discount: 1200, items: [['PRD-0001', 35], ['PRD-0005', 25], ['PRD-0007', 25]] },
    { daysAgo: 28, supplierId: 'SUP-005', status: 'Partially Paid', method: 'Bank Transfer', discount: 1000, items: [['PRD-0004', 60], ['PRD-0023', 40], ['PRD-0040', 50]] },
    { daysAgo: 22, supplierId: 'SUP-003', status: 'Paid', method: 'Bank Transfer', discount: 600, items: [['PRD-0016', 30], ['PRD-0018', 20], ['PRD-0019', 25]] },
    { daysAgo: 16, supplierId: 'SUP-007', status: 'Received', method: 'Credit', discount: 0, items: [['PRD-0028', 30], ['PRD-0030', 25], ['PRD-0032', 15]] },
    { daysAgo: 12, supplierId: 'SUP-002', status: 'Received', method: 'Credit', discount: 500, items: [['PRD-0008', 25], ['PRD-0013', 20], ['PRD-0014', 25]] },
    { daysAgo: 8, supplierId: 'SUP-004', status: 'Partially Paid', method: 'Bank Transfer', discount: 0, items: [['PRD-0021', 25], ['PRD-0025', 50]] },
    { daysAgo: 5, supplierId: 'SUP-008', status: 'Received', method: 'Cash', discount: 300, items: [['PRD-0033', 50], ['PRD-0037', 60]] },
    { daysAgo: 3, supplierId: 'SUP-005', status: 'Cancelled', method: 'Bank Transfer', discount: 0, items: [['PRD-0006', 25], ['PRD-0020', 20]], notes: 'Supplier out of stock; cancelled order.' },
    { daysAgo: 2, supplierId: 'SUP-009', status: 'Draft', method: 'Credit', discount: 0, items: [['PRD-0048', 30], ['PRD-0050', 20]], notes: 'Pending delivery confirmation from Negombo.' },
    { daysAgo: 1, supplierId: 'SUP-001', status: 'Received', method: 'Bank Transfer', discount: 1000, items: [['PRD-0001', 30], ['PRD-0002', 35]] },
  ];

  const purchases: Purchase[] = purchasePlans.map((plan, idx) => {
    const purId = `PUR-${String(1001 + idx)}`;
    const supplier = supMap.get(plan.supplierId)!;
    const items: PurchaseItem[] = plan.items.map(([pid, qty]) => {
      const p = prodMap.get(pid)!;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: qty,
        purchasePrice: p.purchasePrice,
        discount: 0,
        lineTotal: qty * p.purchasePrice,
      };
    });
    const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const totalAmount = Math.max(0, subtotal - plan.discount);
    const amountPaid =
      plan.status === 'Paid'
        ? totalAmount
        : plan.status === 'Partially Paid'
          ? Math.round(totalAmount * 0.5)
          : 0;
    const stockApplied = plan.status === 'Received' || plan.status === 'Partially Paid' || plan.status === 'Paid';
    const appliedQuantities: Record<string, number> = {};
    if (stockApplied) {
      items.forEach((it) => {
        appliedQuantities[it.productId] = (appliedQuantities[it.productId] || 0) + it.quantity;
        movements.push({
          id: `MOV-P-${idx}-${it.productId}`,
          date: daysAgoTimestamp(plan.daysAgo, 10),
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          movementType: 'Purchase Receipt',
          referenceId: purId,
          referenceLabel: `PINV-${2400 + idx}`,
          quantityChange: it.quantity,
          previousStock: Math.max(0, (prodMap.get(it.productId)?.currentStock || 0) - it.quantity),
          newStock: prodMap.get(it.productId)?.currentStock || it.quantity,
          unitCost: it.purchasePrice,
          notes: `Purchase from ${supplier.name}`,
        });
      });
    }

    return {
      id: purId,
      purchaseDate: daysAgoISO(plan.daysAgo),
      supplierId: supplier.id,
      supplierName: supplier.name,
      invoiceNumber: `PINV-${2400 + idx}`,
      items,
      subtotal,
      discount: plan.discount,
      tax: 0,
      totalAmount,
      amountPaid,
      status: plan.status,
      paymentMethod: plan.method,
      notes: plan.notes || 'Standard wholesale replenishment.',
      stockApplied,
      appliedQuantities,
      createdAt: daysAgoTimestamp(plan.daysAgo, 9),
      updatedAt: daysAgoTimestamp(plan.daysAgo, 10),
    };
  });

  // 30 Sales Records across last 150 days + current month + today
  const salePlans: Array<{
    daysAgo: number;
    customerId: string | null;
    paymentType: 'Paid' | 'Partial' | 'Unpaid' | 'Draft';
    method: Sale['paymentMethod'];
    discount: number;
    items: Array<[string, number]>;
  }> = [
    { daysAgo: 140, customerId: 'CUS-001', paymentType: 'Paid', method: 'Bank Transfer', discount: 1000, items: [['PRD-0001', 18], ['PRD-0004', 25]] },
    { daysAgo: 130, customerId: 'CUS-002', paymentType: 'Paid', method: 'Cash', discount: 500, items: [['PRD-0009', 15], ['PRD-0015', 10]] },
    { daysAgo: 120, customerId: 'CUS-004', paymentType: 'Paid', method: 'Bank Transfer', discount: 800, items: [['PRD-0022', 20], ['PRD-0023', 18]] },
    { daysAgo: 112, customerId: 'CUS-005', paymentType: 'Paid', method: 'Cheque', discount: 600, items: [['PRD-0016', 16], ['PRD-0039', 22]] },
    { daysAgo: 102, customerId: 'CUS-008', paymentType: 'Paid', method: 'Bank Transfer', discount: 1200, items: [['PRD-0002', 20], ['PRD-0011', 20]] },
    { daysAgo: 95, customerId: 'CUS-003', paymentType: 'Paid', method: 'Card', discount: 0, items: [['PRD-0008', 10], ['PRD-0021', 8]] },
    { daysAgo: 88, customerId: 'CUS-010', paymentType: 'Paid', method: 'Bank Transfer', discount: 1500, items: [['PRD-0001', 22], ['PRD-0027', 18], ['PRD-0033', 30]] },
    { daysAgo: 79, customerId: 'CUS-009', paymentType: 'Paid', method: 'Bank Transfer', discount: 400, items: [['PRD-0018', 10], ['PRD-0022', 12], ['PRD-0046', 10]] },
    { daysAgo: 72, customerId: 'CUS-013', paymentType: 'Paid', method: 'Bank Transfer', discount: 1000, items: [['PRD-0004', 30], ['PRD-0023', 25]] },
    { daysAgo: 64, customerId: 'CUS-015', paymentType: 'Paid', method: 'Cheque', discount: 800, items: [['PRD-0028', 22], ['PRD-0029', 15], ['PRD-0034', 25]] },
    { daysAgo: 58, customerId: 'CUS-017', paymentType: 'Paid', method: 'Bank Transfer', discount: 900, items: [['PRD-0029', 18], ['PRD-0031', 16], ['PRD-0045', 8]] },
    { daysAgo: 51, customerId: 'CUS-001', paymentType: 'Paid', method: 'Bank Transfer', discount: 1100, items: [['PRD-0002', 24], ['PRD-0021', 12], ['PRD-0040', 25]] },
    { daysAgo: 46, customerId: 'CUS-006', paymentType: 'Paid', method: 'Cash', discount: 0, items: [['PRD-0001', 2], ['PRD-0015', 2], ['PRD-0033', 6]] },
    { daysAgo: 40, customerId: 'CUS-019', paymentType: 'Paid', method: 'Bank Transfer', discount: 700, items: [['PRD-0041', 10], ['PRD-0042', 10], ['PRD-0012', 20]] },
    { daysAgo: 35, customerId: 'CUS-002', paymentType: 'Paid', method: 'Bank Transfer', discount: 500, items: [['PRD-0009', 14], ['PRD-0024', 10], ['PRD-0043', 12]] },
    { daysAgo: 31, customerId: 'CUS-004', paymentType: 'Paid', method: 'Bank Transfer', discount: 900, items: [['PRD-0001', 16], ['PRD-0023', 20], ['PRD-0039', 20]] },
    { daysAgo: 26, customerId: 'CUS-012', paymentType: 'Paid', method: 'Cash', discount: 600, items: [['PRD-0002', 15], ['PRD-0011', 15], ['PRD-0025', 30]] },
    { daysAgo: 21, customerId: 'CUS-005', paymentType: 'Paid', method: 'Cheque', discount: 1000, items: [['PRD-0015', 14], ['PRD-0016', 18], ['PRD-0040', 24]] },
    { daysAgo: 18, customerId: 'CUS-010', paymentType: 'Partial', method: 'Bank Transfer', discount: 1000, items: [['PRD-0001', 20], ['PRD-0005', 15], ['PRD-0022', 18]] },
    { daysAgo: 14, customerId: 'CUS-013', paymentType: 'Paid', method: 'Bank Transfer', discount: 500, items: [['PRD-0027', 20], ['PRD-0033', 30], ['PRD-0037', 25]] },
    { daysAgo: 11, customerId: 'CUS-008', paymentType: 'Partial', method: 'Bank Transfer', discount: 800, items: [['PRD-0004', 25], ['PRD-0016', 15], ['PRD-0025', 40]] },
    { daysAgo: 8, customerId: 'CUS-017', paymentType: 'Unpaid', method: 'Credit', discount: 500, items: [['PRD-0028', 20], ['PRD-0030', 14], ['PRD-0047', 30]] },
    { daysAgo: 6, customerId: 'CUS-015', paymentType: 'Paid', method: 'Bank Transfer', discount: 700, items: [['PRD-0021', 15], ['PRD-0023', 18], ['PRD-0034', 20]] },
    { daysAgo: 4, customerId: 'CUS-003', paymentType: 'Paid', method: 'Card', discount: 0, items: [['PRD-0008', 12], ['PRD-0019', 10], ['PRD-0041', 6]] },
    { daysAgo: 3, customerId: null, paymentType: 'Paid', method: 'Cash', discount: 0, items: [['PRD-0001', 2], ['PRD-0015', 1], ['PRD-0039', 3]] },
    { daysAgo: 2, customerId: 'CUS-009', paymentType: 'Unpaid', method: 'Credit', discount: 300, items: [['PRD-0018', 8], ['PRD-0045', 6], ['PRD-0046', 12]] },
    { daysAgo: 1, customerId: 'CUS-020', paymentType: 'Paid', method: 'Bank Transfer', discount: 400, items: [['PRD-0016', 12], ['PRD-0040', 20], ['PRD-0044', 15]] },
    { daysAgo: 0, customerId: 'CUS-001', paymentType: 'Paid', method: 'Bank Transfer', discount: 600, items: [['PRD-0001', 12], ['PRD-0022', 14], ['PRD-0023', 15]] },
    { daysAgo: 0, customerId: null, paymentType: 'Paid', method: 'Cash', discount: 0, items: [['PRD-0002', 3], ['PRD-0011', 4], ['PRD-0033', 6]] },
    { daysAgo: 0, customerId: 'CUS-004', paymentType: 'Draft', method: 'Credit', discount: 0, items: [['PRD-0027', 12], ['PRD-0028', 12]] },
  ];

  const sales: Sale[] = salePlans.map((plan, idx) => {
    const salId = `SAL-${String(1001 + idx)}`;
    const invNum = `${settings.invoicePrefix}${String(2026001 + idx)}`;
    const customer = plan.customerId ? cusMap.get(plan.customerId) : undefined;
    const items: SaleItem[] = plan.items.map(([pid, qty]) => {
      const p = prodMap.get(pid)!;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: qty,
        unitPrice: p.sellingPrice,
        costPrice: p.purchasePrice,
        discount: 0,
        lineTotal: qty * p.sellingPrice,
      };
    });
    const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const totalAmount = Math.max(0, subtotal - plan.discount);
    const isDraft = plan.paymentType === 'Draft';
    const amountPaid =
      plan.paymentType === 'Paid'
        ? totalAmount
        : plan.paymentType === 'Partial'
          ? Math.round(totalAmount * 0.55)
          : 0;
    const balance = Math.max(0, totalAmount - amountPaid);
    const paymentStatus =
      amountPaid <= 0 ? 'Unpaid' : amountPaid >= totalAmount ? 'Paid' : 'Partially Paid';
    const workflowStatus = isDraft ? 'Draft' : 'Finalized';
    const stockDeducted = !isDraft;
    const deductedQuantities: Record<string, number> = {};

    if (stockDeducted) {
      items.forEach((it) => {
        deductedQuantities[it.productId] = (deductedQuantities[it.productId] || 0) + it.quantity;
        movements.push({
          id: `MOV-S-${idx}-${it.productId}`,
          date: daysAgoTimestamp(plan.daysAgo, 14),
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          movementType: 'Sale Issue',
          referenceId: salId,
          referenceLabel: invNum,
          quantityChange: -it.quantity,
          previousStock: (prodMap.get(it.productId)?.currentStock || 0) + it.quantity,
          newStock: prodMap.get(it.productId)?.currentStock || 0,
          unitCost: it.costPrice,
          notes: `Sale to ${customer ? customer.name : 'Walk-in Customer'}`,
        });
      });
    }

    return {
      id: salId,
      invoiceNumber: invNum,
      salesDate: daysAgoISO(plan.daysAgo),
      customerId: customer ? customer.id : null,
      customerName: customer ? customer.name : 'Walk-in Customer',
      isWalkIn: !customer,
      items,
      subtotal,
      discount: plan.discount,
      tax: 0,
      totalAmount,
      amountPaid,
      balance,
      paymentMethod: plan.method,
      paymentStatus,
      workflowStatus,
      notes: isDraft ? 'Awaiting customer confirmation before dispatch.' : 'Thank you for your business.',
      stockDeducted,
      deductedQuantities,
      createdAt: daysAgoTimestamp(plan.daysAgo, 14),
      updatedAt: daysAgoTimestamp(plan.daysAgo, 14),
    };
  });

  const adjustments: StockAdjustment[] = [
    {
      id: 'ADJ-1001',
      date: daysAgoISO(90),
      productId: 'PRD-0001',
      productName: prodMap.get('PRD-0001')!.name,
      sku: 'DF-0001',
      previousQuantity: 79,
      adjustmentType: 'Opening Stock',
      adjustmentQuantity: 5,
      signedDelta: 5,
      newQuantity: 84,
      reason: 'Warehouse physical count reconciliation',
      notes: 'Verified Bay A pallet count.',
      createdAt: daysAgoTimestamp(90, 8),
    },
    {
      id: 'ADJ-1002',
      date: daysAgoISO(32),
      productId: 'PRD-0021',
      productName: prodMap.get('PRD-0021')!.name,
      sku: 'DF-0021',
      previousQuantity: 64,
      adjustmentType: 'Damaged Goods',
      adjustmentQuantity: 2,
      signedDelta: -2,
      newQuantity: 62,
      reason: 'Two glass bottles cracked during transit unloading',
      notes: 'Claim logged with carrier.',
      createdAt: daysAgoTimestamp(32, 16),
    },
    {
      id: 'ADJ-1003',
      date: daysAgoISO(19),
      productId: 'PRD-0026',
      productName: prodMap.get('PRD-0026')!.name,
      sku: 'DF-0026',
      previousQuantity: 11,
      adjustmentType: 'Expired Goods',
      adjustmentQuantity: 3,
      signedDelta: -3,
      newQuantity: 8,
      reason: 'Batch past best-before date removed from shelf',
      notes: 'Marked for disposal; reorder scheduled.',
      createdAt: daysAgoTimestamp(19, 11),
    },
    {
      id: 'ADJ-1004',
      date: daysAgoISO(7),
      productId: 'PRD-0010',
      productName: prodMap.get('PRD-0010')!.name,
      sku: 'DF-0010',
      previousQuantity: 11,
      adjustmentType: 'Stock Decrease',
      adjustmentQuantity: 2,
      signedDelta: -2,
      newQuantity: 9,
      reason: 'Sample packs provided to wholesale buyers',
      notes: 'Approved by store supervisor.',
      createdAt: daysAgoTimestamp(7, 15),
    },
    {
      id: 'ADJ-1005',
      date: daysAgoISO(3),
      productId: 'PRD-0033',
      productName: prodMap.get('PRD-0033')!.name,
      sku: 'DF-0033',
      previousQuantity: 141,
      adjustmentType: 'Correction',
      adjustmentQuantity: 4,
      signedDelta: 4,
      newQuantity: 145,
      reason: 'Found uncounted shelf carton during cycle check',
      notes: 'Shelf C-4 cycle audit.',
      createdAt: daysAgoTimestamp(3, 17),
    },
  ];

  adjustments.forEach((adj) => {
    const prod = prodMap.get(adj.productId)!;
    movements.push({
      id: `MOV-${adj.id}`,
      date: adj.createdAt,
      productId: adj.productId,
      productName: adj.productName,
      sku: adj.sku,
      movementType: adj.adjustmentType === 'Opening Stock' ? 'Opening Stock' : 'Stock Adjustment',
      referenceId: adj.id,
      referenceLabel: `${adj.id} (${adj.adjustmentType})`,
      quantityChange: adj.signedDelta,
      previousStock: adj.previousQuantity,
      newStock: adj.newQuantity,
      unitCost: prod.purchasePrice,
      notes: adj.reason,
    });
  });

  // Sort movements newest first
  movements.sort((a, b) => (a.date < b.date ? 1 : -1));

  // Expense records across recent months
  const expenses: Expense[] = [
    { id: 'EXP-1001', expenseDate: daysAgoISO(55), category: 'Rent', description: 'Colombo 03 Main Warehouse & Showroom Rent', amount: 145000, paymentMethod: 'Bank Transfer', notes: 'Monthly lease payment.', createdAt: daysAgoTimestamp(55, 9) },
    { id: 'EXP-1002', expenseDate: daysAgoISO(50), category: 'Salaries', description: 'Staff Monthly Payroll (4 Staff)', amount: 240000, paymentMethod: 'Bank Transfer', notes: 'Storekeeper, billing clerk, 2 drivers.', createdAt: daysAgoTimestamp(50, 10) },
    { id: 'EXP-1003', expenseDate: daysAgoISO(42), category: 'Electricity', description: 'CEB Commercial Electricity Bill', amount: 28500, paymentMethod: 'Card', notes: 'Showroom & cold storage.', createdAt: daysAgoTimestamp(42, 11) },
    { id: 'EXP-1004', expenseDate: daysAgoISO(38), category: 'Transport', description: 'Delivery Van Diesel & Highway Tolls', amount: 34200, paymentMethod: 'Cash', notes: 'Galle & Kandy route dispatches.', createdAt: daysAgoTimestamp(38, 16) },
    { id: 'EXP-1005', expenseDate: daysAgoISO(27), category: 'Rent', description: 'Colombo 03 Main Warehouse & Showroom Rent', amount: 145000, paymentMethod: 'Bank Transfer', notes: 'Monthly lease payment.', createdAt: daysAgoTimestamp(27, 9) },
    { id: 'EXP-1006', expenseDate: daysAgoISO(25), category: 'Salaries', description: 'Staff Monthly Payroll (4 Staff)', amount: 240000, paymentMethod: 'Bank Transfer', notes: 'Includes overtime allowance.', createdAt: daysAgoTimestamp(25, 10) },
    { id: 'EXP-1007', expenseDate: daysAgoISO(20), category: 'Water', description: 'NWSDB Commercial Water Bill', amount: 6400, paymentMethod: 'Bank Transfer', notes: 'Monthly water utility.', createdAt: daysAgoTimestamp(20, 11) },
    { id: 'EXP-1008', expenseDate: daysAgoISO(15), category: 'Maintenance', description: 'Pallet Jack Servicing & AC Filter Cleaning', amount: 18500, paymentMethod: 'Cash', notes: 'Preventive warehouse upkeep.', createdAt: daysAgoTimestamp(15, 14) },
    { id: 'EXP-1009', expenseDate: daysAgoISO(10), category: 'Packaging', description: 'Stretch Film & Shrink Wrap Rolls', amount: 12800, paymentMethod: 'Cash', notes: 'Dispatch pallet wrapping.', createdAt: daysAgoTimestamp(10, 13) },
    { id: 'EXP-1010', expenseDate: daysAgoISO(6), category: 'Electricity', description: 'CEB Commercial Electricity Bill', amount: 29800, paymentMethod: 'Card', notes: 'Current billing cycle.', createdAt: daysAgoTimestamp(6, 12) },
    { id: 'EXP-1011', expenseDate: daysAgoISO(4), category: 'Transport', description: 'Colombo & Suburbs Courier Charges', amount: 16500, paymentMethod: 'Cash', notes: 'Third-party express parcels.', createdAt: daysAgoTimestamp(4, 15) },
    { id: 'EXP-1012', expenseDate: daysAgoISO(2), category: 'Other', description: 'POS Barcode Scanner Replacement Cable & Supplies', amount: 7200, paymentMethod: 'Cash', notes: 'Counter station #2.', createdAt: daysAgoTimestamp(2, 11) },
  ];

  // Ensure purchases/sales remain sorted newest first
  purchases.sort((a, b) => (a.purchaseDate < b.purchaseDate ? 1 : -1));
  sales.sort((a, b) => (a.salesDate < b.salesDate ? 1 : -1));

  // Suppress unused import warning if subMonths isn't used directly
  void subMonths;

  return {
    categories,
    suppliers,
    customers,
    products,
    purchases,
    sales,
    adjustments,
    movements,
    expenses,
    settings,
    seededAt: new Date().toISOString(),
  };
}
