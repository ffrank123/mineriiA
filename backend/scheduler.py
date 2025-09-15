"""
Sistema de Programación de Tareas de Scraping
Manejo de scraping automático y programado
"""

import os
import time
import logging
import threading
from datetime import datetime, timedelta
from typing import Dict, List, Optional
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
from apscheduler.events import EVENT_JOB_EXECUTED, EVENT_JOB_ERROR

from database import db
from models import Source, ScrapingJob
from scraper import NewsScraper
from ai_analyzer import AIAnalyzer

logger = logging.getLogger(__name__)

class ScrapingScheduler:
    """Programador de tareas de scraping"""
    
    def __init__(self):
        self.scheduler = BackgroundScheduler()
        self.scraper = NewsScraper()
        self.ai_analyzer = AIAnalyzer()
        self.is_running = False
        self.jobs_status = {}
        
        # Configurar eventos del scheduler
        self.scheduler.add_listener(self._job_executed, EVENT_JOB_EXECUTED)
        self.scheduler.add_listener(self._job_error, EVENT_JOB_ERROR)
        
        # Configuración de scraping
        self.default_interval = int(os.getenv('SCRAPING_INTERVAL', 300))  # 5 minutos
        self.max_concurrent_jobs = 3
        self.active_jobs = 0
    
    def start(self):
        """Iniciar el scheduler"""
        if not self.is_running:
            try:
                self.scheduler.start()
                self.is_running = True
                logger.info("Scheduler iniciado correctamente")
                
                # Programar trabajos iniciales
                self._schedule_initial_jobs()
                
            except Exception as e:
                logger.error(f"Error iniciando scheduler: {str(e)}")
                raise
    
    def stop(self):
        """Detener el scheduler"""
        if self.is_running:
            try:
                self.scheduler.shutdown()
                self.is_running = False
                logger.info("Scheduler detenido")
            except Exception as e:
                logger.error(f"Error deteniendo scheduler: {str(e)}")
    
    def _schedule_initial_jobs(self):
        """Programar trabajos iniciales basados en fuentes activas"""
        try:
            # Usar el contexto de la aplicación Flask actual
            from flask import current_app
            
            with current_app.app_context():
                sources = Source.query.filter(Source.active == True).all()
                
                for source in sources:
                    self._schedule_source_job(source)
                
                logger.info(f"Programados {len(sources)} trabajos de scraping")
            
        except Exception as e:
            logger.error(f"Error programando trabajos iniciales: {str(e)}")
    
    def _schedule_source_job(self, source: Source):
        """Programar trabajo para una fuente específica"""
        try:
            job_id = f"scrape_{source.name.lower()}"
            
            # Remover trabajo existente si existe
            if self.scheduler.get_job(job_id):
                self.scheduler.remove_job(job_id)
            
            # Programar nuevo trabajo
            interval_seconds = source.scraping_interval or self.default_interval
            
            self.scheduler.add_job(
                func=self._scrape_source_job,
                trigger=IntervalTrigger(seconds=interval_seconds),
                args=[source.id],
                id=job_id,
                name=f"Scraping {source.name}",
                max_instances=1,
                replace_existing=True
            )
            
            self.jobs_status[job_id] = {
                'source_name': source.name,
                'interval': interval_seconds,
                'last_run': None,
                'status': 'scheduled',
                'next_run': None
            }
            
            logger.info(f"Trabajo programado para {source.name} cada {interval_seconds} segundos")
            
        except Exception as e:
            logger.error(f"Error programando trabajo para {source.name}: {str(e)}")
    
    def _scrape_source_job(self, source_id: int):
        """Ejecutar trabajo de scraping para una fuente"""
        job_start_time = datetime.utcnow()
        job_id = f"scrape_{source_id}"
        
        try:
            # Verificar límite de trabajos concurrentes
            if self.active_jobs >= self.max_concurrent_jobs:
                logger.warning(f"Límite de trabajos concurrentes alcanzado. Saltando {job_id}")
                return
            
            self.active_jobs += 1
            logger.info(f"Iniciando scraping para fuente {source_id}")
            
            # Usar el contexto de la aplicación Flask actual
            from flask import current_app
            
            with current_app.app_context():
                # Obtener fuente
                source = Source.query.get(source_id)
                if not source or not source.active:
                    logger.warning(f"Fuente {source_id} no encontrada o inactiva")
                    return
            
            # Actualizar estado del trabajo
            if job_id in self.jobs_status:
                self.jobs_status[job_id]['status'] = 'running'
                self.jobs_status[job_id]['last_run'] = job_start_time
            
                # Ejecutar scraping
                articles_count = self.scraper.scrape_source(source)
                
                # Análisis de IA en background si hay artículos nuevos
                if articles_count > 0:
                    self._schedule_ai_analysis(source_id)
                
                # Actualizar estado
                if job_id in self.jobs_status:
                    self.jobs_status[job_id]['status'] = 'completed'
                    self.jobs_status[job_id]['articles_processed'] = articles_count
                
                logger.info(f"Scraping completado para {source.name}: {articles_count} artículos nuevos")
            
        except Exception as e:
            logger.error(f"Error en scraping job {job_id}: {str(e)}")
            if job_id in self.jobs_status:
                self.jobs_status[job_id]['status'] = 'error'
                self.jobs_status[job_id]['error'] = str(e)
        
        finally:
            self.active_jobs = max(0, self.active_jobs - 1)
    
    def _schedule_ai_analysis(self, source_id: int):
        """Programar análisis de IA para artículos nuevos"""
        try:
            from flask import current_app
            
            with current_app.app_context():
                # Obtener artículos sin análisis de la fuente
                from models import Article, AIAnalysis
                
                articles_without_analysis = db.session.query(Article).outerjoin(
                    AIAnalysis, Article.id == AIAnalysis.article_id
                ).filter(
                    Article.source_id == source_id,
                    AIAnalysis.id.is_(None),
                    Article.scraped_at >= datetime.utcnow() - timedelta(hours=1)
                ).limit(10).all()
                
                if articles_without_analysis:
                    # Programar análisis en background
                    self.scheduler.add_job(
                        func=self._analyze_articles_batch,
                        trigger='date',
                        args=[[article.id for article in articles_without_analysis]],
                        id=f"ai_analysis_{source_id}_{int(time.time())}",
                        name=f"AI Analysis for source {source_id}",
                        max_instances=2
                    )
                    
                    logger.info(f"Programado análisis de IA para {len(articles_without_analysis)} artículos")
        
        except Exception as e:
            logger.error(f"Error programando análisis de IA: {str(e)}")
    
    def _analyze_articles_batch(self, article_ids: List[int]):
        """Analizar lote de artículos con IA"""
        try:
            logger.info(f"Iniciando análisis de IA para {len(article_ids)} artículos")
            
            results = self.ai_analyzer.analyze_batch(article_ids)
            
            logger.info(f"Análisis de IA completado: {results['successful']} exitosos, {results['failed']} fallidos")
            
        except Exception as e:
            logger.error(f"Error en análisis de IA: {str(e)}")
    
    def _job_executed(self, event):
        """Manejar ejecución exitosa de trabajo"""
        job_id = event.job_id
        if job_id in self.jobs_status:
            self.jobs_status[job_id]['last_run'] = datetime.utcnow()
            self.jobs_status[job_id]['status'] = 'completed'
    
    def _job_error(self, event):
        """Manejar error en trabajo"""
        job_id = event.job_id
        if job_id in self.jobs_status:
            self.jobs_status[job_id]['status'] = 'error'
            self.jobs_status[job_id]['error'] = str(event.exception)
            logger.error(f"Error en trabajo {job_id}: {event.exception}")
    
    def add_source(self, source: Source):
        """Agregar nueva fuente al scheduler"""
        try:
            self._schedule_source_job(source)
            logger.info(f"Fuente {source.name} agregada al scheduler")
        except Exception as e:
            logger.error(f"Error agregando fuente {source.name}: {str(e)}")
    
    def remove_source(self, source_name: str):
        """Remover fuente del scheduler"""
        try:
            job_id = f"scrape_{source_name.lower()}"
            if self.scheduler.get_job(job_id):
                self.scheduler.remove_job(job_id)
                if job_id in self.jobs_status:
                    del self.jobs_status[job_id]
                logger.info(f"Fuente {source_name} removida del scheduler")
        except Exception as e:
            logger.error(f"Error removiendo fuente {source_name}: {str(e)}")
    
    def update_source_interval(self, source_name: str, new_interval: int):
        """Actualizar intervalo de scraping para una fuente"""
        try:
            from flask import current_app
            
            with current_app.app_context():
                job_id = f"scrape_{source_name.lower()}"
                
                # Remover trabajo existente
                if self.scheduler.get_job(job_id):
                    self.scheduler.remove_job(job_id)
                
                # Obtener fuente y actualizar intervalo
                source = Source.query.filter_by(name=source_name).first()
                if source:
                    source.scraping_interval = new_interval
                    db.session.commit()
                    
                    # Programar nuevo trabajo
                    self._schedule_source_job(source)
                    
                    logger.info(f"Intervalo actualizado para {source_name}: {new_interval} segundos")
        
        except Exception as e:
            logger.error(f"Error actualizando intervalo para {source_name}: {str(e)}")
    
    def get_status(self) -> Dict:
        """Obtener estado del scheduler"""
        try:
            # Actualizar próximas ejecuciones
            for job_id in self.jobs_status:
                job = self.scheduler.get_job(job_id)
                if job:
                    self.jobs_status[job_id]['next_run'] = job.next_run_time.isoformat() if job.next_run_time else None
            
            return {
                'is_running': self.is_running,
                'scheduler_running': self.is_running,  # Mantener compatibilidad
                'active_jobs': self.active_jobs,
                'max_concurrent_jobs': self.max_concurrent_jobs,
                'jobs_status': self.jobs_status,
                'total_jobs': len(self.jobs_status),
                'last_update': datetime.utcnow().isoformat() + 'Z',
                'last_run': self._get_last_run_time()
            }
        
        except Exception as e:
            logger.error(f"Error obteniendo estado del scheduler: {str(e)}")
            return {'error': str(e)}
    
    def _get_last_run_time(self) -> Optional[str]:
        """Obtener la última vez que se ejecutó el scraping"""
        try:
            from flask import current_app
            with current_app.app_context():
                last_job = ScrapingJob.query.order_by(ScrapingJob.completed_at.desc()).first()
                if last_job and last_job.completed_at:
                    return last_job.completed_at.isoformat() + 'Z'
                return None
        except Exception as e:
            logger.error(f"Error obteniendo última ejecución: {str(e)}")
            return None
    
    def run_manual_scraping(self, source_names: List[str] = None) -> Dict:
        """Ejecutar scraping manual"""
        try:
            from flask import current_app
            
            with current_app.app_context():
                if source_names:
                    sources = Source.query.filter(Source.name.in_(source_names), Source.active == True).all()
                else:
                    sources = Source.query.filter(Source.active == True).all()
                
                results = {}
                for source in sources:
                    try:
                        # Ejecutar scraping inmediatamente
                        job_id = f"manual_scrape_{source.name}_{int(time.time())}"
                        
                        self.scheduler.add_job(
                            func=self._scrape_source_job,
                            trigger='date',
                            args=[source.id],
                            id=job_id,
                            name=f"Manual scraping {source.name}",
                            max_instances=1
                        )
                        
                        results[source.name] = 'scheduled'
                        
                    except Exception as e:
                        results[source.name] = f'error: {str(e)}'
                
                return results
        
        except Exception as e:
            logger.error(f"Error en scraping manual: {str(e)}")
            return {'error': str(e)}
    
    def get_scraping_stats(self) -> Dict:
        """Obtener estadísticas de scraping"""
        try:
            from flask import current_app
            
            with current_app.app_context():
                # Estadísticas de trabajos recientes
                recent_jobs = ScrapingJob.query.filter(
                    ScrapingJob.created_at >= datetime.utcnow() - timedelta(days=1)
                ).all()
                
                successful_jobs = [job for job in recent_jobs if job.status == 'completed']
                failed_jobs = [job for job in recent_jobs if job.status == 'failed']
                
                total_articles = sum(job.articles_new for job in successful_jobs)
                
                return {
                    'last_24h': {
                        'total_jobs': len(recent_jobs),
                        'successful_jobs': len(successful_jobs),
                        'failed_jobs': len(failed_jobs),
                        'success_rate': (len(successful_jobs) / len(recent_jobs) * 100) if recent_jobs else 0,
                        'total_articles': total_articles
                    },
                    'scheduler_status': self.get_status(),
                    'last_update': datetime.utcnow().isoformat()
                }
        
        except Exception as e:
            logger.error(f"Error obteniendo estadísticas: {str(e)}")
            return {'error': str(e)}
