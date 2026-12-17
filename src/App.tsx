import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import {
  api,
  ApiError,
  DEMO_MODE,
  getAccessToken,
  setDemoCatalog,
  setAccessToken,
  type ActivityAction,
  type ActivityEntry,
  type Analytics,
  type CartItem,
  type Product,
  type RecommendationFeed,
  type SimilarProduct,
  type UserProfile,
} from './api';
import {
  ShoppingBag,
  Heart,
  User,
  Search,
  Sparkles,
  TrendingUp,
  BarChart3,
  Plus,
  Trash2,
  X,
  Star,
  CheckCircle2,
  ShieldCheck,
  Activity,
  Cpu,
  SlidersHorizontal,
  ArrowRight,
  Eye,
  EyeOff,
  ShoppingCart,
  LogOut,
  LogIn,
  Layers,
  Info,
  Package
} from 'lucide-react';

// Initial E-Commerce Product Catalog with rich keywords & tags for Content-Based Filtering (TF-IDF / Cosine Similarity)
const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    name: 'AeroStride Pro Running Shoes',
    category: 'Footwear',
    price: 129.99,
    rating: 4.8,
    reviews: 245,
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
    description: 'Lightweight breathable mesh running sneakers with responsive foam cushioning for marathon training and gym workouts.',
    tags: ['running', 'shoes', 'sneakers', 'fitness', 'breathable', 'lightweight', 'sport'],
    boughtWith: [4, 7]
  },
  {
    id: 2,
    name: 'SonicPulse ANC Wireless Headphones',
    category: 'Electronics',
    price: 249.00,
    rating: 4.9,
    reviews: 412,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
    description: 'Studio-grade active noise cancelling over-ear Bluetooth headphones with 40-hour battery life and spatial audio.',
    tags: ['audio', 'headphones', 'wireless', 'bluetooth', 'noise-cancelling', 'music', 'tech'],
    boughtWith: [3, 8]
  },
  {
    id: 3,
    name: 'ChronoFit Ultra Smartwatch',
    category: 'Electronics',
    price: 199.50,
    rating: 4.7,
    reviews: 189,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
    description: 'AMOLED fitness tracker smartwatch with heart rate monitoring, GPS tracking, sleep analysis, and waterproof build.',
    tags: ['smartwatch', 'fitness', 'tracker', 'tech', 'wearable', 'gps', 'sport'],
    boughtWith: [1, 2]
  },
  {
    id: 4,
    name: 'Velocity Compression Training Tee',
    category: 'Apparel',
    price: 38.00,
    rating: 4.6,
    reviews: 132,
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80',
    description: 'Moisture-wicking athletic performance t-shirt engineered for high-intensity workouts, running, and outdoor training.',
    tags: ['apparel', 'fitness', 'running', 'shirt', 'breathable', 'sport', 'gym'],
    boughtWith: [1, 3]
  },
  {
    id: 5,
    name: 'UrbanNomad Anti-Theft Tech Backpack',
    category: 'Accessories',
    price: 89.00,
    rating: 4.8,
    reviews: 310,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80',
    description: 'Water-resistant commuter laptop backpack with USB charging port, hidden zippers, and ergonomic padded straps.',
    tags: ['backpack', 'laptop', 'travel', 'commuter', 'tech', 'water-resistant', 'bag'],
    boughtWith: [2, 8]
  },
  {
    id: 6,
    name: 'Lumina Smart Ambient Desk Lamp',
    category: 'Home',
    price: 64.99,
    rating: 4.5,
    reviews: 98,
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
    description: 'Minimalist LED workspace lamp with wireless Qi phone charger, adjustable color temperature, and app control.',
    tags: ['home', 'lamp', 'workspace', 'smart', 'led', 'wireless', 'desk'],
    boughtWith: [8, 12]
  },
  {
    id: 7,
    name: 'CloudWalk Everyday Knit Sneakers',
    category: 'Footwear',
    price: 95.00,
    rating: 4.7,
    reviews: 204,
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80',
    description: 'Slip-on breathable knit casual walking shoes with memory foam insole for all-day comfort and urban travel.',
    tags: ['shoes', 'sneakers', 'walking', 'lightweight', 'breathable', 'casual', 'comfort'],
    boughtWith: [4, 9]
  },
  {
    id: 8,
    name: 'KeyCraft Mechanical Wireless Keyboard',
    category: 'Electronics',
    price: 135.00,
    rating: 4.9,
    reviews: 276,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    description: 'Compact 75% hot-swappable mechanical keyboard with tactile switches, RGB backlight, and multi-device Bluetooth.',
    tags: ['keyboard', 'wireless', 'tech', 'workspace', 'bluetooth', 'gaming', 'desk'],
    boughtWith: [2, 6]
  },
  {
    id: 9,
    name: 'Apex Weatherproof Windbreaker Jacket',
    category: 'Apparel',
    price: 115.00,
    rating: 4.6,
    reviews: 154,
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=600&q=80',
    description: 'Ultralight packable hooded windbreaker jacket with water-repellent shell for running, hiking, and travel.',
    tags: ['jacket', 'apparel', 'running', 'water-resistant', 'outdoor', 'lightweight', 'travel'],
    boughtWith: [1, 7]
  },
  {
    id: 10,
    name: 'Polaris Classic Polarized Sunglasses',
    category: 'Accessories',
    price: 74.50,
    rating: 4.7,
    reviews: 165,
    image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=600&q=80',
    description: 'UV400 polarized lightweight acetate frame sunglasses for driving, outdoor sports, and sunny beach days.',
    tags: ['sunglasses', 'accessories', 'outdoor', 'travel', 'lightweight', 'summer'],
    boughtWith: [7, 9]
  },
  {
    id: 11,
    name: 'BaristaPro Pour-Over Coffee Maker Set',
    category: 'Home',
    price: 52.00,
    rating: 4.8,
    reviews: 221,
    image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=600&q=80',
    description: 'Borosilicate glass drip coffee carafe with reusable stainless steel micro-mesh filter for rich morning brews.',
    tags: ['home', 'coffee', 'kitchen', 'glass', 'morning', 'minimalist'],
    boughtWith: [6, 12]
  },
  {
    id: 12,
    name: 'Zenith Ceramic Aromatherapy Diffuser',
    category: 'Home',
    price: 48.00,
    rating: 4.6,
    reviews: 143,
    image: 'https://images.unsplash.com/photo-1602928321679-560bb453f190?auto=format&fit=crop&w=600&q=80',
    description: 'Ultrasonic essential oil cool mist humidifier and diffuser with warm ambient glow for bedroom and workspace.',
    tags: ['home', 'diffuser', 'workspace', 'minimalist', 'relax', 'smart'],
    boughtWith: [6, 11]
  },
  {
    id: 13,
    name: 'SoundPods Pro True Wireless Earbuds',
    category: 'Electronics',
    price: 149.00,
    rating: 4.7,
    reviews: 338,
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80',
    description: 'Sweatproof IPX7 wireless earbuds with active noise cancellation, transparency mode, and pocket wireless charging case.',
    tags: ['audio', 'earbuds', 'wireless', 'bluetooth', 'running', 'fitness', 'tech'],
    boughtWith: [1, 3]
  }
];

