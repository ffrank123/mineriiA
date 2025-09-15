"""
Sistema de Análisis de IA para Noticias
Integración con ChatGPT API y análisis local
"""

import os
import json
import logging
import openai
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
import textblob
from textblob import TextBlob
import spacy
from langdetect import detect
import re
import requests

from database import db
from models import Article, AIAnalysis, Source

logger = logging.getLogger(__name__)

class AIAnalyzer:
    """Clase principal para análisis de IA de noticias"""
    
    def __init__(self):
        # Configurar OpenAI
        openai.api_key = os.getenv('OPENAI_API_KEY')
        self.client = openai.OpenAI(api_key=openai.api_key)
        
        # Cargar modelo de spaCy para español
        try:
            self.nlp = spacy.load("es_core_news_sm")
        except OSError:
            logger.warning("Modelo spaCy en español no encontrado. Instalando...")
            os.system("python -m spacy download es_core_news_sm")
            self.nlp = spacy.load("es_core_news_sm")
        
        # Prompts especializados
        self.prompts = {
            'classification': """
            Analiza el siguiente artículo de noticias y clasifícalo con máxima precisión.
            IMPORTANTE: Genera TODO el análisis en ESPAÑOL, incluyendo resúmenes, palabras clave y categorías.
            
            Título: {title}
            Contenido: {content}
            Fuente: {source}
            
            Retorna ÚNICAMENTE un JSON válido con la siguiente estructura:
            {{
                "geographic_scope": "internacional|nacional|regional|local",
                "thematic_category": "Política|Deportes|Espectáculos|Arte y Cultura|Tecnología|Ciencia|Economía|Salud|Medio Ambiente|Educación|Crimen|Sociedad",
                "sentiment": {{
                    "score": -1.0 a 1.0,
                    "confidence": 0.0 a 1.0,
                    "label": "positive|negative|neutral"
                }},
                "importance_level": 1 a 10,
                "credibility_score": 0.0 a 1.0,
                "keywords": ["palabra1", "palabra2", "palabra3", "palabra4", "palabra5"],
                "summary": "Resumen en ESPAÑOL en exactamente 2 líneas",
                "emotions": {{
                    "alegría": 0.0 a 1.0,
                    "tristeza": 0.0 a 1.0,
                    "enojo": 0.0 a 1.0,
                    "miedo": 0.0 a 1.0,
                    "sorpresa": 0.0 a 1.0
                }},
                "political_bias": {{
                    "lean": "izquierda|derecha|centro|neutral",
                    "confidence": 0.0 a 1.0
                }},
                "social_impact": {{
                    "level": "bajo|medio|alto",
                    "reasons": ["razón1", "razón2", "razón3"]
                }},
                "fake_news_score": 0.0 a 1.0
            }}
            """,
            
            'trend_analysis': """
            Analiza las siguientes noticias para detectar tendencias emergentes y patrones:
            
            {articles_batch}
            
            Retorna ÚNICAMENTE un JSON válido con:
            {{
                "emerging_topics": [
                    {{
                        "topic": "tema emergente",
                        "frequency": número,
                        "growth_rate": porcentaje,
                        "articles": ["url1", "url2"]
                    }}
                ],
                "correlations": [
                    {{
                        "event_a": "evento A",
                        "event_b": "evento B",
                        "correlation_strength": 0.0 a 1.0,
                        "description": "explicación de la correlación"
                    }}
                ],
                "predictions": [
                    {{
                        "prediction": "predicción basada en tendencias",
                        "confidence": 0.0 a 1.0,
                        "timeframe": "corto|medio|largo plazo"
                    }}
                ],
                "social_impact_forecast": {{
                    "high_impact_events": ["evento1", "evento2"],
                    "potential_consequences": ["consecuencia1", "consecuencia2"]
                }}
            }}
            """,
            
            'fake_news_detection': """
            Evalúa la credibilidad y veracidad de este artículo de noticias:
            
            Título: {title}
            Contenido: {content}
            Fuente: {source}
            
            Analiza los siguientes aspectos:
            - Consistencia factual
            - Calidad de las fuentes citadas
            - Sesgos evidentes
            - Indicadores de desinformación
            - Estructura y redacción profesional
            
            Retorna ÚNICAMENTE un JSON válido con:
            {{
                "credibility_score": 0.0 a 1.0,
                "fake_news_probability": 0.0 a 1.0,
                "red_flags": [
                    "señal de alerta 1",
                    "señal de alerta 2"
                ],
                "source_reliability": "alta|media|baja",
                "factual_consistency": "alta|media|baja",
                "bias_indicators": ["indicador1", "indicador2"],
                "verification_suggestions": [
                    "sugerencia de verificación 1",
                    "sugerencia de verificación 2"
                ]
            }}
            """
        }
    
    def _translate_to_spanish(self, text: str) -> str:
        """Traducir texto al español usando Google Translate API gratuita"""
        try:
            if not text or len(text.strip()) == 0:
                return text
            
            # Detectar idioma
            try:
                detected_lang = detect(text)
                if detected_lang == 'es':
                    return text  # Ya está en español
            except:
                pass
            
            # Usar Google Translate API gratuita
            url = "https://translate.googleapis.com/translate_a/single"
            params = {
                'client': 'gtx',
                'sl': 'auto',
                'tl': 'es',
                'dt': 't',
                'q': text
            }
            
            response = requests.get(url, params=params, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result and len(result) > 0 and len(result[0]) > 0:
                    translated_text = ''.join([item[0] for item in result[0] if item[0]])
                    return translated_text.strip()
            
            return text  # Si falla la traducción, devolver texto original
            
        except Exception as e:
            logger.warning(f"Error traduciendo texto: {str(e)}")
            return text  # Si falla, devolver texto original
    
    def analyze_article(self, article: Article) -> Optional[AIAnalysis]:
        """Analizar un artículo completo con IA"""
        try:
            logger.info(f"Analizando artículo: {article.title[:50]}...")
            
            # Verificar si ya existe análisis
            existing_analysis = AIAnalysis.query.filter_by(article_id=article.id).first()
            if existing_analysis:
                logger.info(f"Análisis ya existe para artículo {article.id}")
                return existing_analysis
            
            # Análisis básico con TextBlob
            basic_analysis = self._basic_text_analysis(article)
            
            # Análisis avanzado con ChatGPT
            ai_analysis = self._chatgpt_analysis(article)
            
            if not ai_analysis or not isinstance(ai_analysis, dict):
                logger.warning(f"No se pudo obtener análisis de ChatGPT para artículo {article.id}")
                # Usar solo análisis básico si falla el análisis de IA
                combined_analysis = self._create_basic_analysis_dict(basic_analysis, article)
            else:
                # Combinar análisis básico y avanzado
                combined_analysis = self._combine_analyses(basic_analysis, ai_analysis)
            
            # Crear registro en base de datos
            analysis = AIAnalysis(
                article_id=article.id,
                sentiment_score=combined_analysis.get('sentiment', {}).get('score'),
                sentiment_label=combined_analysis.get('sentiment', {}).get('label'),
                sentiment_confidence=combined_analysis.get('sentiment', {}).get('confidence'),
                thematic_category=combined_analysis.get('thematic_category'),
                geographic_scope=combined_analysis.get('geographic_scope'),
                keywords=combined_analysis.get('keywords', []),
                summary=combined_analysis.get('summary'),
                credibility_score=combined_analysis.get('credibility_score'),
                fake_news_score=combined_analysis.get('fake_news_score'),
                emotions=combined_analysis.get('emotions', {}),
                political_bias=combined_analysis.get('political_bias', {}).get('lean'),
                political_confidence=combined_analysis.get('political_bias', {}).get('confidence'),
                social_impact=combined_analysis.get('social_impact', {}).get('level'),
                social_impact_reasons=combined_analysis.get('social_impact', {}).get('reasons', [])
            )
            
            db.session.add(analysis)
            db.session.commit()
            
            logger.info(f"Análisis completado para artículo {article.id}")
            return analysis
            
        except Exception as e:
            logger.error(f"Error analizando artículo {article.id}: {str(e)}")
            db.session.rollback()
            return None
    
    def _basic_text_analysis(self, article: Article) -> Dict:
        """Análisis básico usando TextBlob y spaCy"""
        try:
            # Detectar idioma
            try:
                language = detect(article.content[:1000])
            except:
                language = 'es'  # Default
            
            # Análisis de sentimientos con TextBlob
            blob = TextBlob(article.content)
            sentiment_score = blob.sentiment.polarity
            sentiment_subjectivity = blob.sentiment.subjectivity
            
            # Clasificar sentimiento
            if sentiment_score > 0.1:
                sentiment_label = 'positive'
            elif sentiment_score < -0.1:
                sentiment_label = 'negative'
            else:
                sentiment_label = 'neutral'
            
            # Análisis con spaCy
            doc = self.nlp(article.content[:1000])  # Limitar para rendimiento
            
            # Extraer entidades nombradas
            entities = [ent.text for ent in doc.ents if ent.label_ in ['PER', 'ORG', 'LOC', 'MISC']]
            
            # Extraer palabras clave (nombres y adjetivos)
            keywords = [token.lemma_ for token in doc if token.pos_ in ['NOUN', 'ADJ'] and not token.is_stop and len(token.text) > 3]
            keywords = list(set(keywords))[:10]  # Top 10
            
            # Calcular métricas de texto
            word_count = len(article.content.split())
            avg_word_length = sum(len(word) for word in article.content.split()) / word_count if word_count > 0 else 0
            
            return {
                'language': language,
                'sentiment_score': sentiment_score,
                'sentiment_subjectivity': sentiment_subjectivity,
                'sentiment_label': sentiment_label,
                'entities': entities,
                'keywords': keywords,
                'word_count': word_count,
                'avg_word_length': avg_word_length,
                'readability_score': self._calculate_readability(article.content)
            }
            
        except Exception as e:
            logger.error(f"Error en análisis básico: {str(e)}")
            return {}
    
    def _chatgpt_analysis(self, article: Article) -> Optional[Dict]:
        """Análisis avanzado usando ChatGPT API con fallback local"""
        try:
            # Preparar prompt
            prompt = self.prompts['classification'].format(
                title=article.title,
                content=article.content[:3000],  # Limitar contenido
                source=article.source.name if article.source else 'Unknown'
            )
            
            # Llamar a ChatGPT
            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "Eres un experto analista de noticias. Analiza artículos con precisión y retorna únicamente JSON válido."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=1000,
                temperature=0.3
            )
            
            # Parsear respuesta JSON
            response_text = response.choices[0].message.content.strip()
            
            # Limpiar respuesta (remover markdown si existe)
            if response_text.startswith('```json'):
                response_text = response_text[7:-3]
            elif response_text.startswith('```'):
                response_text = response_text[3:-3]
            
            analysis = json.loads(response_text)
            return analysis
            
        except json.JSONDecodeError as e:
            logger.error(f"Error parseando JSON de ChatGPT: {str(e)}")
            logger.error(f"Respuesta recibida: {response_text}")
            return self._fallback_analysis(article)
        except Exception as e:
            error_msg = str(e)
            if "429" in error_msg or "quota" in error_msg.lower():
                logger.warning(f"Cuota de OpenAI excedida, usando análisis local: {error_msg}")
            else:
                logger.error(f"Error llamando a ChatGPT: {error_msg}")
            return self._fallback_analysis(article)
    
    def _create_basic_analysis_dict(self, basic_analysis: Dict, article: Article) -> Dict:
        """Crear diccionario de análisis usando solo datos básicos"""
        try:
            return {
                'sentiment': {
                    'score': basic_analysis.get('sentiment_score', 0),
                    'label': 'positivo' if basic_analysis.get('sentiment_score', 0) > 0.1 else 
                            'negativo' if basic_analysis.get('sentiment_score', 0) < -0.1 else 'neutro',
                    'confidence': 0.6  # Confianza media para análisis básico
                },
                'thematic_category': 'general',
                'geographic_scope': 'nacional',
                'keywords': basic_analysis.get('keywords', []),
                'summary': self._translate_to_spanish(article.content[:200] + "..." if len(article.content) > 200 else article.content),
                'credibility_score': 0.7,  # Score medio por defecto
                'fake_news_score': 0.1,  # Baja probabilidad por defecto
                'emotions': {'neutro': 0.8},
                'political_bias': {
                    'lean': 'neutral',
                    'confidence': 0.5
                },
                'social_impact': {
                    'level': 'medio',
                    'reasons': ['Análisis básico realizado']
                },
                'analysis_method': 'basic_only'
            }
        except Exception as e:
            logger.error(f"Error creando análisis básico: {str(e)}")
            return self._fallback_analysis(article)

    def _fallback_analysis(self, article: Article) -> Dict:
        """Análisis de fallback usando solo procesamiento local"""
        try:
            # Análisis básico con spaCy y TextBlob
            basic = self._basic_text_analysis(article)
            
            # Clasificación básica por palabras clave
            content_lower = article.content.lower()
            title_lower = article.title.lower()
            
            # Clasificación geográfica
            geographic_scope = "nacional"
            if any(word in content_lower for word in ["internacional", "mundo", "global", "país", "nación"]):
                geographic_scope = "internacional"
            elif any(word in content_lower for word in ["local", "ciudad", "municipio", "barrio"]):
                geographic_scope = "local"
            elif any(word in content_lower for word in ["región", "provincia", "estado"]):
                geographic_scope = "regional"
            
            # Clasificación de categoría
            category = "general"
            if any(word in content_lower for word in ["política", "gobierno", "elección", "presidente"]):
                category = "política"
            elif any(word in content_lower for word in ["economía", "finanzas", "dinero", "precio", "inflación"]):
                category = "economía"
            elif any(word in content_lower for word in ["deporte", "fútbol", "olimpiadas", "competencia"]):
                category = "deportes"
            elif any(word in content_lower for word in ["tecnología", "internet", "digital", "app", "software"]):
                category = "tecnología"
            elif any(word in content_lower for word in ["salud", "médico", "hospital", "enfermedad"]):
                category = "salud"
            elif any(word in content_lower for word in ["cultura", "arte", "música", "cine", "libro"]):
                category = "cultura"
            
            # Nivel de importancia (basado en longitud y palabras clave)
            importance_level = 3  # Medio por defecto
            if len(article.content) > 1000 or any(word in title_lower for word in ["urgente", "importante", "crisis", "emergencia"]):
                importance_level = 5
            elif len(article.content) < 300:
                importance_level = 1
            
            # Análisis de sesgo político (básico)
            political_bias = "neutral"
            left_words = ["izquierda", "progresista", "socialista", "comunista"]
            right_words = ["derecha", "conservador", "liberal", "capitalista"]
            
            if any(word in content_lower for word in left_words):
                political_bias = "izquierda"
            elif any(word in content_lower for word in right_words):
                political_bias = "derecha"
            
            # Impacto social (basado en palabras clave)
            social_impact = "bajo"
            high_impact_words = ["crisis", "emergencia", "catástrofe", "revolución", "cambio", "reforma"]
            if any(word in content_lower for word in high_impact_words):
                social_impact = "alto"
            elif any(word in content_lower for word in ["importante", "significativo", "relevante"]):
                social_impact = "medio"
            
            return {
                "sentiment": {
                    "score": basic.get('sentiment_score', 0),
                    "label": 'positivo' if basic.get('sentiment_score', 0) > 0.1 else 
                            'negativo' if basic.get('sentiment_score', 0) < -0.1 else 'neutro',
                    "confidence": 0.6
                },
                "thematic_category": category,
                "geographic_scope": geographic_scope,
                "keywords": basic.get('keywords', []),
                "summary": self._translate_to_spanish(article.content[:200] + "..." if len(article.content) > 200 else article.content),
                "credibility_score": 0.7,
                "fake_news_score": 0.1,
                "emotions": {"neutro": 0.8},
                "political_bias": {
                    "lean": "izquierda" if political_bias == "izquierda" else "derecha" if political_bias == "derecha" else "neutral",
                    "confidence": 0.5
                },
                "social_impact": {
                    "level": social_impact,
                    "reasons": ["Análisis de fallback realizado"]
                },
                "analysis_method": "fallback_local"
            }
            
        except Exception as e:
            logger.error(f"Error en análisis de fallback: {str(e)}")
            return {
                "sentiment": {
                    "score": 0,
                    "label": "neutral",
                    "confidence": 0.5
                },
                "thematic_category": "general",
                "geographic_scope": "nacional",
                "keywords": [],
                "summary": article.content[:200] + "..." if len(article.content) > 200 else article.content,
                "credibility_score": 0.7,
                "fake_news_score": 0.1,
                "emotions": {"neutro": 0.8},
                "political_bias": {
                    "lean": "neutral",
                    "confidence": 0.5
                },
                "social_impact": {
                    "level": "bajo",
                    "reasons": ["Análisis básico de emergencia"]
                },
                "analysis_method": "fallback_error"
            }
    
    def _combine_analyses(self, basic: Dict, ai: Dict) -> Dict:
        """Combinar análisis básico y de IA"""
        combined = ai.copy()  # Empezar con análisis de IA
        
        # Mejorar sentimiento con análisis básico si es necesario
        if 'sentiment' in basic and 'sentiment' in ai:
            # Promedio ponderado (70% IA, 30% básico)
            ai_score = ai['sentiment'].get('score', 0)
            basic_score = basic.get('sentiment_score', 0)
            combined_score = (ai_score * 0.7) + (basic_score * 0.3)
            
            combined['sentiment']['score'] = combined_score
            
            # Actualizar label basado en score combinado
            if combined_score > 0.1:
                combined['sentiment']['label'] = 'positivo'
            elif combined_score < -0.1:
                combined['sentiment']['label'] = 'negativo'
            else:
                combined['sentiment']['label'] = 'neutro'
        
        # Agregar keywords del análisis básico si faltan
        if 'keywords' in basic and len(basic['keywords']) > 0:
            ai_keywords = ai.get('keywords', [])
            combined_keywords = list(set(ai_keywords + basic['keywords'][:5]))
            # Traducir palabras clave al español
            translated_keywords = [self._translate_to_spanish(keyword) for keyword in combined_keywords]
            combined['keywords'] = translated_keywords[:10]
        
        # Traducir resumen al español si existe
        if 'summary' in combined and combined['summary']:
            combined['summary'] = self._translate_to_spanish(combined['summary'])
        
        return combined
    
    def _calculate_readability(self, text: str) -> float:
        """Calcular score de legibilidad (simplificado)"""
        try:
            sentences = len(re.split(r'[.!?]+', text))
            words = len(text.split())
            syllables = sum(self._count_syllables(word) for word in text.split())
            
            if sentences == 0 or words == 0:
                return 0
            
            # Fórmula simplificada de legibilidad
            avg_sentence_length = words / sentences
            avg_syllables_per_word = syllables / words
            
            readability = 206.835 - (1.015 * avg_sentence_length) - (84.6 * avg_syllables_per_word)
            return max(0, min(100, readability))
            
        except:
            return 50  # Valor por defecto
    
    def _count_syllables(self, word: str) -> int:
        """Contar sílabas en una palabra (aproximado)"""
        word = word.lower()
        vowels = 'aeiouáéíóú'
        syllable_count = 0
        prev_was_vowel = False
        
        for char in word:
            if char in vowels:
                if not prev_was_vowel:
                    syllable_count += 1
                prev_was_vowel = True
            else:
                prev_was_vowel = False
        
        # Ajuste para palabras sin vocales
        if syllable_count == 0:
            syllable_count = 1
            
        return syllable_count
    
    def get_trend_analysis(self, days: int = 7) -> Dict:
        """Análisis de tendencias en un período con fallback local"""
        try:
            # Obtener artículos del período
            start_date = datetime.utcnow() - timedelta(days=days)
            articles = Article.query.filter(
                Article.scraped_at >= start_date
            ).order_by(Article.scraped_at.desc()).limit(50).all()  # Reducir límite
            
            if not articles:
                return {'error': 'No hay artículos suficientes para análisis'}
            
            # Análisis local con spaCy (más eficiente y sin cuota)
            try:
                # Preparar texto para análisis
                text_content = " ".join([f"{article.title} {article.content[:200]}" for article in articles])
                
                # Análisis con spaCy
                doc = self.nlp(text_content[:3000])  # Limitar texto
                
                # Extraer palabras clave más frecuentes
                keywords = {}
                for token in doc:
                    if (token.pos_ in ['NOUN', 'ADJ'] and 
                        not token.is_stop and 
                        not token.is_punct and 
                        len(token.text) > 3 and
                        token.is_alpha):
                        
                        lemma = token.lemma_.lower()
                        keywords[lemma] = keywords.get(lemma, 0) + 1
                
                # Ordenar y tomar top 10
                sorted_keywords = sorted(keywords.items(), key=lambda x: x[1], reverse=True)
                trends = dict(sorted_keywords[:10])
                
                return {
                    'trends': trends,
                    'total_articles': len(articles),
                    'period': f"{days} días",
                    'articles_analyzed': len(articles),
                    'analysis_method': 'local_spacy'
                }
                
            except Exception as e:
                logger.warning(f"Error en análisis local, usando fallback básico: {str(e)}")
                return {
                    'trends': {'noticias': len(articles), 'actualidad': len(articles)},
                    'total_articles': len(articles),
                    'period': f"{days} días",
                    'articles_analyzed': len(articles),
                    'analysis_method': 'fallback_basic'
                }
            
        except Exception as e:
            logger.error(f"Error en análisis de tendencias: {str(e)}")
            return {'error': 'Error en análisis de tendencias'}
    
    def get_sentiment_analysis(self, days: int = 7) -> Dict:
        """Análisis de sentimientos agregado"""
        try:
            start_date = datetime.utcnow() - timedelta(days=days)
            
            # Obtener análisis de sentimientos
            analyses = db.session.query(AIAnalysis).join(Article).filter(
                Article.scraped_at >= start_date,
                AIAnalysis.sentiment_score.isnot(None)
            ).all()
            
            if not analyses:
                return {'error': 'No hay análisis de sentimientos disponibles'}
            
            # Calcular estadísticas
            sentiment_scores = [a.sentiment_score for a in analyses]
            sentiment_labels = [a.sentiment_label for a in analyses]
            
            positive_count = sentiment_labels.count('positive')
            negative_count = sentiment_labels.count('negative')
            neutral_count = sentiment_labels.count('neutral')
            total_count = len(sentiment_labels)
            
            return {
                'period': f"{days} días",
                'total_articles': total_count,
                'average_sentiment': sum(sentiment_scores) / len(sentiment_scores),
                'sentiment_distribution': {
                    'positive': {
                        'count': positive_count,
                        'percentage': (positive_count / total_count) * 100
                    },
                    'negative': {
                        'count': negative_count,
                        'percentage': (negative_count / total_count) * 100
                    },
                    'neutral': {
                        'count': neutral_count,
                        'percentage': (neutral_count / total_count) * 100
                    }
                },
                'sentiment_by_source': self._get_sentiment_by_source(start_date),
                'sentiment_by_category': self._get_sentiment_by_category(start_date),
                'analysis_date': datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Error en análisis de sentimientos: {str(e)}")
            return {'error': 'Error en análisis de sentimientos'}
    
    def _get_sentiment_by_source(self, start_date: datetime) -> Dict:
        """Sentimiento por fuente"""
        try:
            results = db.session.query(
                Source.name,
                db.func.avg(AIAnalysis.sentiment_score).label('avg_sentiment'),
                db.func.count(AIAnalysis.id).label('article_count')
            ).join(Article).join(AIAnalysis).filter(
                Article.scraped_at >= start_date
            ).group_by(Source.name).all()
            
            return {
                source.name: {
                    'average_sentiment': float(avg_sentiment),
                    'article_count': article_count
                }
                for source, avg_sentiment, article_count in results
            }
        except:
            return {}
    
    def _get_sentiment_by_category(self, start_date: datetime) -> Dict:
        """Sentimiento por categoría"""
        try:
            results = db.session.query(
                AIAnalysis.thematic_category,
                db.func.avg(AIAnalysis.sentiment_score).label('avg_sentiment'),
                db.func.count(AIAnalysis.id).label('article_count')
            ).join(Article).filter(
                Article.scraped_at >= start_date,
                AIAnalysis.thematic_category.isnot(None)
            ).group_by(AIAnalysis.thematic_category).all()
            
            return {
                category: {
                    'average_sentiment': float(avg_sentiment),
                    'article_count': article_count
                }
                for category, avg_sentiment, article_count in results
            }
        except:
            return {}
    
    def analyze_batch(self, article_ids: List[int]) -> Dict:
        """Analizar un lote de artículos"""
        results = {
            'successful': 0,
            'failed': 0,
            'errors': []
        }
        
        for article_id in article_ids:
            try:
                article = Article.query.get(article_id)
                if article:
                    analysis = self.analyze_article(article)
                    if analysis:
                        results['successful'] += 1
                    else:
                        results['failed'] += 1
                        results['errors'].append(f"Error analizando artículo {article_id}")
                else:
                    results['failed'] += 1
                    results['errors'].append(f"Artículo {article_id} no encontrado")
            except Exception as e:
                results['failed'] += 1
                results['errors'].append(f"Error en artículo {article_id}: {str(e)}")
        
        return results
