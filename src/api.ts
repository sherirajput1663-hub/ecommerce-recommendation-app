export type UserRole = 'customer' | 'admin';
export type ActivityAction = 'VIEW' | 'WISHLIST' | 'CART';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  rating: number;
  reviews: number;
  image: string;
  description: string;
  tags: string[];
  boughtWith: number[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface ActivityEntry {
  id: number;
  user: string;
  action: string;
  productId: number | null;
  productName: string;
  category: string;
  weight: number;
  timestamp: string;
}

export interface Recommendation {
  product: Product;
  confidence: number;
  reason: string;
}

export interface RecommendationFeed {
  items: Recommendation[];
  topCategories: string[];
  topTags: string[];
  totalSignals: number;
}

export interface SimilarProduct {
  product: Product;
  similarity: number;
}

export interface Analytics {
  productCount: number;
  eventCount: number;
  orderCount: number;
  topCategory: string;
}

export interface NewProduct {
  name: string;
  category: string;
  price: number;
  description: string;
  tags: string[];
  image: string;
}

interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: UserProfile;
}

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = (
  configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:8000' : window.location.origin)
).replace(/\/+$/, '');
const TOKEN_KEY = 'shopai_access_token';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error('Unable to reach the ShopAI API. Check the API server, URL, and CORS settings.');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body: { detail?: string } = await response.json();
      if (body.detail) message = body.detail;
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export const api = {
  health: () => request<{ status: string; database: string }>('/api/health'),
  products: () => request<Product[]>('/api/products'),
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: jsonBody({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: jsonBody({ name, email, password }),
    }),
  currentUser: () => request<UserProfile>('/api/auth/me'),
  recommendations: () => request<RecommendationFeed>('/api/recommendations'),
  trackActivity: (productId: number, action: ActivityAction) =>
    request<ActivityEntry>('/api/activities', {
      method: 'POST',
      body: jsonBody({ productId, action }),
    }),
  similarProducts: (productId: number) =>
    request<SimilarProduct[]>(`/api/recommendations/${productId}/similar`),
  bundles: (productId: number) =>
    request<Product[]>(`/api/recommendations/${productId}/bundles`),
  cart: () => request<CartItem[]>('/api/cart'),
  addCartItem: (productId: number, quantity = 1) =>
    request<CartItem[]>('/api/cart/items', {
      method: 'POST',
      body: jsonBody({ productId, quantity }),
    }),
  updateCartItem: (productId: number, quantity: number) =>
    request<CartItem[]>(`/api/cart/items/${productId}`, {
      method: 'PUT',
      body: jsonBody({ quantity }),
    }),
  wishlist: () => request<Product[]>('/api/wishlist'),
  addWishlistItem: (productId: number) =>
    request<Product[]>(`/api/wishlist/${productId}`, { method: 'POST' }),
  removeWishlistItem: (productId: number) =>
    request<Product[]>(`/api/wishlist/${productId}`, { method: 'DELETE' }),
  checkout: () =>
    request<{ id: number; total: number }>('/api/orders', { method: 'POST' }),
  addProduct: (product: NewProduct) =>
    request<Product>('/api/products', {
      method: 'POST',
      body: jsonBody(product),
    }),
  deleteProduct: (productId: number) =>
    request<void>(`/api/products/${productId}`, { method: 'DELETE' }),
  adminAnalytics: () => request<Analytics>('/api/admin/analytics'),
  adminActivities: () => request<ActivityEntry[]>('/api/admin/activities'),
};
