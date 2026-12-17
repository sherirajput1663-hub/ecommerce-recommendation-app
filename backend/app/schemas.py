from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class ApiModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        from_attributes=True,
        populate_by_name=True,
    )


class RegisterInput(ApiModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginInput(ApiModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ApiModel):
    id: int
    name: str
    email: EmailStr
    role: Literal["customer", "admin"]


class AuthOut(ApiModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProductInput(ApiModel):
    name: str = Field(min_length=1, max_length=180)
    category: str = Field(min_length=1, max_length=80)
    price: float = Field(gt=0, le=1_000_000)
    description: str = Field(default="", max_length=2000)
    tags: list[str] = Field(default_factory=list, max_length=30)
    image: str = Field(default="", max_length=1000)


class ProductOut(ApiModel):
    id: int
    name: str
    category: str
    price: float
    rating: float
    reviews: int
    image: str
    description: str
    tags: list[str]
    bought_with: list[int]


class CartItemInput(ApiModel):
    product_id: int
    quantity: int = Field(default=1, ge=1, le=99)


class CartQuantityInput(ApiModel):
    quantity: int = Field(ge=0, le=99)


class CartItemOut(ApiModel):
    product: ProductOut
    quantity: int


class ActivityInput(ApiModel):
    product_id: int
    action: Literal["VIEW", "WISHLIST", "CART"]


class ActivityOut(ApiModel):
    id: int
    user: str = Field(validation_alias="user_name")
    action: str
    product_id: int | None
    product_name: str
    category: str
    weight: int
    timestamp: datetime = Field(validation_alias="created_at")


class RecommendationItem(ApiModel):
    product: ProductOut
    confidence: int
    reason: str


class RecommendationFeed(ApiModel):
    items: list[RecommendationItem]
    top_categories: list[str]
    top_tags: list[str]
    total_signals: int


class SimilarProduct(ApiModel):
    product: ProductOut
    similarity: int


class OrderItemOut(ApiModel):
    product_id: int | None
    product_name: str
    price: float
    quantity: int


class OrderOut(ApiModel):
    id: int
    total: float
    created_at: datetime
    items: list[OrderItemOut]


class AnalyticsOut(ApiModel):
    product_count: int
    event_count: int
    order_count: int
    top_category: str

