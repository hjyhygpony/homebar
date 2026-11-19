"""create flavor nodes and edges tables

Revision ID: 91430b533fd3
Revises: 8bac6ffc64be
Create Date: 2026-11-19 14:37:13.696775

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '91430b533fd3'
down_revision: Union[str, None] = '8bac6ffc64be'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('flavor_nodes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('name_zh', sa.String(length=255), nullable=True),
        sa.Column('category', sa.String(length=255), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name')
    )
    op.create_index(op.f('ix_flavor_nodes_category'), 'flavor_nodes', ['category'], unique=False)
    op.create_table('flavor_edges',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('source_id', sa.Integer(), nullable=False),
        sa.Column('target_id', sa.Integer(), nullable=False),
        sa.Column('strength', sa.Integer(), nullable=False),
        sa.Column('source_ref', sa.String(length=255), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['source_id'], ['flavor_nodes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['target_id'], ['flavor_nodes.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('source_id', 'target_id')
    )
    op.create_index(op.f('ix_flavor_edges_source_id'), 'flavor_edges', ['source_id'], unique=False)
    op.create_index(op.f('ix_flavor_edges_target_id'), 'flavor_edges', ['target_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_flavor_edges_target_id'), table_name='flavor_edges')
    op.drop_index(op.f('ix_flavor_edges_source_id'), table_name='flavor_edges')
    op.drop_table('flavor_edges')
    op.drop_index(op.f('ix_flavor_nodes_category'), table_name='flavor_nodes')
    op.drop_table('flavor_nodes')
