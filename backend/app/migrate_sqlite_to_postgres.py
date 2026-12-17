import os
from pathlib import Path

from sqlalchemy import create_engine, func, insert, inspect, select, text
from sqlalchemy.engine import URL

from .models import Base


def main() -> None:
    target_url = os.environ.get("SHOPAI_POSTGRES_URL")
    if not target_url:
        raise RuntimeError("SHOPAI_POSTGRES_URL is not set.")

    source_path = Path(__file__).resolve().parents[1] / "shopai.db"
    target_engine = create_engine(target_url)
    source_engine = None
    try:
        existing_tables = set(inspect(target_engine).get_table_names())
        with target_engine.connect() as connection:
            populated_tables = [
                table.name
                for table in Base.metadata.sorted_tables
                if table.name in existing_tables
                and connection.scalar(select(func.count()).select_from(table)) > 0
            ]
        if populated_tables:
            raise RuntimeError(
                "The PostgreSQL database already has data; no SQLite records were copied. "
                "Choose a fresh PostgreSQL database before migrating."
            )

        Base.metadata.create_all(target_engine)
        copied_rows = 0
        if source_path.is_file():
            source_engine = create_engine(
                URL.create("sqlite", database=source_path.as_posix())
            )
            source_tables = set(inspect(source_engine).get_table_names())
            with source_engine.connect() as source, target_engine.begin() as target:
                for table in Base.metadata.sorted_tables:
                    if table.name not in source_tables:
                        continue
                    rows = source.execute(select(table)).mappings().all()
                    if rows:
                        target.execute(insert(table), [dict(row) for row in rows])
                        copied_rows += len(rows)

                for table in Base.metadata.sorted_tables:
                    if "id" not in table.c:
                        continue
                    max_id = target.scalar(select(func.max(table.c.id)))
                    if max_id is not None:
                        target.execute(
                            text(
                                "SELECT setval(pg_get_serial_sequence(:table_name, 'id'), "
                                ":max_id, true)"
                            ),
                            {
                                "table_name": f"public.{table.name}",
                                "max_id": max_id,
                            },
                        )

        print(f"SQLite records copied to PostgreSQL: {copied_rows}")
    finally:
        if source_engine is not None:
            source_engine.dispose()
        target_engine.dispose()


if __name__ == "__main__":
    main()
