"""
Modelos de base de datos SQLAlchemy
"""

from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from database import db

class Source(db.Model):
    """Modelo para fuentes de noticias"""
    __tablename__ = 'sources'
    
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False, unique=True)
    url = Column(String(500), nullable=False)
    rss_url = Column(String(500))
    active = Column(Boolean, default=True)
    scraping_interval = Column(Integer, default=300)  # segundos
    priority = Column(String(20), default='medium')  # high, medium, low
    last_scraped = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    articles = relationship("Article", back_populates="source")
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'url': self.url,
            'rss_url': self.rss_url,
            'active': self.active,
            'scraping_interval': self.scraping_interval,
            'priority': self.priority,
            'last_scraped': self.last_scraped.isoformat() + 'Z' if self.last_scraped else None,
            'created_at': self.created_at.isoformat() + 'Z',
            'updated_at': self.updated_at.isoformat() + 'Z'
        }

class Category(db.Model):
    """Modelo para categorías de noticias"""
    __tablename__ = 'categories'
    
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text)
    type = Column(String(20), default='thematic')  # thematic, geographic
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'type': self.type,
            'created_at': self.created_at.isoformat()
        }

class Article(db.Model):
    """Modelo para artículos de noticias"""
    __tablename__ = 'articles'
    
    id = Column(Integer, primary_key=True)
    title = Column(String(500), nullable=False)
    content = Column(Text)
    summary = Column(Text)
    url = Column(String(1000), nullable=False, unique=True)
    image_url = Column(String(1000))
    author = Column(String(200))
    published_at = Column(DateTime)
    scraped_at = Column(DateTime, default=datetime.utcnow)
    
    # Clasificación
    category = Column(String(100))
    geographic_scope = Column(String(50))  # internacional, nacional, regional, local
    importance_level = Column(Integer, default=5)  # 1-10
    
    # Metadatos
    word_count = Column(Integer)
    reading_time = Column(Integer)  # minutos estimados
    language = Column(String(10), default='es')
    
    # Relaciones
    source_id = Column(Integer, ForeignKey('sources.id'), nullable=False)
    source = relationship("Source", back_populates="articles")
    
    # Análisis de IA
    ai_analysis = relationship("AIAnalysis", back_populates="article", uselist=False)
    
    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'content': self.content,
            'summary': self.summary,
            'url': self.url,
            'image_url': self.image_url,
            'author': self.author,
            'published_at': self.published_at.isoformat() + 'Z' if self.published_at else None,
            'scraped_at': self.scraped_at.isoformat() + 'Z',
            'category': self.category,
            'geographic_scope': self.geographic_scope,
            'importance_level': self.importance_level,
            'word_count': self.word_count,
            'reading_time': self.reading_time,
            'language': self.language,
            'source': self.source.to_dict() if self.source else None
        }

class AIAnalysis(db.Model):
    """Modelo para análisis de IA de artículos"""
    __tablename__ = 'ai_analysis'
    
    id = Column(Integer, primary_key=True)
    article_id = Column(Integer, ForeignKey('articles.id'), nullable=False, unique=True)
    
    # Análisis de sentimientos
    sentiment_score = Column(Float)  # -1 a 1
    sentiment_label = Column(String(20))  # positive, negative, neutral
    sentiment_confidence = Column(Float)  # 0 a 1
    
    # Clasificación automática
    thematic_category = Column(String(100))
    geographic_scope = Column(String(50))
    
    # Análisis de contenido
    keywords = Column(JSON)  # Lista de palabras clave
    summary = Column(Text)  # Resumen generado por IA
    credibility_score = Column(Float)  # 0 a 1
    fake_news_score = Column(Float)  # 0 a 1 (probabilidad de ser fake news)
    
    # Análisis emocional
    emotions = Column(JSON)  # Diccionario de emociones detectadas
    
    # Análisis político
    political_bias = Column(String(20))  # left, right, center, neutral
    political_confidence = Column(Float)
    
    # Impacto social
    social_impact = Column(String(20))  # low, medium, high
    social_impact_reasons = Column(JSON)
    
    # Metadatos
    analysis_version = Column(String(20), default='1.0')
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    article = relationship("Article", back_populates="ai_analysis")
    
    def to_dict(self):
        return {
            'id': self.id,
            'article_id': self.article_id,
            'sentiment_score': self.sentiment_score,
            'sentiment_label': self.sentiment_label,
            'sentiment_confidence': self.sentiment_confidence,
            'thematic_category': self.thematic_category,
            'geographic_scope': self.geographic_scope,
            'keywords': self.keywords,
            'summary': self.summary,
            'credibility_score': self.credibility_score,
            'fake_news_score': self.fake_news_score,
            'emotions': self.emotions,
            'political_bias': self.political_bias,
            'political_confidence': self.political_confidence,
            'social_impact': self.social_impact,
            'social_impact_reasons': self.social_impact_reasons,
            'analysis_version': self.analysis_version,
            'created_at': self.created_at.isoformat() + 'Z',
            'updated_at': self.updated_at.isoformat() + 'Z'
        }

