"""
Tests for Authentication endpoints
"""

import pytest


class TestAuthCheck:
    """Tests for /api/v1/auth/check"""
    
    def test_auth_check_returns_200(self, client):
        """Auth check should always return 200."""
        resp = client.get('/api/v1/auth/check')
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'configured' in data
        assert 'authenticated' in data

    def test_auth_check_unauthenticated(self, client):
        """Without token, should not be authenticated."""
        resp = client.get('/api/v1/auth/check')
        data = resp.get_json()
        assert data['authenticated'] is False


class TestAuthSetup:
    """Tests for /api/v1/auth/setup"""

    def test_setup_short_password_rejected(self, client):
        """Password shorter than 6 chars should be rejected."""
        resp = client.post('/api/v1/auth/setup', json={'password': '123'})
        assert resp.status_code == 400

    def test_setup_valid_password(self, client):
        """Valid password should create session."""
        resp = client.post('/api/v1/auth/setup', json={'password': 'test123456'})
        # Could be 200 (success) or 400 (already configured)
        data = resp.get_json()
        if resp.status_code == 200:
            assert data.get('success') is True
            assert 'token' in data


class TestAuthLogin:
    """Tests for /api/v1/auth/login"""

    def test_login_wrong_password(self, client):
        """Wrong password should return 401."""
        resp = client.post('/api/v1/auth/login', json={'password': 'wrong_password_here'})
        # Either 401 (wrong password) or 400 (not configured)
        assert resp.status_code in (400, 401)

    def test_login_returns_token(self, client, auth_token):
        """Correct login should return a token."""
        assert auth_token is not None
        assert len(auth_token) > 20


class TestAuthLogout:
    """Tests for /api/v1/auth/logout"""

    def test_logout(self, client, auth_headers):
        """Logout should succeed."""
        resp = client.post('/api/v1/auth/logout', headers=auth_headers)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data.get('success') is True


class TestProtectedEndpoints:
    """Tests that protected endpoints require authentication"""

    def test_version_requires_auth(self, client):
        """Version endpoint should require auth."""
        resp = client.get('/api/v1/version')
        # Either 401 (no token) or 200 (if auth not configured)
        assert resp.status_code in (200, 401)

    def test_version_with_auth(self, client, auth_headers):
        """Version endpoint should work with valid token."""
        resp = client.get('/api/v1/version', headers=auth_headers)
        assert resp.status_code == 200


class TestPublicTunnelIsolation:
    """The Cloudflare tunnel forwards the whole server from 127.0.0.1."""

    TUNNEL_REQUESTS = [
        {'headers': {'Host': 'demo.trycloudflare.test'}},
        {'headers': {'Cf-Connecting-Ip': '203.0.113.9'}},
        {'headers': {'X-Forwarded-For': '203.0.113.9'}},
    ]

    @pytest.mark.parametrize('kwargs', TUNNEL_REQUESTS)
    def test_reset_and_admin_api_refused(self, client, auth_token, kwargs):
        import api.auth_bp as auth_mod
        reset = client.post('/api/v1/auth/reset', json={'confirm': 'RESET'}, **kwargs)
        assert reset.status_code == 403
        assert auth_mod.AUTH_FILE.exists()
        for path in ('projects/scan', 'auth/check', 'oauth/google/status', 'portal/tunnel-status',
                     'portal/deliverables/x', 'ai/check-status'):
            assert client.get(f'/api/v1/{path}', **kwargs).status_code == 403, path

    @pytest.mark.parametrize('kwargs', TUNNEL_REQUESTS)
    def test_client_portal_still_reachable(self, client, kwargs):
        resp = client.get('/api/v1/portal/unknown-share-token/check', **kwargs)
        assert resp.status_code == 404
        assert resp.get_json() == {'exists': False}
        assert client.get('/portal/unknown-share-token', **kwargs).status_code == 200

    def test_file_extension_does_not_skip_auth(self, client, auth_token, monkeypatch):
        import franck_server
        import api.auth_bp as auth_mod
        monkeypatch.setattr(franck_server, 'AUTH_FILE', auth_mod.AUTH_FILE)
        assert client.get('/api/v1/portal/updates/x.png').status_code == 401

    def test_local_reset_sets_password_file_aside(self, client, auth_token):
        import api.auth_bp as auth_mod
        path = auth_mod.AUTH_FILE
        salt_before = path.read_text()
        assert client.post('/api/v1/auth/reset', json={'confirm': 'RESET'}).status_code == 200
        assert not path.exists()
        kept = list(path.parent.glob('.marion_auth.previous-*.json'))
        assert salt_before in [k.read_text() for k in kept]
        for k in kept:
            k.unlink()


class TestV1Health:
    """Tests for /api/v1/health (public endpoint)"""

    def test_health_returns_200(self, client):
        """Health check should always return 200 without auth."""
        resp = client.get('/api/v1/health')
        assert resp.status_code == 200
        data = resp.get_json()
        assert data.get('status') == 'healthy'
        assert 'version' in data
        assert 'uptime_seconds' in data

    def test_v1_version_returns_200(self, client):
        """V1 version should return 200 without auth."""
        resp = client.get('/api/v1/version')
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'version' in data
        assert 'name' in data
        assert 'clientDataPath' in data
        assert 'clientDataPathExists' in data
        assert 'clientFolderCount' in data
        assert 'sqliteDatabasePath' in data
        assert 'appInstallationRoot' in data
        assert 'staticFolderResolved' in data
        assert 'settingsBundleBuiltAt' in data
