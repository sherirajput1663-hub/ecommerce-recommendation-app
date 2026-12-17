import { ApiError } from './apiError';
import type {
  ActivityAction,
  ActivityEntry,
  Analytics,
  CartItem,
  NewProduct,
  Product,
  Recommendation,
  RecommendationFeed,
  SimilarProduct,
  UserProfile,
} from './api';

interface DemoAccount {
  id: number;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
}

interface DemoOrder {
  id: number;
  userId: number;
  total: number;
}

interface DemoState {
  products: Product[];
  accounts: DemoAccount[];
  carts: Record<string, Record<string, number>>;
  wishlists: Record<string, number[]>;
  activities: ActivityEntry[];
  orders: DemoOrder[];
}

interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: UserProfile;
}

const STORAGE_KEY = 'shopai_demo_state_v1';
const DEMO_ADMIN_EMAIL = 'admin@shopai.demo';
const DEMO_ADMIN_PASSWORD = 'shopai-demo';
const DEMO_ADMIN_TOKEN = 'shopai-demo-admin';
const DEMO_ADMIN: UserProfile = {
  id: -1,
  name: 'Demo Administrator',
  email: DEMO_ADMIN_EMAIL,
  role: 'admin',
};

let catalogSeed: Product[] = [];
let cachedState: DemoState | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDemoState(value: unknown): value is DemoState {
  return (
    isRecord(value) &&
    Array.isArray(value.products) &&
    Array.isArray(value.accounts) &&
    isRecord(value.carts) &&
    isRecord(value.wishlists) &&
    Array.isArray(value.activities) &&
    Array.isArray(value.orders)
  );
}

function initialState(): DemoState {
  return {
    products: catalogSeed.map((product) => ({
      ...product,
      tags: [...product.tags],
      boughtWith: [...product.boughtWith],
    })),
    accounts: [],
    carts: {},
    wishlists: {},
    activities: [],
    orders: [],
  };
}

function getState(): DemoState {
  if (cachedState) return cachedState;

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    cachedState = initialState();
    return cachedState;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(saved);
  } catch {
    throw new Error('Saved demo data is damaged. Clear this site’s browser data to reset the demo.');
  }
  if (!isDemoState(parsed)) {
    throw new Error('Saved demo data has an unsupported format. Clear this site’s browser data to reset the demo.');
  }
  cachedState = parsed;
  return cachedState;
}

function saveState(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
}

export function setDemoCatalog(products: Product[]): void {
  catalogSeed = products;
  if (localStorage.getItem(STORAGE_KEY) === null && cachedState === null) {
    cachedState = initialState();
    saveState();
  }
}

function requireProduct(state: DemoState, productId: number): Product {
  const product = state.products.find((item) => item.id === productId);
  if (!product) throw new ApiError('Product not found.', 404);
  return product;
}

function requireUser(token: string | null): UserProfile {
  if (token === DEMO_ADMIN_TOKEN) return { ...DEMO_ADMIN };
  const match = token?.match(/^shopai-demo-customer:(\d+)$/);
  if (!match) throw new ApiError('Please sign in to continue.', 401);

  const account = getState().accounts.find((item) => item.id === Number(match[1]));
  if (!account) throw new ApiError('Your demo session has expired. Please sign in again.', 401);
  return { id: account.id, name: account.name, email: account.email, role: 'customer' };
}

function cartForUser(state: DemoState, user: UserProfile): CartItem[] {
  const entries = state.carts[String(user.id)] ?? {};
  return Object.entries(entries)
    .map(([productId, quantity]) => ({
      product: state.products.find((item) => item.id === Number(productId)),
      quantity,
    }))
    .filter((entry): entry is CartItem => entry.product !== undefined);
}

function wishlistForUser(state: DemoState, user: UserProfile): Product[] {
  return (state.wishlists[String(user.id)] ?? [])
    .map((productId) => state.products.find((item) => item.id === productId))
    .filter((product): product is Product => product !== undefined);
}

function recordActivity(
  state: DemoState,
  user: UserProfile,
  product: Product,
  action: ActivityAction | 'PURCHASE',
): ActivityEntry {
  const weights = { VIEW: 1, WISHLIST: 3, CART: 5, PURCHASE: 8 };
  const activity: ActivityEntry = {
    id: Date.now() + state.activities.length,
    user: user.name,
    action,
    productId: product.id,
    productName: product.name,
    category: product.category,
    weight: weights[action],
    timestamp: new Date().toISOString(),
  };
  state.activities.unshift(activity);
  return activity;
}

