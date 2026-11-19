"""create diy tasks table

Revision ID: 01e3e1b9b905
Revises: 985a90ad5c8e
Create Date: 2026-11-19 17:11:26.909236

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '01e3e1b9b905'
down_revision: Union[str, None] = '985a90ad5c8e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('diy_tasks',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('prompt', sa.Text(), nullable=False),
        sa.Column('center_node_id', sa.Integer(), nullable=True),
        sa.Column('status', sa.Enum('queued', 'running', 'done', 'failed', name='diy_task_status', native_enum=False, length=16), nullable=False),
        sa.Column('result_json', sa.Text(), nullable=True),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('cost_usd', sa.Float(), nullable=True),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('applied_cocktail_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['applied_cocktail_id'], ['cocktails.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['center_node_id'], ['flavor_nodes.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_diy_tasks_status'), 'diy_tasks', ['status'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_diy_tasks_status'), table_name='diy_tasks')
    op.drop_table('diy_tasks')
