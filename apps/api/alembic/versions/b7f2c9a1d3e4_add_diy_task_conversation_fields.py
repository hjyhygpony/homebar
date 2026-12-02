"""add diy task kind/conversation/parent fields

Revision ID: b7f2c9a1d3e4
Revises: 01e3e1b9b905
Create Date: 2026-12-02 20:50:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7f2c9a1d3e4'
down_revision: Union[str, None] = '01e3e1b9b905'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'diy_tasks',
        sa.Column(
            'kind',
            sa.Enum(
                'discuss', 'generate',
                name='diytaskkind', native_enum=False, length=16,
            ),
            nullable=False,
            server_default='generate',
        ),
    )
    op.add_column(
        'diy_tasks',
        sa.Column('conversation_id', sa.Integer(), nullable=True),
    )
    op.add_column(
        'diy_tasks',
        sa.Column('parent_task_id', sa.Integer(), nullable=True),
    )
    op.create_index(
        op.f('ix_diy_tasks_conversation_id'),
        'diy_tasks',
        ['conversation_id'],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_diy_tasks_conversation_id'), table_name='diy_tasks')
    op.drop_column('diy_tasks', 'parent_task_id')
    op.drop_column('diy_tasks', 'conversation_id')
    op.drop_column('diy_tasks', 'kind')