function recommendationFeed(state: DemoState, user?: UserProfile): RecommendationFeed {
  const activities = user ? state.activities.filter((item) => item.user === user.name) : [];
  const categoryCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  for (const activity of activities) {
    categoryCounts.set(activity.category, (categoryCounts.get(activity.category) ?? 0) + activity.weight);
    const product = state.products.find((item) => item.id === activity.productId);
    for (const tag of product?.tags ?? []) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + activity.weight);
    }
  }

  const topCategories = [...categoryCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([category]) => category);
  const topTags = [...tagCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([tag]) => tag);

  const ranked: Recommendation[] = state.products
    .map((product) => {
      const categoryScore = categoryCounts.get(product.category) ?? 0;
      const tagScore = product.tags.reduce((sum, tag) => sum + (tagCounts.get(tag) ?? 0), 0);
      const score = categoryScore * 2 + tagScore + product.rating;
      const reason = topCategories.includes(product.category)
        ? `Based on your interest in ${product.category}`
        : topTags.find((tag) => product.tags.includes(tag))
          ? `Matches your interest in ${topTags.find((tag) => product.tags.includes(tag))}`
          : 'Popular pick from the sample catalog';
      return {
        product,
        confidence: Math.round(Math.min(0.99, score / Math.max(10, score + 10)) * 100),
        reason,
        score,
      };
    })
    .sort((left, right) => right.score - left.score || right.product.rating - left.product.rating)
    .slice(0, 4)
    .map(({ score: _score, ...recommendation }) => recommendation);

  return {
    items: ranked,
    topCategories,
    topTags,
    totalSignals: activities.length,
  };
}

function similarity(left: Product, right: Product): number {
  const leftTags = new Set(left.tags.map((tag) => tag.toLowerCase()));
  const rightTags = new Set(right.tags.map((tag) => tag.toLowerCase()));
  const intersection = [...leftTags].filter((tag) => rightTags.has(tag)).length;
  const union = new Set([...leftTags, ...rightTags]).size;
  const tagScore = union === 0 ? 0 : intersection / union;
  return Math.min(1, tagScore * 0.8 + (left.category === right.category ? 0.2 : 0));
}

