"""
Sistema Avanzado de Web Scraping de Noticias con IA
Backend principal con Flask
"""

import os
import logging
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit
from dotenv import load_dotenv

from database import init_db, db
from models import Article, Source, Category, AIAnalysis
from scraper import NewsScraper
from ai_analyzer import AIAnalyzer
from scheduler import ScrapingScheduler
from source_classification import SOURCE_CLASSIFICATION, classify_source, get_sources_by_scope

# Cargar variables de entorno
load_dotenv()

# Configuración de logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('logs/app.log'),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

# Crear aplicación Flask
app = Flask(__name__)
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv('DATABASE_URL', 'sqlite:///news_scraper.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Inicializar extensiones
CORS(app, origins=["http://localhost:3000"])
socketio = SocketIO(app, 
                   cors_allowed_origins=["http://localhost:3000"],
                   logger=True,
                   engineio_logger=True,
                   ping_timeout=60,
                   ping_interval=25)

# Inicializar base de datos
init_db(app)

# Inicializar componentes
scraper = NewsScraper()
ai_analyzer = AIAnalyzer()
scheduler = ScrapingScheduler()

# Función para inicializar el scheduler con contexto
def init_scheduler():
    """Inicializar el scheduler con contexto de aplicación"""
    with app.app_context():
        scheduler.start()

@app.route('/api/health', methods=['GET'])
def health_check():
    """Endpoint de salud del sistema"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.utcnow().isoformat(),
        'version': '1.0.0'
    })

@app.route('/api/articles', methods=['GET'])
def get_articles():
    """Obtener artículos con filtros"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        category = request.args.get('category')
        source = request.args.get('source')
        sentiment = request.args.get('sentiment')
        date_from = request.args.get('date_from')
        date_to = request.args.get('date_to')
        search = request.args.get('search')
        geographic_scope = request.args.get('geographic_scope')
        
        # Debug: Log received parameters
        logger.info(f"Received parameters: category={category}, source={source}, sentiment={sentiment}, geographic_scope={geographic_scope}, search={search}")
        
        query = Article.query
        
        # Aplicar filtros
        if category and category != '':
            query = query.filter(Article.category == category)
        if source and source != '':
            query = query.join(Source).filter(Source.name == source)
        if sentiment and sentiment != '':
            # Usar LEFT JOIN para incluir artículos sin análisis de IA
            query = query.outerjoin(AIAnalysis).filter(AIAnalysis.sentiment_label == sentiment)
        if date_from and date_from != '':
            query = query.filter(Article.published_at >= date_from)
        if date_to and date_to != '':
            query = query.filter(Article.published_at <= date_to)
        if search and search != '':
            query = query.filter(
                (Article.title.contains(search)) | 
                (Article.content.contains(search))
            )
        if geographic_scope and geographic_scope != '':
            query = query.filter(Article.geographic_scope == geographic_scope)
        
        # Filtro especial para "última hora"
        last_hour = request.args.get('last_hour')
        if last_hour and last_hour.lower() == 'true':
            from datetime import datetime, timedelta
            one_hour_ago = datetime.utcnow() - timedelta(hours=1)
            query = query.filter(Article.scraped_at >= one_hour_ago)
        
        # Ordenar por fecha de publicación (más recientes primero)
        # Si published_at es None, usar scraped_at como fallback
        from sqlalchemy import case
        query = query.order_by(
            case(
                (Article.published_at.isnot(None), Article.published_at),
                else_=Article.scraped_at
            ).desc()
        )
        
        # Paginación
        articles = query.paginate(
            page=page, 
            per_page=per_page, 
            error_out=False
        )
        
        # Debug: Log results
        logger.info(f"Query results: {articles.total} total articles, {len(articles.items)} in current page")
        
        return jsonify({
            'articles': [article.to_dict() for article in articles.items],
            'total': articles.total,
            'pages': articles.pages,
            'current_page': page,
            'per_page': per_page
        })
        
    except Exception as e:
        logger.error(f"Error getting articles: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/articles/<int:article_id>', methods=['GET'])
def get_article(article_id):
    """Obtener un artículo específico con análisis de IA"""
    try:
        article = Article.query.get_or_404(article_id)
        ai_analysis = AIAnalysis.query.filter_by(article_id=article_id).first()
        
        result = article.to_dict()
        if ai_analysis:
            result['ai_analysis'] = ai_analysis.to_dict()
            
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"Error getting article {article_id}: {str(e)}")
        return jsonify({'error': 'Article not found'}), 404

@app.route('/api/sources', methods=['GET'])
def get_sources():
    """Obtener fuentes de noticias configuradas"""
    try:
        sources = Source.query.all()
        return jsonify([source.to_dict() for source in sources])
        
    except Exception as e:
        logger.error(f"Error getting sources: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/sources/classified', methods=['GET'])
def get_classified_sources():
    """Obtener fuentes clasificadas por ámbito geográfico"""
    try:
        # Obtener todas las fuentes de la base de datos
        db_sources = Source.query.all()
        db_source_names = {source.name: source for source in db_sources}
        
        # Clasificar fuentes por ámbito
        classified_sources = {}
        
        for scope, data in SOURCE_CLASSIFICATION.items():
            classified_sources[scope] = {
                'description': data['description'],
                'sources': []
            }
            
            for source_name in data['sources']:
                if source_name in db_source_names:
                    source = db_source_names[source_name]
                    classified_sources[scope]['sources'].append({
                        'id': source.id,
                        'name': source.name,
                        'url': source.url,
                        'active': source.active,
                        'scraping_interval': source.scraping_interval,
                        'priority': source.priority,
                        'scope': scope
                    })
        
        return jsonify(classified_sources)
        
    except Exception as e:
        logger.error(f"Error getting classified sources: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/categories', methods=['GET'])
def get_categories():
    """Obtener categorías disponibles"""
    try:
        # Obtener categorías de la tabla Category
        categories = Category.query.all()
        category_list = [category.to_dict() for category in categories]
        
        # Si no hay categorías en la tabla, obtenerlas de los artículos
        if not category_list:
            from sqlalchemy import distinct
            article_categories = db.session.query(distinct(Article.category)).filter(Article.category.isnot(None)).all()
            category_list = [{'id': i+1, 'name': cat[0], 'type': 'auto'} for i, cat in enumerate(article_categories)]
        
        return jsonify(category_list)
        
    except Exception as e:
        logger.error(f"Error getting categories: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/geographic-scopes', methods=['GET'])
def get_geographic_scopes():
    """Obtener ámbitos geográficos disponibles"""
    try:
        from sqlalchemy import distinct
        scopes = db.session.query(distinct(Article.geographic_scope)).filter(Article.geographic_scope.isnot(None)).all()
        scope_list = [{'id': i+1, 'name': scope[0], 'type': 'geographic'} for i, scope in enumerate(scopes)]
        return jsonify(scope_list)
        
    except Exception as e:
        logger.error(f"Error getting geographic scopes: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/scraping/start', methods=['POST'])
def start_scraping():
    """Iniciar scraping manual"""
    try:
        data = request.get_json()
        sources = data.get('sources', [])
        
        # Si no se especifican fuentes, usar todas las activas
        if not sources:
            sources = [source.name for source in Source.query.filter_by(active=True).all()]
        
        # Ejecutar scraping en background
        scraper.scrape_sources(sources)
        
        return jsonify({
            'message': 'Scraping started successfully',
            'sources': sources
        })
        
    except Exception as e:
        logger.error(f"Error starting scraping: {str(e)}")
        return jsonify({'error': 'Failed to start scraping'}), 500

@app.route('/api/scraping/sources/update', methods=['POST'])
def update_source_config():
    """Actualizar configuración de fuentes"""
    try:
        data = request.get_json()
        source_name = data.get('source_name')
        config = data.get('config', {})
        
        source = Source.query.filter_by(name=source_name).first()
        if not source:
            return jsonify({'error': 'Source not found'}), 404
        
        # Actualizar configuración
        if 'scraping_interval' in config:
            source.scraping_interval = config['scraping_interval']
        if 'active' in config:
            source.active = config['active']
        if 'priority' in config:
            source.priority = config['priority']
        
        db.session.commit()
        
        return jsonify({
            'message': 'Source configuration updated successfully',
            'source': source.to_dict()
        })
        
    except Exception as e:
        logger.error(f"Error updating source config: {str(e)}")
        return jsonify({'error': 'Failed to update source configuration'}), 500

@app.route('/api/scraping/status', methods=['GET'])
def get_scraping_status():
    """Obtener estado del scraping"""
    try:
        status = scheduler.get_status()
        return jsonify(status)
        
    except Exception as e:
        logger.error(f"Error getting scraping status: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/scheduler/start', methods=['POST'])
def start_scheduler():
    """Iniciar el scheduler de scraping"""
    try:
        if not scheduler.is_running:
            scheduler.start()
            logger.info("Scheduler iniciado manualmente")
            return jsonify({'message': 'Scheduler iniciado correctamente', 'status': 'started'})
        else:
            return jsonify({'message': 'Scheduler ya está ejecutándose', 'status': 'already_running'})
            
    except Exception as e:
        logger.error(f"Error starting scheduler: {str(e)}")
        return jsonify({'error': 'Error interno del servidor'}), 500

@app.route('/api/scheduler/stop', methods=['POST'])
def stop_scheduler():
    """Detener el scheduler de scraping"""
    try:
        if scheduler.is_running:
            scheduler.stop()
            logger.info("Scheduler detenido manualmente")
            return jsonify({'message': 'Scheduler detenido correctamente', 'status': 'stopped'})
        else:
            return jsonify({'message': 'Scheduler ya está detenido', 'status': 'already_stopped'})
            
    except Exception as e:
        logger.error(f"Error stopping scheduler: {str(e)}")
        return jsonify({'error': 'Error interno del servidor'}), 500

@app.route('/api/analytics/trends', methods=['GET'])
def get_trends():
    """Obtener análisis de tendencias"""
    try:
        days = request.args.get('days', 7, type=int)
        trends = ai_analyzer.get_trend_analysis(days)
        return jsonify(trends)
        
    except Exception as e:
        logger.error(f"Error getting trends: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/analytics/sentiment', methods=['GET'])
def get_sentiment_analysis():
    """Obtener análisis de sentimientos agregado"""
    try:
        days = request.args.get('days', 7, type=int)
        sentiment_data = ai_analyzer.get_sentiment_analysis(days)
        return jsonify(sentiment_data)
        
    except Exception as e:
        logger.error(f"Error getting sentiment analysis: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/articles/<int:article_id>/analyze', methods=['POST'])
def analyze_article(article_id):
    """Analizar un artículo específico con IA"""
    try:
        article = Article.query.get_or_404(article_id)
        
        # Verificar si ya existe análisis
        existing_analysis = AIAnalysis.query.filter_by(article_id=article_id).first()
        if existing_analysis:
            return jsonify({
                'message': 'El artículo ya tiene análisis de IA',
                'analysis': existing_analysis.to_dict()
            })
        
        # Realizar análisis con IA
        logger.info(f"Iniciando análisis de IA para artículo {article_id}")
        analysis = ai_analyzer.analyze_article(article)
        
        if analysis:
            return jsonify({
                'message': 'Análisis completado exitosamente',
                'analysis': analysis.to_dict()
            })
        else:
            return jsonify({'error': 'No se pudo completar el análisis'}), 500
            
    except Exception as e:
        logger.error(f"Error analyzing article {article_id}: {str(e)}")
        return jsonify({'error': 'Error interno del servidor'}), 500

# WebSocket events
@socketio.on('connect')
def handle_connect():
    """Manejar conexión WebSocket"""
    logger.info('Client connected')
    emit('status', {'message': 'Connected to news scraper'})

@socketio.on('disconnect')
def handle_disconnect():
    """Manejar desconexión WebSocket"""
    logger.info('Client disconnected')

@socketio.on('subscribe_to_updates')
def handle_subscribe():
    """Suscribir cliente a actualizaciones en tiempo real"""
    logger.info('Client subscribed to updates')
    emit('subscribed', {'message': 'Subscribed to real-time updates'})

def broadcast_new_article(article_data):
    """Emitir nuevo artículo a todos los clientes conectados"""
    socketio.emit('new_article', article_data)

def broadcast_scraping_status(status):
    """Emitir estado del scraping"""
    socketio.emit('scraping_status', status)

if __name__ == '__main__':
    # Crear directorio de logs si no existe
    os.makedirs('logs', exist_ok=True)
    
    # Iniciar scheduler con contexto
    init_scheduler()
    
    # Ejecutar aplicación
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)
