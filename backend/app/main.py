import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, joinedload

from .database import Base, engine, get_db
from .models import (
    Activity,
    CartEntry,
    Order,
    OrderItem,
    Product,
    User,
    WishlistEntry,
)
from .recommendations import build_recommendations, frequently_bought_together, similar_products
from .schemas import (
    ActivityInput,
    ActivityOut,
    AnalyticsOut,
    AuthOut,
    CartItemInput,
    CartItemOut,
    CartQuantityInput,
    LoginInput,
    OrderItemOut,
    OrderOut,
    ProductInput,
    ProductOut,
    RecommendationFeed,
    RegisterInput,
    SimilarProduct,
    UserOut,
)
from .security import (
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    require_admin,
    verify_password,
)
from .seed import seed_database

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    if len(os.getenv("SECRET_KEY", "")) < 32:
        raise RuntimeError("Set SECRET_KEY in backend/.env to a random value of at least 32 characters.")
    Base.metadata.create_all(bind=engine)
    with Session(engine) as db:
        seed_database(db)
    yield


app = FastAPI(
    title="ShopAI Recommendation API",
    description="Authentication, product catalog, shopping, analytics and AI recommendations.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def record_activity(db: Session, user: User, product: Product, action: str) -> Activity:
    weights = {"VIEW": 1, "WISHLIST": 3, "CART": 5, "PURCHASE": 8}
    activity = Activity(
        user_id=user.id,
        product_id=product.id,
        user_name=user.name,
        action=action,
        product_name=product.name,
        category=product.category,
        weight=weights[action],
    )
    db.add(activity)
    return activity


def cart_response(db: Session, user: User) -> list[CartItemOut]:
    entries = db.scalars(
        select(CartEntry)
        .options(joinedload(CartEntry.product))
        .where(CartEntry.user_id == user.id)
        .order_by(CartEntry.id)
    )
    return [CartItemOut(product=entry.product, quantity=entry.quantity) for entry in entries]


@app.get("/api/health")
def health(db: DbSession) -> dict[str, str]:
    db.execute(select(1))
    return {"status": "ok", "database": "connected"}


@app.post("/api/auth/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterInput, db: DbSession) -> AuthOut:
    email = str(payload.email).lower()
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
    user = User(
        name=payload.name.strip(),
        email=email,
        hashed_password=hash_password(payload.password),
        role="customer",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(accessToken=create_access_token(user), user=user)


@app.post("/api/auth/login", response_model=AuthOut)
def login(payload: LoginInput, db: DbSession) -> AuthOut:
    user = db.scalar(select(User).where(User.email == str(payload.email).lower()))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email or password is incorrect.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return AuthOut(accessToken=create_access_token(user), user=user)


@app.get("/api/auth/me", response_model=UserOut)
def current_account(user: CurrentUser) -> User:
    return user


@app.get("/api/products", response_model=list[ProductOut])
def list_products(
    db: DbSession,
    category: str | None = None,
    search: str | None = Query(default=None, max_length=100),
) -> list[Product]:
    query = select(Product)
    if category and category.lower() != "all":
        query = query.where(func.lower(Product.category) == category.lower())
    if search:
        pattern = f"%{search.strip()}%"
        query = query.where(
            Product.name.ilike(pattern)
            | Product.description.ilike(pattern)
            | Product.category.ilike(pattern)
        )
    return list(db.scalars(query.order_by(Product.id)))


@app.post("/api/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductInput, db: DbSession, _: AdminUser) -> Product:
    product = Product(
        **payload.model_dump(),
        rating=0,
        reviews=0,
        bought_with=[],
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@app.delete("/api/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: DbSession, _: AdminUser) -> None:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    db.execute(update(Activity).where(Activity.product_id == product_id).values(product_id=None))
    db.execute(update(OrderItem).where(OrderItem.product_id == product_id).values(product_id=None))
    db.execute(delete(CartEntry).where(CartEntry.product_id == product_id))
    db.execute(delete(WishlistEntry).where(WishlistEntry.product_id == product_id))
    db.delete(product)
    db.commit()


@app.post("/api/activities", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(payload: ActivityInput, db: DbSession, user: CurrentUser) -> Activity:
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    activity = record_activity(db, user, product, payload.action)
    db.commit()
    db.refresh(activity)
    return activity


@app.get("/api/recommendations", response_model=RecommendationFeed)
def get_recommendations(
    db: DbSession,
    user: OptionalUser,
    limit: int = Query(default=4, ge=1, le=20),
) -> RecommendationFeed:
    return build_recommendations(db, user, limit)


@app.get("/api/recommendations/{product_id}/similar", response_model=list[SimilarProduct])
def get_similar_products(product_id: int, db: DbSession) -> list[SimilarProduct]:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return similar_products(db, product)


@app.get("/api/recommendations/{product_id}/bundles", response_model=list[ProductOut])
def get_product_bundles(product_id: int, db: DbSession) -> list[Product]:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return frequently_bought_together(db, product)


@app.get("/api/cart", response_model=list[CartItemOut])
def get_cart(db: DbSession, user: CurrentUser) -> list[CartItemOut]:
    return cart_response(db, user)


@app.post("/api/cart/items", response_model=list[CartItemOut])
def add_cart_item(payload: CartItemInput, db: DbSession, user: CurrentUser) -> list[CartItemOut]:
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    entry = db.scalar(
        select(CartEntry).where(
            CartEntry.user_id == user.id,
            CartEntry.product_id == product.id,
        )
    )
    if entry is None:
        entry = CartEntry(user_id=user.id, product_id=product.id, quantity=payload.quantity)
        db.add(entry)
    else:
        entry.quantity = min(99, entry.quantity + payload.quantity)
    record_activity(db, user, product, "CART")
    db.commit()
    return cart_response(db, user)


@app.put("/api/cart/items/{product_id}", response_model=list[CartItemOut])
def update_cart_item(
    product_id: int,
    payload: CartQuantityInput,
    db: DbSession,
    user: CurrentUser,
) -> list[CartItemOut]:
    entry = db.scalar(
        select(CartEntry).where(CartEntry.user_id == user.id, CartEntry.product_id == product_id)
    )
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")
    if payload.quantity == 0:
        db.delete(entry)
    else:
        entry.quantity = payload.quantity
    db.commit()
    return cart_response(db, user)


@app.get("/api/wishlist", response_model=list[ProductOut])
def get_wishlist(db: DbSession, user: CurrentUser) -> list[Product]:
    entries = db.scalars(
        select(WishlistEntry)
        .options(joinedload(WishlistEntry.product))
        .where(WishlistEntry.user_id == user.id)
        .order_by(WishlistEntry.id)
    )
    return [entry.product for entry in entries]


@app.post("/api/wishlist/{product_id}", response_model=list[ProductOut])
def add_wishlist_item(product_id: int, db: DbSession, user: CurrentUser) -> list[Product]:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    existing = db.scalar(
        select(WishlistEntry.id).where(
            WishlistEntry.user_id == user.id,
            WishlistEntry.product_id == product_id,
        )
    )
    if existing is None:
        db.add(WishlistEntry(user_id=user.id, product_id=product_id))
        record_activity(db, user, product, "WISHLIST")
        db.commit()
    return get_wishlist(db, user)


@app.delete("/api/wishlist/{product_id}", response_model=list[ProductOut])
def remove_wishlist_item(product_id: int, db: DbSession, user: CurrentUser) -> list[Product]:
    entry = db.scalar(
        select(WishlistEntry).where(
            WishlistEntry.user_id == user.id,
            WishlistEntry.product_id == product_id,
        )
    )
    if entry is not None:
        db.delete(entry)
        db.commit()
    return get_wishlist(db, user)


@app.post("/api/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(db: DbSession, user: CurrentUser) -> Order:
    entries = list(
        db.scalars(
            select(CartEntry)
            .options(joinedload(CartEntry.product))
            .where(CartEntry.user_id == user.id)
            .with_for_update(of=CartEntry)
        )
    )
    if not entries:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty.")
    order = Order(
        user_id=user.id,
        total=sum(entry.product.price * entry.quantity for entry in entries),
    )
    for entry in entries:
        order.items.append(
            OrderItem(
                product_id=entry.product_id,
                product_name=entry.product.name,
                price=entry.product.price,
                quantity=entry.quantity,
            )
        )
        record_activity(db, user, entry.product, "PURCHASE")
    db.add(order)
    for entry in entries:
        db.delete(entry)
    db.commit()
    db.refresh(order)
    return order


@app.get("/api/admin/activities", response_model=list[ActivityOut])
def get_admin_activities(
    db: DbSession,
    _: AdminUser,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[Activity]:
    return list(
        db.scalars(select(Activity).order_by(Activity.created_at.desc(), Activity.id.desc()).limit(limit))
    )


@app.get("/api/admin/analytics", response_model=AnalyticsOut)
def get_analytics(db: DbSession, _: AdminUser) -> AnalyticsOut:
    category = db.execute(
        select(Activity.category, func.sum(Activity.weight).label("weight"))
        .group_by(Activity.category)
        .order_by(func.sum(Activity.weight).desc(), Activity.category)
        .limit(1)
    ).first()
    return AnalyticsOut(
        productCount=db.scalar(select(func.count(Product.id))) or 0,
        eventCount=db.scalar(select(func.count(Activity.id))) or 0,
        orderCount=db.scalar(select(func.count(Order.id))) or 0,
        topCategory=category[0] if category else "No activity yet",
    )


@app.get("/api/admin/orders", response_model=list[OrderOut])
def get_admin_orders(
    db: DbSession,
    _: AdminUser,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[Order]:
    return list(
        db.scalars(
            select(Order).options(joinedload(Order.items)).order_by(Order.created_at.desc()).limit(limit)
        ).unique()
    )
