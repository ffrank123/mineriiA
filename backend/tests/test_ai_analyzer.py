"""
Tests para el sistema de análisis de IA
"""

import pytest
import unittest.mock as mock
from datetime import datetime
from backend.ai_analyzer import AIAnalyzer
from backend.models import Article, Source, AIAnalysis

class TestAIAnalyzer:
    """Tests para la clase AIAnalyzer"""
    
    @pytest.fixture
    def analyzer(self):
        """Fixture para crear instancia de analyzer"""
        return AIAnalyzer()
    
    @pytest.fixture
    def mock_article(self):
        """Fixture para artículo de prueba"""
        source = Source(
            id=1,
            name="Test Source",
            url="https://example.com",
            active=True
        )
        
        return Article(
            id=1,
            title="Test Article Title",
            content="This is a test article content with positive sentiment.",
            url="https://example.com/article",
            source_id=1,
            source=source,
            published_at=datetime.now()
        )
    
    def test_basic_text_analysis(self, analyzer, mock_article):
        """Test análisis básico de texto"""
        with mock.patch('backend.ai_analyzer.detect') as mock_detect, \
             mock.patch('backend.ai_analyzer.TextBlob') as mock_blob, \
             mock.patch('backend.ai_analyzer.spacy.load') as mock_nlp:
            
            # Mock language detection
            mock_detect.return_value = 'es'
            
            # Mock TextBlob sentiment
            mock_sentiment = mock.MagicMock()
            mock_sentiment.polarity = 0.5
            mock_sentiment.subjectivity = 0.3
            mock_blob.return_value.sentiment = mock_sentiment
            
            # Mock spaCy
            mock_doc = mock.MagicMock()
            mock_doc.ents = []
            mock_doc.__iter__ = mock.MagicMock(return_value=iter([]))
            mock_nlp.return_value.return_value = mock_doc
            
            result = analyzer._basic_text_analysis(mock_article)
            
            assert 'language' in result
            assert 'sentiment_score' in result
            assert 'sentiment_label' in result
            assert result['language'] == 'es'
            assert result['sentiment_score'] == 0.5
            assert result['sentiment_label'] == 'positive'
    
    @mock.patch('backend.ai_analyzer.openai.OpenAI')
    def test_chatgpt_analysis_success(self, mock_openai, analyzer, mock_article):
        """Test análisis con ChatGPT exitoso"""
        # Mock OpenAI response
        mock_response = mock.MagicMock()
        mock_response.choices = [mock.MagicMock()]
        mock_response.choices[0].message.content = '''
        {
            "geographic_scope": "nacional",
            "thematic_category": "Política",
            "sentiment": {
                "score": 0.2,
                "confidence": 0.8,
                "label": "positive"
            },
            "importance_level": 7,
            "credibility_score": 0.9,
            "keywords": ["política", "gobierno", "elecciones"],
            "summary": "Artículo sobre política nacional con análisis de elecciones.",
            "emotions": {
                "alegría": 0.3,
                "tristeza": 0.1,
                "enojo": 0.2,
                "miedo": 0.1,
                "sorpresa": 0.2
            },
            "political_bias": {
                "lean": "centro",
                "confidence": 0.7
            },
            "social_impact": {
                "level": "medio",
                "reasons": ["afecta a la población", "tema de interés público"]
            },
            "fake_news_score": 0.1
        }
        '''
        
        mock_client = mock.MagicMock()
        mock_client.chat.completions.create.return_value = mock_response
        mock_openai.return_value = mock_client
        
        result = analyzer._chatgpt_analysis(mock_article)
        
        assert result is not None
        assert result['geographic_scope'] == 'nacional'
        assert result['thematic_category'] == 'Política'
        assert result['sentiment']['label'] == 'positive'
        assert result['importance_level'] == 7
        assert len(result['keywords']) == 3
    
    @mock.patch('backend.ai_analyzer.openai.OpenAI')
    def test_chatgpt_analysis_invalid_json(self, mock_openai, analyzer, mock_article):
        """Test análisis con ChatGPT con JSON inválido"""
        # Mock OpenAI response with invalid JSON
        mock_response = mock.MagicMock()
        mock_response.choices = [mock.MagicMock()]
        mock_response.choices[0].message.content = 'Invalid JSON response'
        
        mock_client = mock.MagicMock()
        mock_client.chat.completions.create.return_value = mock_response
        mock_openai.return_value = mock_client
        
        result = analyzer._chatgpt_analysis(mock_article)
        
        assert result is None
    
    def test_combine_analyses(self, analyzer):
        """Test combinación de análisis básico y de IA"""
        basic_analysis = {
            'sentiment_score': 0.3,
            'sentiment_label': 'positive',
            'keywords': ['test', 'keyword']
        }
        
        ai_analysis = {
            'sentiment': {
                'score': 0.5,
                'label': 'positive'
            },
            'keywords': ['ai', 'keyword', 'analysis']
        }
        
        result = analyzer._combine_analyses(basic_analysis, ai_analysis)
        
        assert result['sentiment']['score'] == 0.44  # (0.5 * 0.7) + (0.3 * 0.3)
        assert result['sentiment']['label'] == 'positive'
        assert len(result['keywords']) <= 10
        assert 'test' in result['keywords']
        assert 'ai' in result['keywords']
    
    def test_calculate_readability(self, analyzer):
        """Test cálculo de legibilidad"""
        # Texto simple
        simple_text = "Esta es una oración simple. Otra oración fácil de leer."
        readability = analyzer._calculate_readability(simple_text)
        
        assert readability > 0
        assert readability <= 100
        
        # Texto complejo
        complex_text = "La implementación de algoritmos sofisticados de procesamiento de lenguaje natural requiere una comprensión profunda de las técnicas de machine learning y deep learning, incluyendo redes neuronales convolucionales y transformers."
        complex_readability = analyzer._calculate_readability(complex_text)
        
        assert complex_readability < readability
    
    def test_count_syllables(self, analyzer):
        """Test conteo de sílabas"""
        assert analyzer._count_syllables("casa") == 2
        assert analyzer._count_syllables("computadora") == 4
        assert analyzer._count_syllables("a") == 1
        assert analyzer._count_syllables("") == 1  # Fallback
    
    @mock.patch('backend.ai_analyzer.openai.OpenAI')
    def test_get_trend_analysis(self, mock_openai, analyzer):
        """Test análisis de tendencias"""
        # Mock OpenAI response
        mock_response = mock.MagicMock()
        mock_response.choices = [mock.MagicMock()]
        mock_response.choices[0].message.content = '''
        {
            "emerging_topics": [
                {
                    "topic": "Inteligencia Artificial",
                    "frequency": 15,
                    "growth_rate": 25.5,
                    "articles": ["url1", "url2"]
                }
            ],
            "correlations": [
                {
                    "event_a": "Evento A",
                    "event_b": "Evento B",
                    "correlation_strength": 0.8,
                    "description": "Correlación fuerte entre eventos"
                }
            ],
            "predictions": [
                {
                    "prediction": "Aumento en noticias de IA",
                    "confidence": 0.9,
                    "timeframe": "corto plazo"
                }
            ],
            "social_impact_forecast": {
                "high_impact_events": ["Evento importante"],
                "potential_consequences": ["Consecuencia 1", "Consecuencia 2"]
            }
        }
        '''
        
        mock_client = mock.MagicMock()
        mock_client.chat.completions.create.return_value = mock_response
        mock_openai.return_value = mock_client
        
        # Mock database query
        with mock.patch('backend.ai_analyzer.Article') as mock_article:
            mock_article.query.filter.return_value.order_by.return_value.limit.return_value.all.return_value = [
                mock.MagicMock(
                    title="Test Article",
                    content="Test content",
                    source=mock.MagicMock(name="Test Source"),
                    published_at=datetime.now()
                )
            ]
            
            result = analyzer.get_trend_analysis(7)
            
            assert 'emerging_topics' in result
            assert 'correlations' in result
            assert 'predictions' in result
            assert 'social_impact_forecast' in result
            assert result['period'] == '7 días'
            assert result['articles_analyzed'] == 1
    
    def test_get_sentiment_analysis(self, analyzer):
        """Test análisis de sentimientos agregado"""
        with mock.patch('backend.ai_analyzer.AIAnalysis') as mock_analysis, \
             mock.patch('backend.ai_analyzer.Article') as mock_article:
            
            # Mock analysis data
            mock_analyses = [
                mock.MagicMock(sentiment_score=0.5, sentiment_label='positive'),
                mock.MagicMock(sentiment_score=-0.3, sentiment_label='negative'),
                mock.MagicMock(sentiment_score=0.1, sentiment_label='neutral')
            ]
            
            mock_analysis.query.join.return_value.filter.return_value.all.return_value = mock_analyses
            
            result = analyzer.get_sentiment_analysis(7)
            
            assert 'total_articles' in result
            assert 'average_sentiment' in result
            assert 'sentiment_distribution' in result
            assert result['total_articles'] == 3
            assert result['average_sentiment'] == 0.1  # (0.5 + (-0.3) + 0.1) / 3
            assert result['sentiment_distribution']['positive']['count'] == 1
            assert result['sentiment_distribution']['negative']['count'] == 1
            assert result['sentiment_distribution']['neutral']['count'] == 1
    
    def test_analyze_batch(self, analyzer):
        """Test análisis de lote de artículos"""
        with mock.patch('backend.ai_analyzer.Article') as mock_article, \
             mock.patch('backend.ai_analyzer.AIAnalysis') as mock_analysis, \
             mock.patch('backend.ai_analyzer.db.session') as mock_session:
            
            # Mock article
            mock_article.query.get.return_value = mock.MagicMock(
                id=1,
                title="Test Article",
                content="Test content"
            )
            
            # Mock existing analysis check
            mock_analysis.query.filter_by.return_value.first.return_value = None
            
            # Mock basic analysis
            with mock.patch.object(analyzer, '_basic_text_analysis') as mock_basic, \
                 mock.patch.object(analyzer, '_chatgpt_analysis') as mock_chatgpt, \
                 mock.patch.object(analyzer, '_combine_analyses') as mock_combine:
                
                mock_basic.return_value = {'sentiment_score': 0.5}
                mock_chatgpt.return_value = {'sentiment': {'score': 0.3}}
                mock_combine.return_value = {'sentiment': {'score': 0.4}}
                
                result = analyzer.analyze_batch([1])
                
                assert result['successful'] == 1
                assert result['failed'] == 0
                assert len(result['errors']) == 0