if (DEMO_MODE) setDemoCatalog(INITIAL_PRODUCTS);

const CATEGORIES = [
  'All',
  'Electronics',
  'Footwear',
  'Apparel',
  'Accessories',
  'Home',
  'Fitness',
  'Beauty',
  'Pets',
  'Toys',
  'Stationery',
  'Travel',
];

export default function App() {
  // User & Auth State
  const [currentUser, setCurrentUser] = useState<UserProfile | { name: string; email: ''; role: 'guest' }>({
    name: 'Guest User',
    email: '',
    role: 'guest',
  });
  const [showAuthModal, setShowAuthModal] = useState(() => !getAccessToken());
  const [authMode, setAuthMode] = useState<'customer' | 'admin'>('customer');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [showAuthPassword, setShowAuthPassword] = useState(false);

  // Navigation & View State
  const [activeView, setActiveView] = useState<'store' | 'admin'>('store');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Product Catalog State
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Cart & Wishlist State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  // AI Engine & User Activity Tracking State
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);
  const [aiRecommendations, setAiRecommendations] = useState<RecommendationFeed>({
    items: [],
    topCategories: [],
    topTags: [],
    totalSignals: 0,
  });
  const [similarProducts, setSimilarProducts] = useState<SimilarProduct[]>([]);
  const [frequentlyBoughtTogether, setFrequentlyBoughtTogether] = useState<Product[]>([]);
  const [adminAnalytics, setAdminAnalytics] = useState<Analytics>({
    productCount: 0,
    eventCount: 0,
    orderCount: 0,
    topCategory: 'No activity yet',
  });
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [toastNotification, setToastNotification] = useState<string | null>(null);

  // Admin New Product Form State
  const [newProductForm, setNewProductForm] = useState({
    name: '',
    category: 'Electronics',
    price: '',
    description: '',
    tags: '',
    image: ''
  });

  // Trigger subtle non-blocking toast
  const triggerToast = (message: string) => {
    setToastNotification(message);
    setTimeout(() => {
      setToastNotification(null);
    }, 3000);
  };

  const refreshRecommendations = async () => {
    const feed = await api.recommendations();
    setAiRecommendations(feed);
  };

  const refreshAdminData = async () => {
    const [analytics, activities] = await Promise.all([
      api.adminAnalytics(),
      api.adminActivities(),
    ]);
    setAdminAnalytics(analytics);
    setActivityLog(activities);
  };

  useEffect(() => {
    let active = true;
    void api.products()
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch((error: Error) => {
        if (active) triggerToast(error.message);
      });

    const token = getAccessToken();
    if (token) {
      void (async () => {
        try {
          const user = await api.currentUser();
          if (!active) return;
          setCurrentUser(user);
          if (user.role === 'admin') setActiveView('admin');
          const [savedCart, savedWishlist, feed] = await Promise.all([
            api.cart(),
            api.wishlist(),
            api.recommendations(),
          ]);
          if (!active) return;
          setCart(savedCart);
          setWishlist(savedWishlist.map((product) => product.id));
          setAiRecommendations(feed);
          if (user.role === 'admin') await refreshAdminData();
        } catch (error) {
          if (active) {
            if (error instanceof ApiError && error.status === 401) {
              setAccessToken(null);
              setCurrentUser({ name: 'Guest User', email: '', role: 'guest' });
              setShowAuthModal(true);
            }
            triggerToast(error instanceof Error ? error.message : 'Could not load your account.');
          }
        }
      })();
    } else {
      void api.recommendations()
        .then((feed) => {
          if (active) setAiRecommendations(feed);
        })
        .catch((error: Error) => {
          if (active) triggerToast(error.message);
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const trackUserActivity = async (product: Product, action: ActivityAction) => {
    if (currentUser.role === 'guest') {
      const weights = { VIEW: 1, WISHLIST: 3, CART: 5 };
      setActivityLog((previous) => [
        {
          id: Date.now(),
          user: 'Guest Visitor',
          action,
          productId: product.id,
          productName: product.name,
          category: product.category,
          weight: weights[action],
          timestamp: new Date().toISOString(),
        },
        ...previous.slice(0, 49),
      ]);
      return;
    }
    try {
      const activity = await api.trackActivity(product.id, action);
      setActivityLog((previous) => [activity, ...previous].slice(0, 50));
      await refreshRecommendations();
      if (currentUser.role === 'admin') await refreshAdminData();
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not record this activity.');
    }
  };

  const handleInspectProduct = async (product: Product) => {
    setSelectedProduct(product);
    setSimilarProducts([]);
    setFrequentlyBoughtTogether([]);
    void trackUserActivity(product, 'VIEW');
    try {
      const [similar, bundles] = await Promise.all([
        api.similarProducts(product.id),
        api.bundles(product.id),
      ]);
      setSimilarProducts(similar);
      setFrequentlyBoughtTogether(bundles);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not load product recommendations.');
    }
  };

  const handleAddToCart = async (product: Product, e?: MouseEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    if (currentUser.role === 'guest') {
      setCart((previous) => {
        const existing = previous.find((item) => item.product.id === product.id);
        return existing
          ? previous.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(99, item.quantity + 1) }
            : item
            )
          : [...previous, { product, quantity: 1 }];
      });
      await trackUserActivity(product, 'CART');
      triggerToast(`Added "${product.name}" to your cart.`);
      return;
    }
    try {
      setCart(await api.addCartItem(product.id));
      await refreshRecommendations();
      triggerToast(`Added "${product.name}" to your cart.`);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not update your cart.');
    }
  };

  const handleUpdateQuantity = async (productId: number, delta: number) => {
    const item = cart.find((entry) => entry.product.id === productId);
    if (!item) return;
    const quantity = Math.max(0, item.quantity + delta);
    if (currentUser.role === 'guest') {
      setCart((previous) =>
        previous
          .map((entry) => (entry.product.id === productId ? { ...entry, quantity } : entry))
          .filter((entry) => entry.quantity > 0)
      );
      return;
    }
    try {
      setCart(await api.updateCartItem(productId, quantity));
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not update the cart quantity.');
    }
  };

  const handleCheckout = async () => {
    if (currentUser.role === 'guest') {
      setAuthTab('login');
      setShowAuthModal(true);
      triggerToast('Sign in to place and save your order.');
      return;
    }
    try {
      await api.checkout();
      setCart([]);
      setCheckoutSuccess(true);
      await refreshRecommendations();
      if (currentUser.role === 'admin') await refreshAdminData();
      setTimeout(() => {
        setCheckoutSuccess(false);
        setIsCartOpen(false);
        triggerToast('Order placed successfully.');
      }, 1800);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not complete your order.');
    }
  };

  const handleToggleWishlist = async (product: Product, e?: MouseEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    const exists = wishlist.includes(product.id);
    if (currentUser.role === 'guest') {
      setWishlist((previous) =>
        exists ? previous.filter((id) => id !== product.id) : [...previous, product.id]
      );
      if (!exists) await trackUserActivity(product, 'WISHLIST');
    } else {
      try {
        const saved = exists
          ? await api.removeWishlistItem(product.id)
          : await api.addWishlistItem(product.id);
        setWishlist(saved.map((item) => item.id));
        if (!exists) await refreshRecommendations();
        if (currentUser.role === 'admin') await refreshAdminData();
      } catch (error) {
        triggerToast(error instanceof Error ? error.message : 'Could not update your wishlist.');
        return;
      }
    }
    triggerToast(
      exists ? `Removed "${product.name}" from your wishlist.` : `Saved "${product.name}" to your wishlist.`
    );
  };

  const handleLogout = () => {
    const previousRole = currentUser.role;
    setAccessToken(null);
    setCurrentUser({ name: 'Guest User', email: '', role: 'guest' });
    setCart([]);
    setWishlist([]);
    setActivityLog([]);
    setActiveView('store');
    if (previousRole === 'customer' || previousRole === 'admin') setAuthMode(previousRole);
    setAuthTab('login');
    setAuthForm({ name: '', email: '', password: '' });
    setShowAuthPassword(false);
    setShowAuthModal(true);
    void refreshRecommendations().catch((error: Error) => triggerToast(error.message));
    triggerToast('You have been signed out.');
  };

  const handleSwitchRole = (role: 'guest' | 'customer' | 'admin') => {
    if (role === 'guest') {
      if (currentUser.role !== 'guest') handleLogout();
      triggerToast('Browsing as a guest.');
      return;
    }
    if (role === currentUser.role) {
      if (role === 'admin') setActiveView('admin');
      return;
    }
    setAuthMode(role);
    setAuthTab('login');
    setShowAuthModal(true);
    triggerToast('Sign in with your account to continue.');
  };

  const handleAuthSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const response =
        authTab === 'login'
          ? await api.login(authForm.email, authForm.password)
          : await api.register(authForm.name, authForm.email, authForm.password);
      if (response.user.role !== authMode) {
        throw new Error(
          authMode === 'admin'
            ? 'This is not an administrator account. Use Customer Login instead.'
            : 'Administrator accounts must use Admin Login.'
        );
      }
      const guestCart = currentUser.role === 'guest' && authMode === 'customer' ? cart : [];
      const guestWishlist = currentUser.role === 'guest' && authMode === 'customer' ? wishlist : [];
      setAccessToken(response.accessToken);
      setCurrentUser(response.user);
      setActiveView(response.user.role === 'admin' ? 'admin' : 'store');
      setShowAuthModal(false);
      setAuthForm({ name: '', email: '', password: '' });
      const transferErrors: string[] = [];
      for (const item of guestCart) {
        try {
          await api.addCartItem(item.product.id, item.quantity);
        } catch (error) {
          transferErrors.push(error instanceof Error ? error.message : 'Could not move a cart item.');
        }
      }
      for (const productId of guestWishlist) {
        try {
          await api.addWishlistItem(productId);
        } catch (error) {
          transferErrors.push(error instanceof Error ? error.message : 'Could not move a wishlist item.');
        }
      }
      const [savedCart, savedWishlist, feed] = await Promise.all([
        api.cart(),
        api.wishlist(),
        api.recommendations(),
      ]);
      setCart(savedCart);
      setWishlist(savedWishlist.map((product) => product.id));
      setAiRecommendations(feed);
      if (response.user.role === 'admin') await refreshAdminData();
      triggerToast(transferErrors[0] || `Welcome, ${response.user.name}!`);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Sign in failed.');
    }
  };

  // Filtered Product Catalog
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  // Admin: Add New Product
  const handleAddProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const tagsArray = newProductForm.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    try {
      const created = await api.addProduct({
        name: newProductForm.name.trim(),
        category: newProductForm.category,
        price: Number(newProductForm.price),
        description: newProductForm.description.trim(),
        tags: tagsArray.length > 0 ? tagsArray : [newProductForm.category.toLowerCase(), 'new'],
        image: newProductForm.image.trim(),
      });
      setProducts((previous) => [created, ...previous]);
      setAdminAnalytics((previous) => ({ ...previous, productCount: previous.productCount + 1 }));
      await Promise.all([refreshRecommendations(), refreshAdminData()]);
      setNewProductForm({
        name: '',
        category: 'Electronics',
        price: '',
        description: '',
        tags: '',
        image: '',
      });
      triggerToast(`Added "${created.name}" to the catalog.`);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not add this product.');
    }
  };

  // Admin: Delete Product
  const handleDeleteProduct = async (id: number) => {
    try {
      await api.deleteProduct(id);
      setProducts((previous) => previous.filter((product) => product.id !== id));
      setCart((previous) => previous.filter((item) => item.product.id !== id));
      setWishlist((previous) => previous.filter((wishlistId) => wishlistId !== id));
      setAdminAnalytics((previous) => ({ ...previous, productCount: Math.max(0, previous.productCount - 1) }));
      await Promise.all([refreshRecommendations(), refreshAdminData()]);
      triggerToast('Product removed from the catalog.');
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : 'Could not delete this product.');
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const isCustomerPortal = currentUser.role === 'customer' && activeView === 'store';

  return (
    <div
      className={`min-h-screen font-sans flex flex-col ${
        activeView === 'admin'
          ? 'bg-slate-100 text-slate-900'
          : isCustomerPortal
            ? 'bg-indigo-50/40 text-slate-900'
            : 'bg-slate-50 text-slate-900'
      }`}
    >
      {DEMO_MODE && (
        <div role="status" className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Demo mode: data stays in this browser. Do not use real passwords; no real payment is processed.
        </div>
      )}

      {/* Toast Notification */}
      {toastNotification && (
        <div className="fixed bottom-5 right-5 z-[70] flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 animate-bounce">
          <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-sm font-medium">{toastNotification}</span>
        </div>
      )}

      {activeView === 'admin' ? (
        <div className="bg-slate-950 text-slate-300 text-xs py-2 px-4 border-b border-amber-500/30">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span className="font-bold tracking-widest text-amber-300">SECURE ADMIN PORTAL</span>
              <span className="hidden sm:inline text-slate-500">|</span>
              <span className="hidden sm:inline">Management workspace</span>
            </div>
            <span className="text-slate-400">Signed in as {currentUser.name}</span>
          </div>
        </div>
      ) : currentUser.role === 'customer' ? null : (
        <div
          className="border-b border-indigo-900 bg-indigo-950 px-4 py-1.5 text-xs text-indigo-100"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-2">
              <span className="hidden text-indigo-300 md:inline">Browse / account:</span>
              <button
                onClick={() => handleSwitchRole('guest')}
                className={`px-2 py-0.5 rounded transition ${
                  currentUser.role === 'guest'
                    ? 'bg-white text-indigo-950 font-semibold'
                    : 'hover:bg-indigo-900 text-indigo-200'
                }`}
              >
                Guest
              </button>
              <button
                onClick={() => handleSwitchRole('customer')}
                className="rounded px-2 py-0.5 text-indigo-200 transition hover:bg-indigo-900"
              >
                Customer login
              </button>
              <button
                onClick={() => handleSwitchRole('admin')}
                className={`px-2 py-0.5 rounded transition ${
                  currentUser.role === 'admin'
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'hover:bg-indigo-900 text-indigo-200'
                }`}
              >
                {currentUser.role === 'admin' ? 'Admin mode' : 'Admin login'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Sticky Header / Navbar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-md border-b ${
          activeView === 'admin'
            ? 'bg-slate-950/95 border-slate-800 shadow-lg shadow-slate-950/10'
            : isCustomerPortal
              ? 'bg-white/95 border-indigo-100 shadow-sm'
              : 'bg-white/95 border-slate-200 shadow-sm'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <div
            onClick={() => setActiveView('store')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${
                activeView === 'admin'
                  ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-950/40'
                  : isCustomerPortal
                    ? 'bg-gradient-to-br from-indigo-600 to-violet-600 shadow-indigo-300'
                  : 'bg-gradient-to-br from-indigo-600 to-violet-600 shadow-indigo-200'
              }`}
            >
              {activeView === 'admin' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <ShoppingBag className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-xl font-bold tracking-tight ${
                    activeView === 'admin' ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  ShopAI
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                    activeView === 'admin'
                      ? 'bg-amber-400/10 text-amber-300 border-amber-400/30'
                      : isCustomerPortal
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-indigo-50 text-indigo-600 border-indigo-100'
                  }`}
                >
                  {activeView === 'admin' ? 'Admin' : isCustomerPortal ? 'Customer' : 'ML v2.4'}
                </span>
              </div>
              <p
                className={`text-[11px] hidden sm:block ${
                  activeView === 'admin'
                    ? 'text-slate-400'
                    : isCustomerPortal
                      ? 'text-indigo-700'
                      : 'text-slate-500'
                }`}
              >
                {activeView === 'admin'
                  ? 'Catalog, activity & analytics'
                  : isCustomerPortal
                    ? 'Your personalized shopping space'
                  : 'Smart E-Commerce Recommendation Store'}
              </p>
            </div>
          </div>

          {/* Search Bar (Store View) */}
          {activeView === 'store' ? (
            <div className="flex-1 max-w-xl relative hidden md:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, categories, or AI tags (e.g., running, wireless, smart)..."
                className="w-full pl-10 pr-4 py-2 bg-slate-100 border border-transparent focus:bg-white focus:border-indigo-500 rounded-xl text-sm transition outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 text-amber-200 border border-amber-400/20 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-amber-400" /> Administrator workspace
              </span>
            </div>
          )}

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* AI Insights Drawer Button */}
            <button
              onClick={() => setShowAiDrawer(true)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition border ${
                activeView === 'admin'
                  ? 'bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 border-amber-400/20'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200/70'
              }`}
              title="Inspect Real-Time AI Recommendation Weights"
            >
              <Sparkles
                className={`w-4 h-4 ${
                  activeView === 'admin' ? 'text-amber-300' : 'text-indigo-600'
                }`}
              />
              <span className="hidden lg:inline">AI Insights</span>
              <span
                className={`text-white text-[10px] px-1.5 py-0.2 rounded-full ${
                  activeView === 'admin' ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
              >
                {aiRecommendations.totalSignals}
              </span>
            </button>

            {currentUser.role === 'admin' && (
              <button
                onClick={() => setActiveView(activeView === 'admin' ? 'store' : 'admin')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeView === 'admin'
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {activeView === 'admin' ? 'Back to Store' : 'Admin Portal'}
              </button>
            )}

            {activeView === 'store' && (
              <>
                {/* Wishlist Button */}
                <button
                  onClick={() => setIsWishlistOpen(true)}
                  className="relative p-2.5 rounded-xl hover:bg-slate-100 text-slate-700 transition"
                  aria-label="Wishlist"
                >
                  <Heart className="w-5 h-5" />
                  {wishlist.length > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {wishlist.length}
                    </span>
                  )}
                </button>

                {/* Cart Button */}
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="relative p-2.5 rounded-xl hover:bg-slate-100 text-slate-700 transition"
                  aria-label="Shopping Cart"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {cartCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </button>
              </>
            )}

            {/* User Auth Button */}
            <button
              onClick={() =>
                currentUser.role === 'guest' ? setShowAuthModal(true) : handleLogout()
              }
              className={`flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border text-sm font-medium transition ${
                activeView === 'admin'
                  ? 'border-slate-700 hover:border-amber-400/50 bg-slate-900 text-slate-200'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
              }`}
              title={currentUser.role === 'guest' ? 'Sign in or create an account' : 'Sign out'}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  activeView === 'admin'
                    ? 'bg-slate-800 text-amber-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {currentUser.role === 'guest' ? <User className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
              </div>
              <span className="hidden xl:inline max-w-[110px] truncate">
                {currentUser.role === 'guest' ? 'Sign in' : currentUser.name}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        {activeView === 'store' && (
          <div className="px-4 pb-3 md:hidden">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products or AI tags..."
                className="w-full pl-9 pr-4 py-2 bg-slate-100 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        )}
      </header>

      {/* ======================================================================== */}
      {/* VIEW 1: E-COMMERCE STOREFRONT & AI RECOMMENDATION ENGINE                   */}
      {/* ======================================================================== */}
      {activeView === 'store' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
          {/* Hero / AI Personalization Banner */}
          <section
            className={`relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 lg:p-10 shadow-xl ${
              isCustomerPortal
                ? 'bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950'
                : 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900'
            }`}
          >
            <div className="absolute -right-10 -top-20 w-64 h-64 rounded-full bg-indigo-400/10 blur-3xl" />
            <div className="relative z-10 max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {isCustomerPortal
                    ? 'CUSTOMER DASHBOARD · PERSONALIZED FOR YOU'
                    : DEMO_MODE
                      ? 'Browser Demo Recommendation Engine'
                      : 'Real-Time Hybrid Recommendation Engine'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {isCustomerPortal ? (
                  <>
                    Welcome back,{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-cyan-300">
                      {currentUser.name}
                    </span>
                  </>
                ) : DEMO_MODE ? (
                  <>
                    Browse the sample catalog, save items, and see recommendations update from
                    your activity. Demo data stays in this browser.
                  </>
                ) : (
                  <>
                    Shopping Tailored to Your{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300">
                      Live Activity & Preferences
                    </span>
                  </>
                )}
              </h1>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                {isCustomerPortal ? (
                  <>
                    Your shopping dashboard brings together recommendations, saved items, and your
                    cart. Explore picks ranked for you by our{' '}
                    <strong className="text-white">AI recommendation engine</strong>.
                  </>
                ) : (
                  <>
                    Click any product, save to your wishlist, or add items to your cart. Watch our{' '}
                    <strong className="text-white">TF-IDF Cosine Similarity</strong> &{' '}
                    <strong className="text-white">Collaborative Filtering</strong> engine
                    dynamically re-rank your personalized feed below.
                  </>
                )}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setShowAiDrawer(true)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-950/50 transition flex items-center gap-2"
                >
                  <Cpu className="w-4 h-4" />
                  <span>Inspect Live AI Weights</span>
                </button>
                <div className="text-xs text-slate-300 bg-white/10 px-3.5 py-2.5 rounded-xl border border-white/10">
                  Active Interest Profile:{' '}
                  <span className="text-amber-300 font-semibold">
                    {aiRecommendations.topCategories.length > 0
                      ? aiRecommendations.topCategories.join(' & ')
                      : 'Exploring All Categories'}
                  </span>
                </div>
              </div>
            </div>

            {/* Decorative Abstract Grid */}
            <div className="hidden lg:flex absolute right-8 top-1/2 -translate-y-1/2 flex-col gap-3 w-72 bg-white/5 backdrop-blur-md border border-white/10 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-indigo-200 font-semibold">
                <span>LIVE VECTOR SIGNALS</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Active
                </span>
              </div>
              <div className="space-y-2">
                {aiRecommendations.topTags.map((tag, idx) => (
                  <div key={tag} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-200 capitalize">#{tag}</span>
                      <span className="text-indigo-300 font-mono">Rank #{idx + 1}</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-400 to-cyan-400 rounded-full transition-all duration-500"
                        style={{ width: `${100 - idx * 15}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {isCustomerPortal && (
            <section
              aria-label="Customer dashboard summary"
              className="grid grid-cols-2 gap-4 xl:grid-cols-4"
            >
              {[
                {
                  label: 'AI picks for you',
                  value: aiRecommendations.items.length,
                  icon: Sparkles,
                  tone: 'bg-indigo-100 text-indigo-700',
                },
                {
                  label: 'Items in cart',
                  value: cartCount,
                  icon: ShoppingCart,
                  tone: 'bg-cyan-100 text-cyan-700',
                },
                {
                  label: 'Saved for later',
                  value: wishlist.length,
                  icon: Heart,
                  tone: 'bg-rose-100 text-rose-700',
                },
                {
                  label: 'Activity signals',
                  value: aiRecommendations.totalSignals,
                  icon: Activity,
                  tone: 'bg-amber-100 text-amber-700',
                },
              ].map(({ label, value, icon: Icon, tone }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-indigo-100 bg-white p-4 sm:p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs sm:text-sm font-semibold text-slate-500">{label}</span>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
                </div>
              ))}
            </section>
          )}

          {isCustomerPortal && (
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 sm:p-6">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                      <BarChart3 className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-bold text-slate-900">Your Shopping Insights</h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Built from your {aiRecommendations.totalSignals} tracked interactions
                      </p>
                    </div>
                  </div>
                  <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    LIVE
                  </span>
                </div>

                {aiRecommendations.topTags.length > 0 ? (
                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <div>
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Top categories
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {aiRecommendations.topCategories.map((category) => (
                          <span
                            key={category}
                            className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                          >
                            {category}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Interest signals
                      </p>
                      {aiRecommendations.topTags.slice(0, 4).map((tag, index) => (
                        <div key={tag}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="capitalize text-slate-700">#{tag}</span>
                            <span className="font-mono text-indigo-600">#{index + 1}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                              style={{ width: `${100 - index * 18}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                    Browse products or save an item to build your personal interest profile.
                  </div>
                )}

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recent activity
                  </p>
                  {activityLog.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {activityLog.slice(0, 4).map((activity) => (
                        <div
                          key={activity.id}
                          className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                        >
                          <Activity className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          <span className="shrink-0 font-semibold text-slate-700">
                            {activity.action}
                          </span>
                          <span className="truncate text-slate-500">{activity.productName}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Your product views, wishlist saves, and cart activity will appear here.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                    <Layers className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-bold text-slate-900">Quick Access</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Your shopping tools</p>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  <button
                    onClick={() => setShowAiDrawer(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span className="flex items-center gap-3">
                      <Sparkles className="h-4 w-4 text-indigo-600" />
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">AI insights</span>
                        <span className="block text-[11px] text-slate-500">See why items match</span>
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-indigo-600" />
                  </button>
                  <button
                    onClick={() => setIsWishlistOpen(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-rose-100 bg-rose-50/70 p-3 text-left transition hover:border-rose-300 hover:bg-rose-50"
                  >
                    <span className="flex items-center gap-3">
                      <Heart className="h-4 w-4 text-rose-600" />
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">Wishlist</span>
                        <span className="block text-[11px] text-slate-500">
                          {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-rose-600" />
                  </button>
                  <button
                    onClick={() => setIsCartOpen(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-cyan-100 bg-cyan-50/70 p-3 text-left transition hover:border-cyan-300 hover:bg-cyan-50"
                  >
                    <span className="flex items-center gap-3">
                      <ShoppingCart className="h-4 w-4 text-cyan-700" />
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">Shopping cart</span>
                        <span className="block text-[11px] text-slate-500">
                          {cartCount} {cartCount === 1 ? 'item' : 'items'} ready
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-cyan-700" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================== */}
          {/* PERSONALIZED "RECOMMENDED FOR YOU" AI SECTION                        */}
          {/* ==================================================================== */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    Recommended For You
                  </h2>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Live AI Ranked
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  {currentUser.role === 'guest' ? (
                    <>Sign in to personalize recommendations for <span className="font-medium text-slate-700">{currentUser.name}</span>.</>
                  ) : (
                    <>
                      Personalized for <span className="font-medium text-slate-700">{currentUser.name}</span> based on{' '}
                      {aiRecommendations.totalSignals} tracked interactions
                    </>
                  )}
                </p>
              </div>
              <button
                onClick={() => setShowAiDrawer(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 self-start sm:self-auto"
              >
                <span>How does this work?</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {aiRecommendations.items.map(({ product, confidence, reason }) => {
                const isWished = wishlist.includes(product.id);
                return (
                  <div
                    key={`rec-${product.id}`}
                    onClick={() => handleInspectProduct(product)}
                    className="group bg-white rounded-2xl border-2 border-indigo-100 hover:border-indigo-400 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col cursor-pointer relative"
                  >
                    {/* AI Confidence Match Badge */}
                    <div className="absolute top-3 left-3 z-10 flex items-center gap-1 bg-slate-900/90 backdrop-blur-sm text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>
                        {aiRecommendations.totalSignals > 0 ? `${confidence}% AI Match` : 'Popular Pick'}
                      </span>
                    </div>

                    {/* Wishlist Heart */}
                    <button
                      onClick={(e) => handleToggleWishlist(product, e)}
                      className={`absolute top-3 right-3 z-10 p-2 rounded-full backdrop-blur-sm transition ${
                        isWished
                          ? 'bg-rose-500 text-white shadow-md'
                          : 'bg-white/80 text-slate-600 hover:bg-white hover:text-rose-500'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
                    </button>

                    {/* Image */}
                    <div className="h-44 overflow-hidden bg-slate-100">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    {/* Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                          {product.category}
                        </span>
                        <h3 className="font-bold text-slate-900 text-base line-clamp-1 mt-0.5 group-hover:text-indigo-600 transition">
                          {product.name}
                        </h3>
                        {/* Explainable AI Reason Pill */}
                        <p className="mt-1.5 text-[11px] text-slate-600 bg-indigo-50/80 border border-indigo-100 px-2 py-1 rounded-md flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="line-clamp-1">{reason}</span>
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="text-lg font-extrabold text-slate-900">
                            ${product.price.toFixed(2)}
                          </span>
                          <div className="flex items-center gap-1 text-xs text-amber-500">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            <span className="font-semibold text-slate-700">{product.rating}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleAddToCart(product, e)}
                          className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ==================================================================== */}
          {/* FULL PRODUCT CATALOG WITH CATEGORY FILTERS & SEARCH                  */}
          {/* ==================================================================== */}
          <section className="space-y-5 pt-4 border-t border-slate-200">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  Explore Product Catalog
                </h2>
                <p className="text-sm text-slate-500">
                  Showing {filteredProducts.length} of {products.length} indexed products
                </p>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0 mr-1" />
                {CATEGORIES.map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                      selectedCategory === category
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <Search className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-lg font-bold text-slate-800">No matching products found</h3>
                <p className="text-sm text-slate-500">
                  Try clearing your search query or switching to another category.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredProducts.map((product) => {
                  const isWished = wishlist.includes(product.id);
                  return (
                    <div
                      key={product.id}
                      onClick={() => handleInspectProduct(product)}
                      className="group bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-sm hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col cursor-pointer relative"
                    >
                      {/* Wishlist Toggle */}
                      <button
                        onClick={(e) => handleToggleWishlist(product, e)}
                        className={`absolute top-3 right-3 z-10 p-2 rounded-full backdrop-blur-sm transition ${
                          isWished
                            ? 'bg-rose-500 text-white shadow'
                            : 'bg-white/85 text-slate-600 hover:bg-white hover:text-rose-500'
                        }`}
                        title="Save to Wishlist (Boosts AI Affinity)"
                      >
                        <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
                      </button>

                      {/* Product Image */}
                      <div className="h-48 overflow-hidden bg-slate-100 relative">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-700">
                          {product.category}
                        </div>
                      </div>

                      {/* Details */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-bold text-slate-900 text-base line-clamp-1 group-hover:text-indigo-600 transition">
                              {product.name}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                            {product.description}
                          </p>
                          {/* Feature Tags for TF-IDF */}
                          <div className="flex flex-wrap gap-1 mt-2.5">
                            {(product.tags || []).slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <span className="text-lg font-extrabold text-slate-900">
                              ${product.price.toFixed(2)}
                            </span>
                            <div className="flex items-center gap-1 text-xs text-slate-500">
                              <Star className="w-3.5 h-3.5 text-amber-400 fill-current" />
                              <span className="font-semibold text-slate-700">{product.rating}</span>
                              <span>({product.reviews})</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInspectProduct(product);
                              }}
                              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
                              title="View AI Similarity & Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => handleAddToCart(product, e)}
                              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold transition flex items-center gap-1.5"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      ) : (
        /* ====================================================================== */
        /* VIEW 2: ADMIN DASHBOARD (CATALOG MANAGEMENT + LIVE AI TELEMETRY)       */
        /* ====================================================================== */
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-6 sm:p-8 text-white shadow-xl border border-slate-800">
            <div className="absolute -right-10 -top-20 w-64 h-64 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-300">
                    Management Console
                  </span>
                  <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Admin Control Center
                  </h1>
                  <p className="mt-2 text-sm text-slate-300 max-w-2xl">
                    Manage the product catalog, monitor customer activity, and review store analytics.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Admin session active
              </div>
            </div>
          </section>

          {/* Top KPI Analytics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Indexed Catalog</span>
                <Package className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{adminAnalytics.productCount || products.length}</span>
                <span className="text-xs text-emerald-600 font-semibold">TF-IDF Vectorized</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Tracked User Events</span>
                <Activity className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{adminAnalytics.eventCount}</span>
                <span className="text-xs text-slate-500">Views, Carts & Wishes</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Completed Orders</span>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{adminAnalytics.orderCount}</span>
                <span className="text-xs text-slate-500">Saved in PostgreSQL</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Top Affinity Category</span>
                <TrendingUp className="w-4 h-4 text-violet-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-900">
                  {adminAnalytics.topCategory}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Add Product to Catalog & AI Index */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5 h-fit">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Plus className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-900">Add New Product</h2>
              </div>
              <p className="text-xs text-slate-500">
                New products are immediately tokenized by the TF-IDF engine and recommended to
                matching users.
              </p>

              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProductForm.name}
                    onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })}
                    placeholder="e.g., UltraBoost Carbon Running Shoes"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={newProductForm.category}
                      onChange={(e) =>
                        setNewProductForm({ ...newProductForm, category: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none bg-white"
                    >
                      {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Price (USD) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={newProductForm.price}
                      onChange={(e) =>
                        setNewProductForm({ ...newProductForm, price: e.target.value })
                      }
                      placeholder="99.99"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    AI Keywords / Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={newProductForm.tags}
                    onChange={(e) => setNewProductForm({ ...newProductForm, tags: e.target.value })}
                    placeholder="running, fitness, lightweight, sport"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={newProductForm.description}
                    onChange={(e) =>
                      setNewProductForm({ ...newProductForm, description: e.target.value })
                    }
                    placeholder="Product features used for Cosine Similarity matching..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={newProductForm.image}
                    onChange={(e) => setNewProductForm({ ...newProductForm, image: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add & Index Product</span>
                </button>
              </form>
            </div>

            {/* Middle & Right Columns: Live User Activity Telemetry & Catalog Table */}
            <div className="lg:col-span-2 space-y-6">
              {/* Live Activity Log Stream */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-600" />
                    <h2 className="text-lg font-bold text-slate-900">
                      Real-Time User Activity Tracking Log
                    </h2>
                  </div>
                  <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-semibold border border-emerald-200">
                    Live Stream
                  </span>
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
                  {activityLog.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            log.action === 'PURCHASE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.action === 'CART'
                              ? 'bg-indigo-100 text-indigo-800'
                              : log.action === 'WISHLIST'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.action} (+{log.weight}w)
                        </span>
                        <div>
                          <span className="font-semibold text-slate-900">{log.user}</span>{' '}
                          <span className="text-slate-500">interacted with</span>{' '}
                          <span className="font-semibold text-indigo-600">{log.productName}</span>
                        </div>
                      </div>
                      <span className="text-slate-400 shrink-0">{log.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Product Inventory Management Table */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Catalog Inventory ({products.length} Items)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Product</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Price</th>
                        <th className="py-2.5 px-3">AI Feature Tags</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-medium text-slate-900 flex items-center gap-2.5">
                            <img
                              src={p.image}
                              alt={p.name}
                              className="w-9 h-9 rounded-lg object-cover shrink-0"
                            />
                            <span className="line-clamp-1">{p.name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600">{p.category}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            ${p.price.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {(p.tags || []).slice(0, 3).map((t) => (
                                <span
                                  key={t}
                                  className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleDeleteProduct(p.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                              title="Delete Product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ======================================================================== */}
      {/* PRODUCT DETAIL MODAL (WITH CONTENT-BASED & COLLABORATIVE AI ENGINES)     */}
      {/* ======================================================================== */}
      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl border border-slate-200 my-8"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600">
                <Sparkles className="w-4 h-4" />
                <span>AI Product Analysis & Similarity Engine</span>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-500 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-8 max-h-[82vh] overflow-y-auto">
              {/* Primary Product Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="h-64 sm:h-72 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  <img
                    src={selectedProduct.image}
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-4">
                  <div className="inline-block px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold uppercase">
                    {selectedProduct.category}
                  </div>
                  <h2 className="text-2xl font-extrabold text-slate-900">{selectedProduct.name}</h2>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-black text-indigo-600">
                      ${selectedProduct.price.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-1 text-sm text-amber-500 bg-amber-50 px-2.5 py-0.5 rounded-lg">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="font-bold text-slate-800">{selectedProduct.rating}</span>
                      <span className="text-slate-500 text-xs">
                        ({selectedProduct.reviews} reviews)
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {selectedProduct.description}
                  </p>

                  {/* TF-IDF Keywords */}
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1.5">
                      Extracted TF-IDF Vector Tokens:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedProduct.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg font-medium"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <button
                      onClick={() => handleAddToCart(selectedProduct)}
                      className="flex-1 py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md transition flex items-center justify-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Cart</span>
                    </button>
                    <button
                      onClick={() => handleToggleWishlist(selectedProduct)}
                      className={`p-3 rounded-xl border font-semibold transition ${
                        wishlist.includes(selectedProduct.id)
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Heart
                        className={`w-5 h-5 ${
                          wishlist.includes(selectedProduct.id) ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* AI Technique 1: Content-Based Filtering (Cosine Similarity) */}
              <div className="pt-6 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <h3 className="font-bold text-slate-900 text-base">
                      Similar Products (Content-Based Cosine Similarity)
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500 hidden sm:inline">
                    Matched via TF-IDF attribute vectors
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {similarProducts.map(({ product, similarity }) => (
                    <div
                      key={product.id}
                      onClick={() => handleInspectProduct(product)}
                      className="p-3 rounded-2xl border border-slate-200 hover:border-indigo-400 bg-slate-50/60 hover:bg-white transition cursor-pointer flex gap-3 items-center"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-16 h-16 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="inline-block text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded mb-1">
                          {similarity}% Match
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 truncate">
                          {product.name}
                        </h4>
                        <p className="text-xs font-extrabold text-slate-700 mt-0.5">
                          ${product.price.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Technique 2: Collaborative Filtering (Frequently Bought Together) */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-bold text-slate-900 text-base">
                      Frequently Bought Together (Collaborative Filtering)
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500 hidden sm:inline">
                    Co-occurrence matrix insights
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {frequentlyBoughtTogether.map((item) => (
                    <div
                      key={`fbt-${item.id}`}
                      className="p-3.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 flex items-center justify-between gap-3"
                    >
                      <div
                        onClick={() => handleInspectProduct(item)}
                        className="flex items-center gap-3 cursor-pointer min-w-0"
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-[10px] font-semibold text-emerald-700 uppercase">
                            Paired Bundle Item
                          </span>
                          <h4 className="text-sm font-bold text-slate-900 truncate">{item.name}</h4>
                          <span className="text-xs font-extrabold text-slate-800">
                            ${item.price.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleAddToCart(item)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 transition"
                      >
                        + Add Bundle
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* AI ENGINE EXPLAINABILITY & INSIGHTS SLIDE-OVER DRAWER                    */}
      {/* ======================================================================== */}
      {showAiDrawer && (
        <div
          onClick={() => setShowAiDrawer(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between overflow-y-auto"
          >
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900">AI Recommendation Engine</h2>
                    <p className="text-xs text-slate-500">Live Hybrid Model Telemetry</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAiDrawer(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Architecture Explanation */}
              <div className="bg-indigo-50/80 border border-indigo-100 p-4 rounded-2xl space-y-2 text-xs text-slate-700">
                <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-indigo-600" />
                  <span>How Recommendations Are Computed:</span>
                </div>
                <p>
                  1. <strong>Behavioral Weighting:</strong> Views (+1), Wishlist saves (+3), Cart
                  additions (+5), and Purchases (+8) build your live interest vector.
                </p>
                <p>
                  2. <strong>TF-IDF & Cosine Similarity:</strong> Product descriptions & tags are
                  compared against your interest profile to calculate match percentages.
                </p>
                <p>
                  3. <strong>Collaborative Filtering:</strong> Pairs items frequently purchased
                  together by similar user cohorts.
                </p>
              </div>

              {/* Live Tag Affinity Bars */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Top Extracted Feature Vectors
                </h3>
                {aiRecommendations.topTags.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Interact with products to generate feature vectors.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {aiRecommendations.topTags.map((tag, index) => (
                      <div key={tag} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-800">#{tag}</span>
                          <span className="text-indigo-600">Rank #{index + 1}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full"
                            style={{ width: `${Math.max(35, 95 - index * 18)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Session Signals */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Session Signals ({activityLog.length})
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {activityLog.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                    >
                      <div className="truncate pr-2">
                        <span className="font-bold text-indigo-600">[{item.action}]</span>{' '}
                        <span className="text-slate-800 font-medium">{item.productName}</span>
                      </div>
                      <span className="text-slate-400 text-[11px] shrink-0">{item.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <button
                onClick={() => setShowAiDrawer(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
              >
                Back to Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* SHOPPING CART DRAWER                                                     */}
      {/* ======================================================================== */}
      {isCartOpen && (
        <div
          onClick={() => setIsCartOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between"
          >
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-900">Your Cart ({cartCount})</h2>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {checkoutSuccess ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">Order Confirmed!</h3>
                  <p className="text-sm text-slate-500 max-w-xs">
                    Your purchase signals (+8 weight) have been sent to the AI Collaborative
                    Filtering model.
                  </p>
                </div>
              ) : cart.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto" />
                  <p className="text-slate-500 font-medium">Your shopping cart is empty.</p>
                </div>
              ) : (
                cart.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex gap-3.5 p-3 rounded-2xl border border-slate-100 bg-slate-50/70"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 truncate">{product.name}</h4>
                      <p className="text-xs text-indigo-600 font-semibold mt-0.5">
                        ${product.price.toFixed(2)}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => handleUpdateQuantity(product.id, -1)}
                          className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-xs"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold w-5 text-center">{quantity}</span>
                        <button
                          onClick={() => handleUpdateQuantity(product.id, 1)}
                          className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-xs"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={() => handleUpdateQuantity(product.id, -quantity)}
                      className="text-slate-400 hover:text-rose-500 self-start"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && !checkoutSuccess && (
              <div className="p-6 border-t border-slate-100 bg-slate-50 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="text-xl font-extrabold text-slate-900">
                    ${cartSubtotal.toFixed(2)}
                  </span>
                </div>
                <button
                  onClick={handleCheckout}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-lg transition"
                >
                  Complete Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* WISHLIST DRAWER                                                          */}
      {/* ======================================================================== */}
      {isWishlistOpen && (
        <div
          onClick={() => setIsWishlistOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between"
          >
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-500 fill-current" />
                <h2 className="text-lg font-bold text-slate-900">
                  Saved Wishlist ({wishlist.length})
                </h2>
              </div>
              <button
                onClick={() => setIsWishlistOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {wishlist.length === 0 ? (
                <div className="text-center py-16 space-y-2">
                  <Heart className="w-12 h-12 text-slate-300 mx-auto" />
                  <p className="text-slate-500 font-medium">No saved items yet.</p>
                </div>
              ) : (
                products
                  .filter((p) => wishlist.includes(p.id))
                  .map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-100 bg-slate-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 truncate">
                            {product.name}
                          </h4>
                          <p className="text-xs font-extrabold text-indigo-600">
                            ${product.price.toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            handleAddToCart(product);
                            setIsWishlistOpen(false);
                            setIsCartOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                        >
                          Move to Cart
                        </button>
                        <button
                          onClick={() => handleToggleWishlist(product)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* USER AUTHENTICATION MODAL                                                */}
      {/* ======================================================================== */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-[60] min-h-screen overflow-y-auto bg-slate-100 p-0 sm:p-5 lg:p-8"
        >
          <div className="flex min-h-screen items-center justify-center">
            <div className="grid min-h-screen w-full max-w-[1440px] grid-cols-1 overflow-hidden bg-white shadow-2xl sm:min-h-[85vh] sm:rounded-[2rem] lg:grid-cols-2">
              <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-10 text-white lg:flex xl:p-14">
                <div className="absolute -left-24 -top-20 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
                <div className="absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-violet-400/20 blur-3xl" />
                <div className="relative flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-cyan-300 ring-1 ring-white/15">
                    <ShoppingBag className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-lg font-extrabold tracking-tight">ShopAI</p>
                    <p className="text-xs text-indigo-200">Personalized shopping</p>
                  </div>
                </div>

                <div className="relative mx-auto w-full max-w-lg py-10">
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
                    {authMode === 'admin' ? 'ShopAI administration' : 'A smarter way to shop'}
                  </p>
                  <h1 className="max-w-md text-4xl font-extrabold leading-tight xl:text-5xl">
                    {authMode === 'admin'
                      ? 'Manage your store with confidence.'
                      : 'Find the right products, faster.'}
                  </h1>
                  <p className="mt-4 max-w-md text-sm leading-6 text-indigo-100/80">
                    {authMode === 'admin'
                      ? 'Access your catalog, customer activity, and store analytics from one secure workspace.'
                      : 'Your interests help ShopAI surface products and recommendations that feel made for you.'}
                  </p>

                  <div className="relative mt-9 rounded-3xl border border-white/15 bg-white/[0.08] p-5 shadow-2xl backdrop-blur-xl">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold">Your ShopAI dashboard</p>
                        <p className="mt-1 text-xs text-indigo-100/70">A visual snapshot of your store</p>
                      </div>
                      <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                        LIVE
                      </span>
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      {[
                        { icon: Sparkles, title: 'AI Picks', color: 'text-cyan-300' },
                        { icon: Heart, title: 'Wishlist', color: 'text-rose-300' },
                        { icon: ShoppingCart, title: 'Cart', color: 'text-amber-300' },
                      ].map(({ icon: Icon, title, color }) => (
                        <div
                          key={title}
                          className="rounded-2xl border border-white/10 bg-slate-950/30 p-3 text-center"
                        >
                          <Icon className={`mx-auto h-5 w-5 ${color}`} />
                          <p className="mt-2 text-[10px] font-semibold text-indigo-100">{title}</p>
                          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15" />
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/25 p-3">
                      <div className="mb-2 flex items-center justify-between text-[10px] text-indigo-100/80">
                        <span>Personalized match</span>
                        <span className="font-bold text-cyan-300">AI ranked</span>
                      </div>
                      <div className="space-y-2">
                        <div className="h-1.5 w-full rounded-full bg-white/10">
                          <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-400" />
                        </div>
                        <div className="h-1.5 w-3/4 rounded-full bg-white/10">
                          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="relative text-xs text-indigo-200/70">
                  {DEMO_MODE
                    ? 'Browser demo only. Do not use real account credentials.'
                    : 'Secure access for ShopAI customers and administrators.'}
                </p>
              </aside>

              <section className="relative flex min-h-screen flex-col justify-center px-6 py-8 sm:px-12 lg:min-h-0 lg:px-14 xl:px-20">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  aria-label="Close sign in"
                  className="absolute right-5 top-5 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:right-7 sm:top-7"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="mx-auto w-full max-w-lg space-y-7">
                  <div className="lg:hidden">
                    <div className="mb-8 flex items-center gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                        <ShoppingBag className="h-5 w-5" />
                      </span>
                      <span className="text-lg font-extrabold text-slate-900">ShopAI</span>
                    </div>
                  </div>

                  <div className="text-center">
                    <p className="text-3xl font-extrabold tracking-tight text-blue-600 sm:text-4xl">
                      {authTab === 'login' ? 'Welcome Back!' : 'Create your account'}
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      {authTab === 'login' ? 'Please sign in to continue to' : 'Get started with'}{' '}
                      <strong className="font-semibold text-slate-700">ShopAI</strong>
                    </p>
                  </div>

                  <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('customer');
                        setAuthTab('login');
                      }}
                      className={`rounded-lg py-2.5 text-sm font-bold transition ${
                        authMode === 'customer'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('admin');
                        setAuthTab('login');
                      }}
                      className={`rounded-lg py-2.5 text-sm font-bold transition ${
                        authMode === 'admin'
                          ? 'bg-white text-amber-700 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Admin
                    </button>
                  </div>

                  {DEMO_MODE && authMode === 'admin' && authTab === 'login' && (
                    <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
                      Demo admin: <strong>admin@shopai.demo</strong> / <strong>shopai-demo</strong>.
                      This browser-only demo is not secure for real accounts.
                    </p>
                  )}

                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-xl font-bold text-slate-800">
                        {authMode === 'admin'
                          ? 'Admin Sign In'
                          : authTab === 'login'
                            ? 'Sign In'
                            : 'Create Customer Account'}
                      </h2>
                      {authMode === 'customer' && (
                        <button
                          type="button"
                          onClick={() => setAuthTab(authTab === 'login' ? 'register' : 'login')}
                          className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                        >
                          {authTab === 'login' ? 'Create account' : 'Sign in instead'}
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleAuthSubmit} className="space-y-5">
                      {authTab === 'register' && (
                        <div>
                          <label htmlFor="auth-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Full Name
                          </label>
                          <input
                            id="auth-name"
                            type="text"
                            autoComplete="name"
                            required
                            value={authForm.name}
                            onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                            placeholder="Enter your name"
                            className="w-full rounded-full border border-slate-200 px-5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      )}

                      <div>
                        <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Email Address
                        </label>
                        <input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={authForm.email}
                          onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                          placeholder="Enter your email"
                          className="w-full rounded-full border border-slate-200 px-5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="auth-password"
                            type={showAuthPassword ? 'text' : 'password'}
                            autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                            required
                            value={authForm.password}
                            onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                            placeholder="Enter your password"
                            className="w-full rounded-full border border-slate-200 px-5 py-3 pr-12 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAuthPassword((visible) => !visible)}
                            aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          >
                            {showAuthPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-white shadow-md transition ${
                          authMode === 'admin'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        <LogIn className="h-4 w-4" />
                        <span>
                          {authTab === 'login'
                            ? authMode === 'admin'
                              ? 'Sign In to Admin'
                              : 'Sign In'
                            : 'Create Account'}
                        </span>
                      </button>
                    </form>

                    <p className="mt-6 text-center text-xs text-slate-400">
                      {authMode === 'admin'
                        ? 'Administrator access is restricted to authorized accounts.'
                        : 'Your account helps us personalize recommendations for you.'}
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 px-4 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-indigo-600" />
            <span className="font-bold text-slate-800">ShopAI</span>
            <span>• AI-Based E-Commerce Product Recommendation System</span>
          </div>
          <div>
            Information Technology Center • Sindh Agriculture University Tandojam
          </div>
        </div>
      </footer>
    </div>
  );
}