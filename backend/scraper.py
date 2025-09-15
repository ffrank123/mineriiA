"""
Sistema de Web Scraping de Noticias
Soporte para múltiples fuentes y métodos de scraping
"""

import os
import time
import hashlib
import logging
import requests
import feedparser
from datetime import datetime, timedelta
from urllib.parse import urljoin, urlparse
from typing import List, Dict, Optional, Tuple
import newspaper
from bs4 import BeautifulSoup
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, WebDriverException

from database import db
from models import Article, Source, ScrapingJob
from source_classification import classify_source
from sqlalchemy import func

logger = logging.getLogger(__name__)

class NewsScraper:
    """Clase principal para scraping de noticias"""
    
    def __init__(self):
        self.session = requests.Session()
        # Configurar SSL para evitar problemas de certificados
        self.session.verify = False
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        
        self.user_agents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:89.0) Gecko/20100101 Firefox/89.0'
        ]
        self.current_user_agent = 0
        self.request_timeout = int(os.getenv('REQUEST_TIMEOUT', 30))
        self.max_articles_per_source = int(os.getenv('MAX_ARTICLES_PER_SOURCE', 50))
        
    def rotate_user_agent(self):
        """Rotar user agent para evitar bloqueos"""
        self.current_user_agent = (self.current_user_agent + 1) % len(self.user_agents)
        self.session.headers.update({'User-Agent': self.user_agents[self.current_user_agent]})
    
    def _normalize_url(self, url: str) -> str:
        """Normalizar URL para evitar duplicados"""
        try:
            from urllib.parse import urlparse, urlunparse, parse_qs, urlencode
            
            # Parsear URL
            parsed = urlparse(url)
            
            # Remover parámetros de tracking comunes
            query_params = parse_qs(parsed.query)
            tracking_params = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'fbclid', 'gclid', 'timestamp', 't', 'v', 'version']
            
            filtered_params = {k: v for k, v in query_params.items() if k not in tracking_params}
            
            # Reconstruir URL
            new_query = urlencode(filtered_params, doseq=True) if filtered_params else ''
            normalized = urlunparse((
                parsed.scheme,
                parsed.netloc,
                parsed.path,
                parsed.params,
                new_query,
                ''  # Remover fragment
            ))
            
            return normalized
            
        except Exception as e:
            logger.warning(f"Error normalizando URL {url}: {str(e)}")
            return url

    def _is_duplicate_article(self, url: str, title: str) -> bool:
        """Verificar si un artículo ya existe usando URL normalizada y título"""
        try:
            normalized_url = self._normalize_url(url)
            
            # Buscar por URL normalizada
            existing_by_url = Article.query.filter_by(url=normalized_url).first()
            if existing_by_url:
                return True
            
            # Buscar por título similar (para casos donde la URL cambia pero el contenido es el mismo)
            if title and len(title) > 20:  # Solo para títulos significativos
                # Normalizar título para comparación
                normalized_title = title.lower().strip()
                # Buscar títulos similares (mismo contenido, diferente URL)
                similar_articles = Article.query.filter(
                    func.lower(Article.title).like(f'%{normalized_title[:50]}%')
                ).all()
                
                for article in similar_articles:
                    if self._titles_are_similar(normalized_title, article.title.lower()):
                        return True
            
            return False
            
        except Exception as e:
            logger.warning(f"Error verificando duplicados: {str(e)}")
            return False

    def _titles_are_similar(self, title1: str, title2: str, threshold: float = 0.8) -> bool:
        """Verificar si dos títulos son similares usando similitud de texto"""
        try:
            from difflib import SequenceMatcher
            similarity = SequenceMatcher(None, title1, title2).ratio()
            return similarity >= threshold
        except:
            return False
    
    def scrape_sources(self, source_names: List[str] = None) -> Dict[str, int]:
        """Scraping de múltiples fuentes"""
        results = {}
        
        # Obtener fuentes activas
        if source_names:
            sources = Source.query.filter(Source.name.in_(source_names), Source.active == True).all()
        else:
            sources = Source.query.filter(Source.active == True).all()
        
        for source in sources:
            try:
                logger.info(f"Iniciando scraping de {source.name}")
                articles_count = self.scrape_source(source)
                results[source.name] = articles_count
                
                # Actualizar timestamp de último scraping
                source.last_scraped = datetime.utcnow()
                db.session.commit()
                
                # Pausa entre fuentes para evitar rate limiting
                time.sleep(2)
                
            except Exception as e:
                logger.error(f"Error scraping {source.name}: {str(e)}")
                results[source.name] = 0
        
        return results
    
    def scrape_source(self, source: Source) -> int:
        """Scraping de una fuente específica"""
        job = ScrapingJob(
            source_id=source.id,
            status='running',
            started_at=datetime.utcnow()
        )
        db.session.add(job)
        db.session.commit()
        
        articles_found = 0
        articles_new = 0
        
        try:
            # Rotar user agent
            self.rotate_user_agent()
            
            # Intentar scraping por RSS primero
            if source.rss_url:
                articles_found, articles_new = self._scrape_rss(source)
            
            # Si no hay RSS o pocos artículos, usar scraping directo
            if articles_found < 5:
                direct_articles = self._scrape_direct(source)
                articles_found += len(direct_articles)
                articles_new += self._save_articles(direct_articles, source)
            
            # Actualizar job
            job.status = 'completed'
            job.completed_at = datetime.utcnow()
            job.articles_found = articles_found
            job.articles_new = articles_new
            
        except Exception as e:
            logger.error(f"Error en scraping de {source.name}: {str(e)}")
            job.status = 'failed'
            job.error_message = str(e)
            job.completed_at = datetime.utcnow()
        
        db.session.commit()
        return articles_new
    
    def _scrape_rss(self, source: Source) -> Tuple[int, int]:
        """Scraping usando RSS feeds con reintentos"""
        max_retries = 3
        retry_delay = 2
        
        for attempt in range(max_retries):
            try:
                logger.info(f"Scraping RSS de {source.name}: {source.rss_url} (intento {attempt + 1})")
                
                # Parsear RSS feed
                feed = feedparser.parse(source.rss_url)
                
                if feed.bozo:
                    logger.warning(f"RSS feed de {source.name} tiene problemas: {feed.bozo_exception}")
                    if attempt < max_retries - 1:
                        time.sleep(retry_delay * (attempt + 1))
                        continue
                    return 0, 0
                
                if not feed.entries:
                    logger.warning(f"RSS feed de {source.name} no tiene entradas")
                    return 0, 0
                
                articles = []
                for entry in feed.entries[:self.max_articles_per_source]:
                    try:
                        article_data = self._extract_article_from_rss(entry, source)
                        if article_data:
                            articles.append(article_data)
                    except Exception as e:
                        logger.warning(f"Error procesando entrada RSS: {str(e)}")
                        continue
                
                articles_saved = self._save_articles(articles, source)
                return len(articles), articles_saved
                
            except Exception as e:
                error_msg = str(e)
                logger.error(f"Error scraping RSS de {source.name} (intento {attempt + 1}): {error_msg}")
                
                # Si es un error de conectividad, reintentar
                if any(keyword in error_msg.lower() for keyword in ['timeout', 'connection', 'network', 'dns']):
                    if attempt < max_retries - 1:
                        time.sleep(retry_delay * (attempt + 1))
                        continue
                
                # Si es un error 401/403, no reintentar
                if any(code in error_msg for code in ['401', '403', 'Forbidden']):
                    logger.warning(f"Acceso denegado a {source.name}, saltando reintentos")
                    return 0, 0
                
                if attempt < max_retries - 1:
                    time.sleep(retry_delay * (attempt + 1))
                    continue
        
        return 0, 0
    
    def _extract_article_from_rss(self, entry, source: Source) -> Optional[Dict]:
        """Extraer datos de artículo desde entrada RSS"""
        try:
            # Obtener URL del artículo
            article_url = entry.get('link', '')
            if not article_url:
                return None
            
            # Verificar si ya existe
            existing = Article.query.filter_by(url=article_url).first()
            if existing:
                return None
            
            # Extraer datos básicos
            title = entry.get('title', '').strip()
            summary = entry.get('summary', '').strip()
            
            # Limpiar HTML del summary
            if summary:
                soup = BeautifulSoup(summary, 'html.parser')
                summary = soup.get_text().strip()
            
            # Obtener fecha de publicación
            published_at = None
            if hasattr(entry, 'published_parsed') and entry.published_parsed:
                published_at = datetime(*entry.published_parsed[:6])
            elif hasattr(entry, 'updated_parsed') and entry.updated_parsed:
                published_at = datetime(*entry.updated_parsed[:6])
            
            # Obtener imagen
            image_url = None
            if hasattr(entry, 'media_content'):
                for media in entry.media_content:
                    if media.get('type', '').startswith('image/'):
                        image_url = media.get('url')
                        break
            
            if not image_url and hasattr(entry, 'enclosures'):
                for enclosure in entry.enclosures:
                    if enclosure.get('type', '').startswith('image/'):
                        image_url = enclosure.get('href')
                        break
            
            return {
                'title': title,
                'content': summary,
                'url': article_url,
                'image_url': image_url,
                'published_at': published_at,
                'source_id': source.id
            }
            
        except Exception as e:
            logger.warning(f"Error extrayendo artículo RSS: {str(e)}")
            return None
    
    def _scrape_direct(self, source: Source) -> List[Dict]:
        """Scraping directo de la página web"""
        articles = []
        
        try:
            logger.info(f"Scraping directo de {source.name}: {source.url}")
            
            # Intentar con newspaper3k primero
            try:
                articles = self._scrape_with_newspaper(source)
            except Exception as e:
                logger.warning(f"Newspaper3k falló para {source.name}: {str(e)}")
            
            # Si newspaper3k no funciona, usar Selenium
            if not articles:
                try:
                    articles = self._scrape_with_selenium(source)
                except Exception as e:
                    logger.warning(f"Selenium falló para {source.name}: {str(e)}")
            
            # Si Selenium no funciona, usar BeautifulSoup
            if not articles:
                try:
                    articles = self._scrape_with_beautifulsoup(source)
                except Exception as e:
                    logger.warning(f"BeautifulSoup falló para {source.name}: {str(e)}")
            
        except Exception as e:
            logger.error(f"Error en scraping directo de {source.name}: {str(e)}")
        
        return articles
    
    def _scrape_with_newspaper(self, source: Source) -> List[Dict]:
        """Scraping usando newspaper3k"""
        articles = []
        
        try:
            # Configurar newspaper
            config = newspaper.Config()
            config.browser_user_agent = self.user_agents[self.current_user_agent]
            config.request_timeout = self.request_timeout
            config.number_threads = 1
            
            # Crear objeto newspaper
            paper = newspaper.build(source.url, config=config)
            
            for article in paper.articles[:self.max_articles_per_source]:
                try:
                    # Verificar si ya existe
                    existing = Article.query.filter_by(url=article.url).first()
                    if existing:
                        continue
                    
                    # Descargar y parsear artículo
                    article.download()
                    article.parse()
                    
                    if article.title and article.text:
                        articles.append({
                            'title': article.title.strip(),
                            'content': article.text.strip(),
                            'url': article.url,
                            'image_url': article.top_image,
                            'author': ', '.join(article.authors) if article.authors else None,
                            'published_at': article.publish_date,
                            'source_id': source.id
                        })
                
                except Exception as e:
                    logger.warning(f"Error procesando artículo con newspaper: {str(e)}")
                    continue
        
        except Exception as e:
            logger.error(f"Error con newspaper3k: {str(e)}")
            raise
        
        return articles
    
    def _scrape_with_selenium(self, source: Source) -> List[Dict]:
        """Scraping usando Selenium para sitios JavaScript"""
        articles = []
        
        # Configurar Chrome options
        chrome_options = Options()
        chrome_options.add_argument('--headless')
        chrome_options.add_argument('--no-sandbox')
        chrome_options.add_argument('--disable-dev-shm-usage')
        chrome_options.add_argument(f'--user-agent={self.user_agents[self.current_user_agent]}')
        
        driver = None
        try:
            driver = webdriver.Chrome(options=chrome_options)
            driver.set_page_load_timeout(self.request_timeout)
            
            # Cargar página
            driver.get(source.url)
            
            # Esperar a que cargue el contenido
            WebDriverWait(driver, 10).until(
                EC.presence_of_element_located((By.TAG_NAME, "body"))
            )
            
            # Buscar enlaces de artículos (patrones comunes)
            article_selectors = [
                'a[href*="/article/"]',
                'a[href*="/news/"]',
                'a[href*="/story/"]',
                'a[href*="/noticia/"]',
                '.article-link',
                '.news-link',
                '.story-link'
            ]
            
            article_links = []
            for selector in article_selectors:
                try:
                    links = driver.find_elements(By.CSS_SELECTOR, selector)
                    article_links.extend([link.get_attribute('href') for link in links])
                except:
                    continue
            
            # Procesar enlaces encontrados
            for link in article_links[:self.max_articles_per_source]:
                try:
                    # Verificar si ya existe (con normalización de URL)
                    normalized_url = self._normalize_url(link)
                    existing = Article.query.filter_by(url=normalized_url).first()
                    if existing:
                        continue
                    
                    # Navegar al artículo
                    driver.get(link)
                    
                    # Extraer datos
                    title = driver.find_element(By.TAG_NAME, "h1").text.strip()
                    content_elements = driver.find_elements(By.CSS_SELECTOR, "p, div.article-content, div.story-content")
                    content = " ".join([elem.text for elem in content_elements]).strip()
                    
                    if title and content:
                        articles.append({
                            'title': title,
                            'content': content,
                            'url': link,
                            'source_id': source.id
                        })
                
                except Exception as e:
                    logger.warning(f"Error procesando artículo con Selenium: {str(e)}")
                    continue
        
        except Exception as e:
            logger.error(f"Error con Selenium: {str(e)}")
            raise
        
        finally:
            if driver:
                driver.quit()
        
        return articles
    
    def _scrape_with_beautifulsoup(self, source: Source) -> List[Dict]:
        """Scraping usando BeautifulSoup"""
        articles = []
        
        try:
            # Hacer request
            response = self.session.get(source.url, timeout=self.request_timeout)
            response.raise_for_status()
            
            # Parsear HTML
            soup = BeautifulSoup(response.content, 'html.parser')
            
            # Buscar enlaces de artículos
            article_links = []
            
            # Patrones comunes para enlaces de artículos
            link_patterns = [
                'a[href*="/article/"]',
                'a[href*="/news/"]',
                'a[href*="/story/"]',
                'a[href*="/noticia/"]'
            ]
            
            for pattern in link_patterns:
                links = soup.select(pattern)
                article_links.extend([link.get('href') for link in links])
            
            # Convertir URLs relativas a absolutas
            article_links = [urljoin(source.url, link) for link in article_links if link]
            
            # Procesar enlaces
            for link in article_links[:self.max_articles_per_source]:
                try:
                    # Verificar si ya existe (con normalización de URL)
                    normalized_url = self._normalize_url(link)
                    existing = Article.query.filter_by(url=normalized_url).first()
                    if existing:
                        continue
                    
                    # Hacer request al artículo
                    article_response = self.session.get(link, timeout=self.request_timeout)
                    article_response.raise_for_status()
                    
                    # Parsear artículo
                    article_soup = BeautifulSoup(article_response.content, 'html.parser')
                    
                    # Extraer título
                    title_elem = article_soup.find('h1') or article_soup.find('title')
                    title = title_elem.get_text().strip() if title_elem else None
                    
                    # Extraer contenido
                    content_elem = article_soup.find('div', class_='article-content') or \
                                 article_soup.find('div', class_='story-content') or \
                                 article_soup.find('article')
                    
                    if content_elem:
                        # Remover scripts y estilos
                        for script in content_elem(["script", "style"]):
                            script.decompose()
                        content = content_elem.get_text().strip()
                    else:
                        # Fallback: obtener todos los párrafos
                        paragraphs = article_soup.find_all('p')
                        content = " ".join([p.get_text() for p in paragraphs]).strip()
                    
                    if title and content:
                        articles.append({
                            'title': title,
                            'content': content,
                            'url': link,
                            'source_id': source.id
                        })
                
                except Exception as e:
                    logger.warning(f"Error procesando artículo con BeautifulSoup: {str(e)}")
                    continue
        
        except Exception as e:
            logger.error(f"Error con BeautifulSoup: {str(e)}")
            raise
        
        return articles
    
    def _save_articles(self, articles: List[Dict], source: Source) -> int:
        """Guardar artículos en la base de datos"""
        saved_count = 0
        
        for article_data in articles:
            try:
                # Verificar si es duplicado antes de guardar
                if self._is_duplicate_article(article_data['url'], article_data['title']):
                    logger.debug(f"Artículo duplicado omitido: {article_data['title'][:50]}...")
                    continue
                
                # Calcular metadatos
                word_count = len(article_data.get('content', '').split())
                reading_time = max(1, word_count // 200)  # ~200 palabras por minuto
                
                # Clasificar fuente geográficamente
                geographic_scope = classify_source(source.name)
                
                # Crear artículo con URL normalizada
                article = Article(
                    title=article_data['title'],
                    content=article_data.get('content', ''),
                    url=self._normalize_url(article_data['url']),  # Usar URL normalizada
                    image_url=article_data.get('image_url'),
                    author=article_data.get('author'),
                    published_at=article_data.get('published_at'),
                    source_id=source.id,
                    word_count=word_count,
                    reading_time=reading_time,
                    language='es',  # Detectar idioma después
                    geographic_scope=geographic_scope  # Clasificación geográfica automática
                )
                
                db.session.add(article)
                saved_count += 1
                
            except Exception as e:
                logger.warning(f"Error guardando artículo: {str(e)}")
                continue
        
        try:
            db.session.commit()
            logger.info(f"Guardados {saved_count} artículos de {source.name}")
        except Exception as e:
            logger.error(f"Error commitando artículos: {str(e)}")
            db.session.rollback()
            saved_count = 0
        
        return saved_count
    
    def get_scraping_stats(self) -> Dict:
        """Obtener estadísticas de scraping"""
        try:
            # Artículos por fuente en las últimas 24 horas
            yesterday = datetime.utcnow() - timedelta(days=1)
            
            stats = {
                'total_articles': Article.query.count(),
                'articles_last_24h': Article.query.filter(
                    Article.scraped_at >= yesterday
                ).count(),
                'sources_active': Source.query.filter(Source.active == True).count(),
                'last_scraping': None,
                'articles_by_source': {}
            }
            
            # Último scraping
            last_job = ScrapingJob.query.order_by(ScrapingJob.completed_at.desc()).first()
            if last_job:
                stats['last_scraping'] = last_job.completed_at.isoformat() + 'Z'
            
            # Artículos por fuente
            for source in Source.query.filter(Source.active == True).all():
                count = Article.query.filter(
                    Article.source_id == source.id,
                    Article.scraped_at >= yesterday
                ).count()
                stats['articles_by_source'][source.name] = count
            
            return stats
            
        except Exception as e:
            logger.error(f"Error obteniendo estadísticas: {str(e)}")
            return {}
