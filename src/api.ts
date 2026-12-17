import { ApiError } from './apiError';
import { demoApi, setDemoCatalog } from './demoApi';

export { ApiError, setDemoCatalog };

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
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' && !configuredApiUrl;
const API_URL = (
  configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:8000' : window.location.origin)
).replace(/\/+$/, '');
const TOKEN_KEY = 'shopai_access_token';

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
  health: () => (DEMO_MODE
    ? demoApi.health()
    : request<{ status: string; database: string }>('/api/health')),
  products: () => (DEMO_MODE ? demoApi.products() : request<Product[]>('/api/products')),
  login: (email: string, password: string) =>
    DEMO_MODE
      ? demoApi.login(email, password)
      : request<AuthResponse>('/api/auth/login', {
          method: 'POST',
          body: jsonBody({ email, password }),
        }),
  register: (name: string, email: string, password: string) =>
    DEMO_MODE
      ? demoApi.register(name, email, password)
      : request<AuthResponse>('/api/auth/register', {
          method: 'POST',
          body: jsonBody({ name, email, password }),
        }),
  currentUser: () => (DEMO_MODE
    ? demoApi.currentUser(getAccessToken())
    : request<UserProfile>('/api/auth/me')),
  recommendations: () => (DEMO_MODE
    ? demoApi.recommendations(getAccessToken())
    : request<RecommendationFeed>('/api/recommendations')),
  trackActivity: (productId: number, action: ActivityAction) =>
    DEMO_MODE
      ? demoApi.trackActivity(getAccessToken(), productId, action)
      : request<ActivityEntry>('/api/activities', {
          method: 'POST',
          body: jsonBody({ productId, action }),
        }),
  similarProducts: (productId: number) =>
    DEMO_MODE
      ? demoApi.similarProducts(productId)
      : request<SimilarProduct[]>(`/api/recommendations/${productId}/similar`),
  bundles: (productId: number) => (DEMO_MODE
    ? demoApi.bundles(productId)
    : request<Product[]>(`/api/recommendations/${productId}/bundles`)),
  cart: () => (DEMO_MODE
    ? demoApi.cart(getAccessToken())
    : request<CartItem[]>('/api/cart')),
  addCartItem: (productId: number, quantity = 1) =>
    DEMO_MODE
      ? demoApi.addCartItem(getAccessToken(), productId, quantity)
      : request<CartItem[]>('/api/cart/items', {
          method: 'POST',
          body: jsonBody({ productId, quantity }),
        }),
  updateCartItem: (productId: number, quantity: number) =>
    DEMO_MODE
      ? demoApi.updateCartItem(getAccessToken(), productId, quantity)
      : request<CartItem[]>(`/api/cart/items/${productId}`, {
          method: 'PUT',
          body: jsonBody({ quantity }),
        }),
  wishlist: () => (DEMO_MODE
    ? demoApi.wishlist(getAccessToken())
    : request<Product[]>('/api/wishlist')),
  addWishlistItem: (productId: number) =>
    DEMO_MODE
      ? demoApi.addWishlistItem(getAccessToken(), productId)
      : request<Product[]>(`/api/wishlist/${productId}`, { method: 'POST' }),
  removeWishlistItem: (productId: number) =>
    DEMO_MODE
      ? demoApi.removeWishlistItem(getAccessToken(), productId)
      : request<Product[]>(`/api/wishlist/${productId}`, { method: 'DELETE' }),
  checkout: () => (DEMO_MODE
    ? demoApi.checkout(getAccessToken())
    : request<{ id: number; total: number }>('/api/orders', { method: 'POST' })),
  addProduct: (product: NewProduct) =>
    DEMO_MODE
      ? demoApi.addProduct(getAccessToken(), product)
      : request<Product>('/api/products', {
          method: 'POST',
          body: jsonBody(product),
        }),
  deleteProduct: (productId: number) =>
    DEMO_MODE
      ? demoApi.deleteProduct(getAccessToken(), productId)
      : request<void>(`/api/products/${productId}`, { method: 'DELETE' }),
  adminAnalytics: () => (DEMO_MODE
    ? demoApi.adminAnalytics(getAccessToken())
    : request<Analytics>('/api/admin/analytics')),
  adminActivities: () => (DEMO_MODE
    ? demoApi.adminActivities(getAccessToken())
    : request<ActivityEntry[]>('/api/admin/activities')),
};