async function passwordHash(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const demoApi = {
  async health(): Promise<{ status: string; database: string }> {
    return { status: 'ok', database: 'browser-local demo' };
  },

  async products(): Promise<Product[]> {
    return getState().products.map((product) => ({ ...product }));
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === DEMO_ADMIN_EMAIL && password === DEMO_ADMIN_PASSWORD) {
      return { accessToken: DEMO_ADMIN_TOKEN, tokenType: 'demo', user: { ...DEMO_ADMIN } };
    }
    const account = getState().accounts.find((item) => item.email === normalizedEmail);
    if (!account || (await passwordHash(password, account.salt)) !== account.passwordHash) {
      throw new ApiError('Email or password is incorrect.', 401);
    }
    return {
      accessToken: `shopai-demo-customer:${account.id}`,
      tokenType: 'demo',
      user: { id: account.id, name: account.name, email: account.email, role: 'customer' },
    };
  },

  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const state = getState();
    const normalizedEmail = email.trim().toLowerCase();
    if (!name.trim() || !normalizedEmail || !password) {
      throw new ApiError('Name, email, and password are required.', 422);
    }
    if (normalizedEmail === DEMO_ADMIN_EMAIL || state.accounts.some((item) => item.email === normalizedEmail)) {
      throw new ApiError('Email is already registered.', 409);
    }
    const id = Math.max(0, ...state.accounts.map((item) => item.id)) + 1;
    const salt = randomSalt();
    const account: DemoAccount = {
      id,
      name: name.trim(),
      email: normalizedEmail,
      salt,
      passwordHash: await passwordHash(password, salt),
    };
    state.accounts.push(account);
    saveState();
    return {
      accessToken: `shopai-demo-customer:${id}`,
      tokenType: 'demo',
      user: { id, name: account.name, email: account.email, role: 'customer' },
    };
  },

  async currentUser(token: string | null): Promise<UserProfile> {
    return requireUser(token);
  },

  async recommendations(token: string | null): Promise<RecommendationFeed> {
    const user = token ? requireUser(token) : undefined;
    return recommendationFeed(getState(), user);
  },

  async trackActivity(token: string | null, productId: number, action: ActivityAction): Promise<ActivityEntry> {
    const user = requireUser(token);
    const state = getState();
    const activity = recordActivity(state, user, requireProduct(state, productId), action);
    saveState();
    return activity;
  },

  async similarProducts(productId: number): Promise<SimilarProduct[]> {
    const state = getState();
    const product = requireProduct(state, productId);
    return state.products
      .filter((item) => item.id !== productId)
      .map((item) => ({ product: item, similarity: similarity(product, item) }))
      .sort((left, right) => right.similarity - left.similarity)
      .slice(0, 4);
  },

  async bundles(productId: number): Promise<Product[]> {
    const state = getState();
    const product = requireProduct(state, productId);
    const linked = product.boughtWith
      .map((id) => state.products.find((item) => item.id === id))
      .filter((item): item is Product => item !== undefined);
    if (linked.length) return linked;
    return state.products
      .filter((item) => item.id !== productId && item.category === product.category)
      .sort((left, right) => right.rating - left.rating)
      .slice(0, 3);
  },

  async cart(token: string | null): Promise<CartItem[]> {
    const state = getState();
    return cartForUser(state, requireUser(token));
  },

  async addCartItem(token: string | null, productId: number, quantity: number): Promise<CartItem[]> {
    const state = getState();
    const user = requireUser(token);
    const product = requireProduct(state, productId);
    const userId = String(user.id);
    const cart = state.carts[userId] ?? (state.carts[userId] = {});
    cart[String(productId)] = Math.min(99, (cart[String(productId)] ?? 0) + quantity);
    recordActivity(state, user, product, 'CART');
    saveState();
    return cartForUser(state, user);
  },

  async updateCartItem(token: string | null, productId: number, quantity: number): Promise<CartItem[]> {
    const state = getState();
    const user = requireUser(token);
    const cart = state.carts[String(user.id)] ?? {};
    if (!(String(productId) in cart)) throw new ApiError('Cart item not found.', 404);
    if (quantity === 0) delete cart[String(productId)];
    else cart[String(productId)] = quantity;
    state.carts[String(user.id)] = cart;
    saveState();
    return cartForUser(state, user);
  },

  async wishlist(token: string | null): Promise<Product[]> {
    const state = getState();
    return wishlistForUser(state, requireUser(token));
  },

  async addWishlistItem(token: string | null, productId: number): Promise<Product[]> {
    const state = getState();
    const user = requireUser(token);
    const product = requireProduct(state, productId);
    const list = state.wishlists[String(user.id)] ?? (state.wishlists[String(user.id)] = []);
    if (!list.includes(productId)) {
      list.push(productId);
      recordActivity(state, user, product, 'WISHLIST');
      saveState();
    }
    return wishlistForUser(state, user);
  },

  async removeWishlistItem(token: string | null, productId: number): Promise<Product[]> {
    const state = getState();
    const user = requireUser(token);
    state.wishlists[String(user.id)] = (state.wishlists[String(user.id)] ?? []).filter((id) => id !== productId);
    saveState();
    return wishlistForUser(state, user);
  },

  async checkout(token: string | null): Promise<{ id: number; total: number }> {
    const state = getState();
    const user = requireUser(token);
    const cart = cartForUser(state, user);
    if (!cart.length) throw new ApiError('Your cart is empty.', 400);
    const total = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const id = Math.max(0, ...state.orders.map((order) => order.id)) + 1;
    state.orders.push({ id, userId: user.id, total });
    for (const item of cart) recordActivity(state, user, item.product, 'PURCHASE');
    state.carts[String(user.id)] = {};
    saveState();
    return { id, total };
  },

  async addProduct(token: string | null, product: NewProduct): Promise<Product> {
    const state = getState();
    requireAdmin(token);
    const created: Product = {
      ...product,
      id: Math.max(0, ...state.products.map((item) => item.id)) + 1,
      rating: 0,
      reviews: 0,
      boughtWith: [],
    };
    state.products.unshift(created);
    saveState();
    return created;
  },

  async deleteProduct(token: string | null, productId: number): Promise<void> {
    const state = getState();
    requireAdmin(token);
    if (!state.products.some((item) => item.id === productId)) {
      throw new ApiError('Product not found.', 404);
    }
    state.products = state.products.filter((item) => item.id !== productId);
    for (const cart of Object.values(state.carts)) delete cart[String(productId)];
    for (const [userId, wishlist] of Object.entries(state.wishlists)) {
      state.wishlists[userId] = wishlist.filter((id) => id !== productId);
    }
    for (const activity of state.activities) {
      if (activity.productId === productId) activity.productId = null;
    }
    saveState();
  },

  async adminAnalytics(token: string | null): Promise<Analytics> {
    const state = getState();
    requireAdmin(token);
    const categories = new Map<string, number>();
    for (const activity of state.activities) {
      categories.set(activity.category, (categories.get(activity.category) ?? 0) + 1);
    }
    const topCategory = [...categories.entries()].sort((left, right) => right[1] - left[1])[0]?.[0]
      ?? 'No activity yet';
    return {
      productCount: state.products.length,
      eventCount: state.activities.length,
      orderCount: state.orders.length,
      topCategory,
    };
  },

  async adminActivities(token: string | null): Promise<ActivityEntry[]> {
    requireAdmin(token);
    return getState().activities.slice(0, 50);
  },
};

function requireAdmin(token: string | null): void {
  if (token !== DEMO_ADMIN_TOKEN) throw new ApiError('Administrator access required.', 403);
}
