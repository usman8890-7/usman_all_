"""add bot history hidden flag

Revision ID: 9c1f4d6a8b20
Revises: 7de658e4bcf1
Create Date: 2026-06-26 19:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9c1f4d6a8b20"
down_revision: Union[str, Sequence[str], None] = "7de658e4bcf1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("bots", sa.Column("hidden_from_history_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column("bots", "hidden_from_history_at")
