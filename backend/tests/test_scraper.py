"""
Tests para el sistema de scraping
"""

import pytest
import unittest.mock as mock
from datetime import datetime
from backend.scraper import NewsScraper
from backend.models import Source, Article
from backend.database import db

class TestNewsScraper:
    """Tests para la clase NewsScraper"""
    
    @pytest.fixture
    def scraper(self):
        """Fixture para crear instancia de scraper"""
        return NewsScraper()
    
    @pytest.fixture
    def mock_source(self):
        """Fixture para fuente de prueba"""
        return Source(
            id=1,
            name="Test Source",
            url="https://example.com",
            rss_url="https://example.com/rss",
            active=True,
            scraping_interval=300
        )
    
    def test_rotate_user_agent(self, scraper):
        """Test rotación de user agents"""
        initial_agent = scraper.current_user_agent
        scraper.rotate_user_agent()
        
        assert scraper.current_user_agent != initial_agent
        assert scraper.current_user_agent < len(scraper.user_agents)
    
    @mock.patch('backend.scraper.feedparser.parse')
    def test_scrape_rss_success(self, mock_parse, scraper, mock_source):
        """Test scraping RSS exitoso"""
        # Mock RSS feed data
        mock_feed = mock.MagicMock()
        mock_feed.bozo = False
        mock_feed.entries = [
            mock.MagicMock(
                title="Test Article",
                link="https://example.com/article1",
                summary="Test summary",
                published_parsed=(2024, 1, 1, 12, 0, 0, 0, 0, 0)
            )
        ]
        mock_parse.return_value = mock_feed
        
        # Mock database session
        with mock.patch('backend.scraper.db.session') as mock_session:
            mock_session.add = mock.MagicMock()
            mock_session.commit = mock.MagicMock()
            
            articles_found, articles_new = scraper._scrape_rss(mock_source)
            
            assert articles_found == 1
            assert articles_new == 1
            mock_session.add.assert_called()
            mock_session.commit.assert_called()
    
    @mock.patch('backend.scraper.requests.Session.get')
    def test_download_image_success(self, mock_get, scraper):
        """Test descarga de imagen exitosa"""
        # Mock response
        mock_response = mock.MagicMock()
        mock_response.headers = {
            'content-type': 'image/jpeg',
            'content-length': '1024'
        }
        mock_response.iter_content.return_value = [b'fake_image_data']
        mock_response.raise_for_status.return_value = None
        mock_get.return_value = mock_response
        
        image_data = scraper._download_image("https://example.com/image.jpg")
        
        assert image_data == b'fake_image_data'
        mock_get.assert_called_once()
    
    def test_download_image_invalid_url(self, scraper):
        """Test descarga de imagen con URL inválida"""
        image_data = scraper._download_image("invalid-url")
        assert image_data is None
    
    @mock.patch('backend.scraper.requests.Session.get')
    def test_download_image_too_large(self, mock_get, scraper):
        """Test descarga de imagen demasiado grande"""
        # Mock response with large content
        mock_response = mock.MagicMock()
        mock_response.headers = {
            'content-type': 'image/jpeg',
            'content-length': str(scraper.max_image_size + 1)
        }
        mock_get.return_value = mock_response
        
        image_data = scraper._download_image("https://example.com/large_image.jpg")
        
        assert image_data is None
    
    def test_extract_article_from_rss(self, scraper, mock_source):
        """Test extracción de artículo desde RSS"""
        mock_entry = mock.MagicMock()
        mock_entry.get.side_effect = lambda key, default='': {
            'title': 'Test Article',
            'link': 'https://example.com/article',
            'summary': 'Test summary'
        }.get(key, default)
        mock_entry.published_parsed = (2024, 1, 1, 12, 0, 0, 0, 0, 0)
        
        article_data = scraper._extract_article_from_rss(mock_entry, mock_source)
        
        assert article_data is not None
        assert article_data['title'] == 'Test Article'
        assert article_data['url'] == 'https://example.com/article'
        assert article_data['source_id'] == mock_source.id
    
    def test_extract_article_from_rss_no_link(self, scraper, mock_source):
        """Test extracción de artículo sin link"""
        mock_entry = mock.MagicMock()
        mock_entry.get.side_effect = lambda key, default='': {
            'title': 'Test Article',
            'link': '',  # No link
            'summary': 'Test summary'
        }.get(key, default)
        
        article_data = scraper._extract_article_from_rss(mock_entry, mock_source)
        
        assert article_data is None
    
    @mock.patch('backend.scraper.newspaper.build')
    def test_scrape_with_newspaper(self, mock_build, scraper, mock_source):
        """Test scraping con newspaper3k"""
        # Mock newspaper build
        mock_paper = mock.MagicMock()
        mock_article = mock.MagicMock()
        mock_article.url = "https://example.com/article"
        mock_article.title = "Test Article"
        mock_article.text = "Test content"
        mock_article.top_image = "https://example.com/image.jpg"
        mock_article.authors = ["Test Author"]
        mock_article.publish_date = datetime.now()
        
        mock_paper.articles = [mock_article]
        mock_build.return_value = mock_paper
        
        # Mock article methods
        mock_article.download = mock.MagicMock()
        mock_article.parse = mock.MagicMock()
        
        articles = scraper._scrape_with_newspaper(mock_source)
        
        assert len(articles) == 1
        assert articles[0]['title'] == "Test Article"
        assert articles[0]['url'] == "https://example.com/article"
    
    def test_get_scraping_stats(self, scraper):
        """Test obtención de estadísticas de scraping"""
        with mock.patch('backend.scraper.Article') as mock_article, \
             mock.patch('backend.scraper.Source') as mock_source, \
             mock.patch('backend.scraper.ScrapingJob') as mock_job:
            
            # Mock query results
            mock_article.query.count.return_value = 100
            mock_article.query.filter.return_value.count.return_value = 50
            mock_source.query.filter.return_value.count.return_value = 5
            mock_job.query.order_by.return_value.first.return_value = None
            
            stats = scraper.get_scraping_stats()
            
            assert 'total_articles' in stats
            assert 'articles_last_24h' in stats
            assert 'sources_active' in stats
            assert stats['total_articles'] == 100
            assert stats['articles_last_24h'] == 50
            assert stats['sources_active'] == 5