class Image(db.Model):
    """Modelo para gestión de imágenes"""
    __tablename__ = 'images'
    
    id = Column(Integer, primary_key=True)
    article_id = Column(Integer, ForeignKey('articles.id'), nullable=False)
    original_url = Column(String(1000), nullable=False)
    local_path = Column(String(500))
    filename = Column(String(200))
    file_size = Column(Integer)  # bytes
    width = Column(Integer)
    height = Column(Integer)
    format = Column(String(10))  # jpg, png, gif, etc.
    hash_md5 = Column(String(32))  # Para detectar duplicados
    
    # Thumbnails
    thumbnail_150 = Column(String(500))
    thumbnail_300 = Column(String(500))
    thumbnail_600 = Column(String(500))
    
    # Análisis de imagen
    description = Column(Text)  # Descripción generada por IA
    ocr_text = Column(Text)  # Texto extraído por OCR
    tags = Column(JSON)  # Tags generados por IA
    
    # Metadatos
    downloaded_at = Column(DateTime, default=datetime.utcnow)
    processed_at = Column(DateTime)
    
    def to_dict(self):
        return {
            'id': self.id,
            'article_id': self.article_id,
            'original_url': self.original_url,
            'local_path': self.local_path,
            'filename': self.filename,
            'file_size': self.file_size,
            'width': self.width,
            'height': self.height,
            'format': self.format,
            'hash_md5': self.hash_md5,
            'thumbnail_150': self.thumbnail_150,
            'thumbnail_300': self.thumbnail_300,
            'thumbnail_600': self.thumbnail_600,
            'description': self.description,
            'ocr_text': self.ocr_text,
            'tags': self.tags,
            'downloaded_at': self.downloaded_at.isoformat(),
            'processed_at': self.processed_at.isoformat() if self.processed_at else None
        }

class ScrapingJob(db.Model):
    """Modelo para trabajos de scraping programados"""
    __tablename__ = 'scraping_jobs'
    
    id = Column(Integer, primary_key=True)
    source_id = Column(Integer, ForeignKey('sources.id'), nullable=False)
    status = Column(String(20), default='pending')  # pending, running, completed, failed
    started_at = Column(DateTime)
    completed_at = Column(DateTime)
    articles_found = Column(Integer, default=0)
    articles_new = Column(Integer, default=0)
    articles_updated = Column(Integer, default=0)
    error_message = Column(Text)
    
    # Metadatos
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'source_id': self.source_id,
            'status': self.status,
            'started_at': self.started_at.isoformat() if self.started_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'articles_found': self.articles_found,
            'articles_new': self.articles_new,
            'articles_updated': self.articles_updated,
            'error_message': self.error_message,
            'created_at': self.created_at.isoformat()
        }

class UserPreference(db.Model):
    """Modelo para preferencias de usuario"""
    __tablename__ = 'user_preferences'
    
    id = Column(Integer, primary_key=True)
    user_id = Column(String(100), nullable=False)  # ID del usuario (puede ser session_id)
    
    # Preferencias de contenido
    preferred_categories = Column(JSON)  # Lista de categorías preferidas
    preferred_sources = Column(JSON)  # Lista de fuentes preferidas
    blocked_sources = Column(JSON)  # Fuentes bloqueadas
    blocked_keywords = Column(JSON)  # Palabras clave bloqueadas
    
    # Preferencias de visualización
    theme = Column(String(20), default='dark')  # dark, light
    language = Column(String(10), default='es')
    items_per_page = Column(Integer, default=20)
    
    # Preferencias de notificaciones
    email_notifications = Column(Boolean, default=False)
    push_notifications = Column(Boolean, default=True)
    notification_frequency = Column(String(20), default='daily')  # immediate, hourly, daily
    
    # Metadatos
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'preferred_categories': self.preferred_categories,
            'preferred_sources': self.preferred_sources,
            'blocked_sources': self.blocked_sources,
            'blocked_keywords': self.blocked_keywords,
            'theme': self.theme,
            'language': self.language,
            'items_per_page': self.items_per_page,
            'email_notifications': self.email_notifications,
            'push_notifications': self.push_notifications,
            'notification_frequency': self.notification_frequency,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat()
        }
