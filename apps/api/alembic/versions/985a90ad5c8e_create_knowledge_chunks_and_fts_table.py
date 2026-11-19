"""create knowledge chunks and fts table

Revision ID: 985a90ad5c8e
Revises: 91430b533fd3
Create Date: 2026-11-19 16:38:41.550708

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '985a90ad5c8e'
down_revision: Union[str, None] = '91430b533fd3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('knowledge_chunks',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('book', sa.String(length=255), nullable=False),
        sa.Column('chapter', sa.String(length=255), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('book', 'chapter', 'position')
    )
    op.create_index(op.f('ix_knowledge_chunks_book'), 'knowledge_chunks', ['book'], unique=False)
    op.create_index(op.f('ix_knowledge_chunks_chapter'), 'knowledge_chunks', ['chapter'], unique=False)

    op.execute("CREATE VIRTUAL TABLE knowledge_fts USING fts5(content, book, chapter, tokenize='porter unicode61')")
    op.execute("""
        CREATE TRIGGER knowledge_fts_ai AFTER INSERT ON knowledge_chunks BEGIN
          INSERT INTO knowledge_fts(rowid, content, book, chapter)
          VALUES (new.id, new.content, new.book, new.chapter);
        END
    """)
    op.execute("""
        CREATE TRIGGER knowledge_fts_ad AFTER DELETE ON knowledge_chunks BEGIN
          INSERT INTO knowledge_fts(knowledge_fts, rowid, content, book, chapter)
          VALUES ('delete', old.id, old.content, old.book, old.chapter);
        END
    """)
    op.execute("""
        CREATE TRIGGER knowledge_fts_au AFTER UPDATE ON knowledge_chunks BEGIN
          INSERT INTO knowledge_fts(knowledge_fts, rowid, content, book, chapter)
          VALUES ('delete', old.id, old.content, old.book, old.chapter);
          INSERT INTO knowledge_fts(rowid, content, book, chapter)
          VALUES (new.id, new.content, new.book, new.chapter);
        END
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS knowledge_fts_ai")
    op.execute("DROP TRIGGER IF EXISTS knowledge_fts_ad")
    op.execute("DROP TRIGGER IF EXISTS knowledge_fts_au")
    op.execute("DROP TABLE IF EXISTS knowledge_fts")
    op.drop_index(op.f('ix_knowledge_chunks_chapter'), table_name='knowledge_chunks')
    op.drop_index(op.f('ix_knowledge_chunks_book'), table_name='knowledge_chunks')
    op.drop_table('knowledge_chunks')
