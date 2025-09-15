"""
Configuración de base de datos SQLAlchemy
"""

from flask_sqlalchemy import SQLAlchemy
from flask import Flask

db = SQLAlchemy()

def init_db(app: Flask):
    """Inicializar base de datos"""
    db.init_app(app)
    
    with app.app_context():
        # Crear todas las tablas
        db.create_all()
        
        # Insertar datos iniciales si no existen
        from models import Source, Category
        _insert_initial_data()

def _insert_initial_data():
    """Insertar datos iniciales en la base de datos"""
    from models import Source, Category
    
    # Fuentes de noticias por defecto
    default_sources = [
        {
            'name': 'CNN',
            'url': 'https://www.cnn.com',
            'rss_url': 'http://rss.cnn.com/rss/edition.rss',
            'active': True,
            'scraping_interval': 300,  # 5 minutos
            'priority': 'high'
        },
        {
            'name': 'BBC News',
            'url': 'https://www.bbc.com/news',
            'rss_url': 'http://feeds.bbci.co.uk/news/rss.xml',
            'active': True,
            'scraping_interval': 300,
            'priority': 'high'
        },
        {
            'name': 'El País',
            'url': 'https://elpais.com',
            'rss_url': 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada',
            'active': True,
            'scraping_interval': 600,  # 10 minutos
            'priority': 'medium'
        },
        {
            'name': 'Reuters',
            'url': 'https://www.reuters.com',
            'rss_url': 'https://feeds.reuters.com/reuters/topNews',
            'active': False,  # Desactivado temporalmente por problemas de acceso
            'scraping_interval': 300,
            'priority': 'high'
        },
        {
            'name': 'Associated Press',
            'url': 'https://apnews.com',
            'rss_url': 'https://feeds.apnews.com/rss/ap/topnews',
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        {
            'name': 'The Guardian',
            'url': 'https://www.theguardian.com',
            'rss_url': 'https://www.theguardian.com/world/rss',
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        {
            'name': 'NPR',
            'url': 'https://www.npr.org',
            'rss_url': 'https://feeds.npr.org/1001/rss.xml',
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        {
            'name': 'Al Jazeera',
            'url': 'https://www.aljazeera.com',
            'rss_url': 'https://www.aljazeera.com/xml/rss/all.xml',
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        # Fuentes de noticias peruanas - Solo scraping directo por problemas RSS
        {
            'name': 'El Comercio',
            'url': 'https://elcomercio.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': True,
            'scraping_interval': 600,
            'priority': 'high'
        },
        {
            'name': 'La República',
            'url': 'https://larepublica.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': True,
            'scraping_interval': 600,
            'priority': 'high'
        },
        {
            'name': 'Perú21',
            'url': 'https://peru21.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        {
            'name': 'Gestión',
            'url': 'https://gestion.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': True,
            'scraping_interval': 600,
            'priority': 'medium'
        },
        {
            'name': 'RPP Noticias',
            'url': 'https://rpp.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': True,
            'scraping_interval': 600,
            'priority': 'high'
        },
        {
            'name': 'América Televisión',
            'url': 'https://www.americatv.com.pe',
            'rss_url': None,  # Desactivado por problemas de formato XML
            'active': False,  # Desactivado temporalmente por problemas SSL
            'scraping_interval': 600,
            'priority': 'medium'
        },
        # Fuentes locales de Juliaca, Puno
        {
            'name': 'Diario Sin Fronteras',
            'url': 'https://diariosinfronteras.com.pe',
            'rss_url': None,  # Scraping directo
            'active': True,
            'scraping_interval': 300,  # 5 minutos - más frecuente para noticias locales
            'priority': 'high'
        },
        {
            'name': 'Diario Correo',
            'url': 'https://diariocorreo.pe',
            'rss_url': None,  # Scraping directo
            'active': True,
            'scraping_interval': 300,  # 5 minutos - más frecuente para noticias locales
            'priority': 'high'
        }
    ]
    
    # Insertar fuentes si no existen
    for source_data in default_sources:
        existing_source = Source.query.filter_by(name=source_data['name']).first()
        if not existing_source:
            source = Source(**source_data)
            db.session.add(source)
    
    # Categorías temáticas
    categories = [
        {'name': 'Política', 'description': 'Noticias políticas y gubernamentales'},
        {'name': 'Deportes', 'description': 'Eventos deportivos y competiciones'},
        {'name': 'Espectáculos', 'description': 'Entretenimiento y cultura popular'},
        {'name': 'Arte y Cultura', 'description': 'Arte, literatura y expresiones culturales'},
        {'name': 'Tecnología', 'description': 'Innovación tecnológica y digital'},
        {'name': 'Ciencia', 'description': 'Investigación científica y descubrimientos'},
        {'name': 'Economía', 'description': 'Finanzas y economía global'},
        {'name': 'Salud', 'description': 'Medicina y bienestar'},
        {'name': 'Medio Ambiente', 'description': 'Ecología y sostenibilidad'},
        {'name': 'Educación', 'description': 'Sistema educativo y académico'},
        {'name': 'Crimen', 'description': 'Seguridad y justicia'},
        {'name': 'Sociedad', 'description': 'Temas sociales y comunitarios'}
    ]
    
    # Insertar categorías si no existen
    for cat_data in categories:
        existing_category = Category.query.filter_by(name=cat_data['name']).first()
        if not existing_category:
            category = Category(**cat_data)
            db.session.add(category)
    
    # Categorías geográficas
    geo_categories = [
        {'name': 'Internacional', 'description': 'Noticias de alcance mundial'},
        {'name': 'Nacional', 'description': 'Noticias del país'},
        {'name': 'Regional', 'description': 'Noticias regionales'},
        {'name': 'Local', 'description': 'Noticias locales'}
    ]
    
    for geo_data in geo_categories:
        existing_geo = Category.query.filter_by(name=geo_data['name']).first()
        if not existing_geo:
            geo_category = Category(**geo_data)
            db.session.add(geo_category)
    
    try:
        db.session.commit()
        print("Datos iniciales insertados correctamente")
    except Exception as e:
        db.session.rollback()
        print(f"Error insertando datos iniciales: {e}")
