import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from .models import Activity, Order, OrderItem, Product, User
from .schemas import RecommendationFeed, RecommendationItem, SimilarProduct

ACTION_WEIGHTS = {"VIEW": 1, "WISHLIST": 3, "CART": 5, "PURCHASE": 8}


def product_text(product: Product) -> str:
    return " ".join(
        [product.category, product.name, product.description, *product.tags]
    )


def collaborative_scores(db: Session, user: User, products: list[Product]) -> np.ndarray:
    scores = np.zeros(len(products), dtype=float)
    if not products:
        return scores

    activity_rows = db.execute(
        select(Activity.user_id, Activity.product_id, Activity.weight).where(
            Activity.user_id.is_not(None),
            Activity.product_id.is_not(None),
        )
    ).all()
    purchase_rows = db.execute(
        select(Order.user_id, OrderItem.product_id, OrderItem.quantity)
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.product_id.is_not(None))
    ).all()

    interactions = [
        (user_id, product_id, weight)
        for user_id, product_id, weight in activity_rows
    ]
    interactions.extend(
        (user_id, product_id, quantity * ACTION_WEIGHTS["PURCHASE"])
        for user_id, product_id, quantity in purchase_rows
    )
    if not interactions:
        return scores

    interaction_frame = pd.DataFrame(
        interactions,
        columns=["user_id", "product_id", "weight"],
    )
    user_product_matrix = interaction_frame.pivot_table(
        index="user_id",
        columns="product_id",
        values="weight",
        aggfunc="sum",
        fill_value=0,
    )
    product_ids = [product.id for product in products]
    user_product_matrix = user_product_matrix.reindex(columns=product_ids, fill_value=0)
    if user.id not in user_product_matrix.index:
        return scores

    other_users = user_product_matrix.drop(index=user.id)
    if other_users.empty:
        return scores

    similarities = cosine_similarity(
        user_product_matrix.loc[[user.id]],
        other_users,
    ).ravel()
    similar_users = similarities > 0
    if not np.any(similar_users):
        return scores

    scores = np.average(
        other_users.iloc[np.flatnonzero(similar_users)].to_numpy(dtype=float),
        axis=0,
        weights=similarities[similar_users],
    )
    maximum = float(scores.max())
    return scores / maximum if maximum else np.zeros(len(products), dtype=float)


