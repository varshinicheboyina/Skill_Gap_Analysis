"""SQLite database operations for recommendation storage."""

import json
import sqlite3
from pathlib import Path
from typing import Any


BACKEND_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BACKEND_DIR / "skill_gap.db"


def get_connection() -> sqlite3.Connection:
    """Open a SQLite connection and enable row dictionaries."""
    try:
        connection = sqlite3.connect(DATABASE_PATH)
        connection.row_factory = sqlite3.Row
        return connection
    except sqlite3.Error as exc:
        raise RuntimeError(f"Could not open the recommendation database: {exc}") from exc


def create_table() -> None:
    """Create the recommendations table when it does not exist."""
    connection = None
    try:
        connection = get_connection()
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS recommendations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_role TEXT NOT NULL,
                missing_skills TEXT NOT NULL,
                recommendations TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.commit()
    except sqlite3.Error as exc:
        raise RuntimeError(f"Could not create the recommendations table: {exc}") from exc
    finally:
        if connection is not None:
            connection.close()


def save_recommendations(
    job_role: str,
    missing_skills: list[str],
    recommendations: Any,
) -> int:
    """Serialize and save a recommendation result."""
    try:
        if not isinstance(job_role, str) or not job_role.strip():
            raise ValueError("job_role cannot be empty")
        if not isinstance(missing_skills, list):
            raise ValueError("missing_skills must be a list")

        if hasattr(recommendations, "model_dump"):
            recommendation_data = recommendations.model_dump()
        elif isinstance(recommendations, dict):
            recommendation_data = recommendations
        elif isinstance(recommendations, list):
            recommendation_data = {"recommendations": recommendations}
        else:
            raise ValueError("recommendations must be a response object, dict, or list")

        def serialize_object(value: Any) -> Any:
            if hasattr(value, "model_dump"):
                return value.model_dump()
            raise TypeError(
                f"Object of type {type(value).__name__} is not JSON serializable"
            )

        missing_json = json.dumps(
            list(missing_skills),
            ensure_ascii=False,
            default=serialize_object,
        )
        recommendations_json = json.dumps(
            recommendation_data,
            ensure_ascii=False,
            default=serialize_object,
        )

        connection = get_connection()
        try:
            cursor = connection.execute(
                """
                INSERT INTO recommendations
                    (job_role, missing_skills, recommendations)
                VALUES (?, ?, ?)
                """,
                (job_role.strip(), missing_json, recommendations_json),
            )
            connection.commit()
            return int(cursor.lastrowid)
        finally:
            connection.close()
    except (sqlite3.Error, TypeError, ValueError) as exc:
        raise RuntimeError(f"Could not save recommendations: {exc}") from exc


def _deserialize_row(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a database row into Python values."""
    record = dict(row)
    record["missing_skills"] = json.loads(record["missing_skills"])
    record["recommendations"] = json.loads(record["recommendations"])
    return record


def get_recommendations(job_role: str | None = None) -> list[dict[str, Any]]:
    """Get saved recommendations, optionally filtered by job role."""
    connection = None
    try:
        connection = get_connection()
        if job_role is not None:
            rows = connection.execute(
                """
                SELECT id, job_role, missing_skills, recommendations, created_at
                FROM recommendations
                WHERE job_role = ?
                ORDER BY id DESC
                """,
                (job_role.strip(),),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT id, job_role, missing_skills, recommendations, created_at
                FROM recommendations
                ORDER BY id DESC
                """,
            ).fetchall()
        return [_deserialize_row(row) for row in rows]
    except (sqlite3.Error, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Could not retrieve recommendations: {exc}") from exc
    finally:
        if connection is not None:
            connection.close()


def get_all_recommendations() -> list[dict[str, Any]]:
    """Get every saved recommendation record."""
    return get_recommendations()


# Initialize once when this module is imported.
create_table()
