import unittest

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Activity, Product, User
from app.recommendations import collaborative_scores


class CollaborativeRecommendationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.session = Session(self.engine)

    def tearDown(self) -> None:
        self.session.close()
        self.engine.dispose()

    def add_user(self, name: str) -> User:
        user = User(
            name=name,
            email=f"{name.lower()}@example.com",
            hashed_password="test-hash",
            role="customer",
        )
        self.session.add(user)
        self.session.flush()
        return user

    def add_product(self, name: str) -> Product:
        product = Product(
            name=name,
            category="Electronics",
            price=10,
            rating=4,
            reviews=1,
            image="",
            description=name,
            tags=[name.lower()],
            bought_with=[],
        )
        self.session.add(product)
        self.session.flush()
        return product

    def add_view(self, user: User, product: Product) -> None:
        self.session.add(
            Activity(
                user_id=user.id,
                product_id=product.id,
                user_name=user.name,
                action="VIEW",
                product_name=product.name,
                category=product.category,
                weight=1,
            )
        )

    def test_similar_shopper_interactions_recommend_their_other_products(self) -> None:
        customer = self.add_user("Customer")
        similar_customer = self.add_user("Similar")
        shared_product = self.add_product("Shared")
        recommended_product = self.add_product("Recommended")
        self.add_view(customer, shared_product)
        self.add_view(similar_customer, shared_product)
        self.add_view(similar_customer, recommended_product)
        self.session.flush()

        scores = collaborative_scores(
            self.session,
            customer,
            [shared_product, recommended_product],
        )

        self.assertGreater(scores[1], 0)

    def test_unrelated_shoppers_do_not_produce_collaborative_scores(self) -> None:
        customer = self.add_user("Customer")
        unrelated_customer = self.add_user("Unrelated")
        first_product = self.add_product("First")
        second_product = self.add_product("Second")
        self.add_view(customer, first_product)
        self.add_view(unrelated_customer, second_product)
        self.session.flush()

        scores = collaborative_scores(
            self.session,
            customer,
            [first_product, second_product],
        )

        self.assertEqual(list(scores), [0, 0])


if __name__ == "__main__":
    unittest.main()