def build_recommendations(db: Session, user: User | None, limit: int = 4) -> RecommendationFeed:
    products = list(db.scalars(select(Product).order_by(Product.id)))
    if not products:
        return RecommendationFeed(items=[], topCategories=[], topTags=[], totalSignals=0)

    activities = (
        list(
            db.scalars(
                select(Activity)
                .where(Activity.user_id == user.id)
                .order_by(Activity.created_at.desc())
                .limit(200)
            )
        )
        if user
        else []
    )
    product_indexes = {product.id: index for index, product in enumerate(products)}
    category_weights: dict[str, int] = {}
    tag_weights: dict[str, int] = {}
    user_vector = np.zeros(len(products), dtype=float)

    for activity in activities:
        product_index = product_indexes.get(activity.product_id)
        if product_index is None:
            continue
        user_vector[product_index] += ACTION_WEIGHTS.get(activity.action, 1)
        category_weights[activity.category] = (
            category_weights.get(activity.category, 0) + activity.weight
        )
        product = products[product_index]
        for tag in product.tags:
            tag_weights[tag] = tag_weights.get(tag, 0) + activity.weight

    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        tfidf_matrix = vectorizer.fit_transform([product_text(product) for product in products])
    except ValueError:
        tfidf_matrix = None

    content_scores = np.zeros(len(products), dtype=float)
    if tfidf_matrix is not None and np.any(user_vector):
        profile = user_vector @ tfidf_matrix
        content_scores = cosine_similarity(profile.reshape(1, -1), tfidf_matrix).ravel()

    purchase_counts = np.zeros(len(products), dtype=float)
    purchase_rows = db.execute(
        select(OrderItem.product_id, OrderItem.quantity).where(OrderItem.product_id.is_not(None))
    ).all()
    for product_id, quantity in purchase_rows:
        product_index = product_indexes.get(product_id)
        if product_index is not None:
            purchase_counts[product_index] += quantity
    max_purchases = float(purchase_counts.max()) if purchase_counts.size else 0.0
    if max_purchases:
        purchase_counts /= max_purchases

    ratings = np.array([product.rating for product in products], dtype=float) / 5
    collaborative = collaborative_scores(db, user, products) if user else np.zeros(len(products))
    if np.any(collaborative):
        scores = (
            0.60 * content_scores
            + 0.20 * collaborative
            + 0.10 * purchase_counts
            + 0.10 * ratings
        )
    else:
        scores = 0.75 * content_scores + 0.15 * purchase_counts + 0.10 * ratings

    sorted_categories = sorted(category_weights.items(), key=lambda item: (-item[1], item[0]))
    sorted_tags = sorted(tag_weights.items(), key=lambda item: (-item[1], item[0]))
    top_categories = [category for category, _ in sorted_categories[:2]]
    top_tags = [tag for tag, _ in sorted_tags[:4]]

    ranked_indexes = np.argsort(-scores)
    recommendations: list[RecommendationItem] = []
    for product_index in ranked_indexes:
        product = products[int(product_index)]
        if len(recommendations) == limit:
            break
        reason = (
            "Popular with shoppers who have similar interests"
            if collaborative[product_index] > content_scores[product_index]
            and collaborative[product_index] > 0
            else (
                f"Matches your {product.category} interests"
                if category_weights.get(product.category)
                else "Popular with shoppers and highly rated"
            )
        )
        confidence = int(round(float(content_scores[product_index]) * 100))
        recommendations.append(
            RecommendationItem(product=product, confidence=confidence, reason=reason)
        )

    return RecommendationFeed(
        items=recommendations,
        topCategories=top_categories,
        topTags=top_tags,
        totalSignals=len(activities),
    )


def similar_products(db: Session, product: Product, limit: int = 3) -> list[SimilarProduct]:
    products = list(db.scalars(select(Product).order_by(Product.id)))
    candidates = [item for item in products if item.id != product.id]
    if not candidates:
        return []
    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        matrix = vectorizer.fit_transform([product_text(product), *(product_text(p) for p in candidates)])
    except ValueError:
        return []
    similarities = cosine_similarity(matrix[0:1], matrix[1:]).ravel()
    ranked = np.argsort(-similarities)[:limit]
    return [
        SimilarProduct(product=candidates[int(index)], similarity=int(round(float(similarities[index]) * 100)))
        for index in ranked
    ]


def frequently_bought_together(db: Session, product: Product, limit: int = 2) -> list[Product]:
    bought_together = aliased(OrderItem)
    paired_item = aliased(OrderItem)
    rows = db.execute(
        select(paired_item.product_id, func.sum(paired_item.quantity).label("quantity"))
        .join(bought_together, bought_together.order_id == paired_item.order_id)
        .where(
            bought_together.product_id == product.id,
            paired_item.product_id.is_not(None),
            paired_item.product_id != product.id,
        )
        .group_by(paired_item.product_id)
        .order_by(func.sum(paired_item.quantity).desc(), paired_item.product_id)
    ).all()
    product_ids = {item.id for item in db.scalars(select(Product))}
    counts: dict[int, int] = {}
    for product_id, quantity in rows:
        if product_id in product_ids:
            counts[product_id] = counts.get(product_id, 0) + quantity
    if counts:
        ranked_ids = sorted(counts, key=lambda item_id: (-counts[item_id], item_id))
        products_by_id = {item.id: item for item in db.scalars(select(Product))}
        return [products_by_id[item_id] for item_id in ranked_ids[:limit]]

    seeded = list(db.scalars(select(Product).where(Product.id.in_(product.bought_with))))
    if len(seeded) >= limit:
        return seeded[:limit]
    fallback = list(
        db.scalars(
            select(Product)
            .where(Product.id != product.id, Product.category != product.category)
            .order_by(Product.rating.desc(), Product.id)
            .limit(limit - len(seeded))
        )
    )
    return [*seeded, *fallback][:limit]
