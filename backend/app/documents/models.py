from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, Text

from app.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True)
    file_name = Column(Text, nullable=False)
    file_type = Column(Text, nullable=False)
    file_path = Column(Text, nullable=False)
    extracted_text = Column(Text)
    summary = Column(Text)
    analysis = Column(Text)
    status = Column(Text, default="completed")
    created_at = Column(DateTime, default=datetime.utcnow)
