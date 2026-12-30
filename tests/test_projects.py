"""
Tests for Projects CRUD endpoints
"""

import json
import pytest


class TestProjectsScan:
    """Tests for /api/v1/projects/scan"""

    def test_scan_returns_200(self, client, auth_headers):
        """Scan should return 200 with a projects list."""
        resp = client.get('/api/v1/projects/scan', headers=auth_headers)
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'projects' in data
        assert isinstance(data['projects'], list)

    def test_scan_without_auth(self, client):
        """Scan should fail without auth if configured."""
        resp = client.get('/api/v1/projects/scan')
        # May return 401 or 200 depending on whether auth is configured
        assert resp.status_code in (200, 401)


class TestProjectsSave:
    """Tests for /api/v1/projects/save"""

    def test_save_missing_id(self, client, auth_headers):
        """Save without project ID should return 400."""
        resp = client.post(
            '/api/v1/projects/save',
            headers={**auth_headers, 'Content-Type': 'application/json'},
            json={"clientName": "Test Client"}
        )
        assert resp.status_code == 400
        data = resp.get_json()
        assert 'error' in data

    def test_save_nonexistent_project(self, client, auth_headers):
        """Save to a non-existent project should return 404."""
        resp = client.post(
            '/api/v1/projects/save',
            headers={**auth_headers, 'Content-Type': 'application/json'},
            json={"id": "nonexistent_project_9999", "clientName": "Ghost"}
        )
        assert resp.status_code == 404


class TestSaveNeverErasesData:
    """A save must not drop what the app did not load or cannot decrypt."""

    LOGIN = [{'id': '1', 'service': 'wp', 'username': 'u', 'password': 'fake'}]

    @pytest.fixture
    def store(self, tmp_path, monkeypatch):
        import base64
        import api.shared as shared
        auth = tmp_path / 'auth.json'
        monkeypatch.setattr(shared, 'AUTH_FILE', auth)

        def use_password(pwd, salt):
            auth.write_text(json.dumps({'salt': base64.b64encode(salt).decode()}))
            monkeypatch.setattr(shared, 'current_password', pwd)

        use_password('first-pass', b'a' * 16)
        shared.use_password = use_password
        yield shared
        del shared.use_password

    def raw(self, path):
        return json.loads((path / '.99_Admin' / 'project.json').read_text())

    def test_links_survive_scan_then_save(self, client, auth_headers):
        client.post('/api/v1/files/create', headers=auth_headers,
                    json={'clientName': 'Links Demo', 'status': 'En cours'})
        pid = '1. En cours/Links Demo'
        links = {'figma': 'https://figma.com/x'}
        client.post('/api/v1/projects/save', headers=auth_headers, json={'id': pid, 'links': links})

        def scan():
            projects = client.get('/api/v1/projects/scan', headers=auth_headers).get_json()['projects']
            return next(p for p in projects if p['id'] == pid)

        assert scan()['links'] == links
        client.post('/api/v1/projects/save', headers=auth_headers, json=scan())
        assert scan()['links'] == links

    def test_absent_links_kept_but_empty_links_clear(self, store, tmp_path):
        store.save_project_data_file(tmp_path, {'links': {'figma': 'x'}, 'privateNotes': 'note'})
        store.save_project_data_file(tmp_path, {'tasks': []})
        loaded = store.load_project_data(tmp_path)
        assert loaded['links'] == {'figma': 'x'} and loaded['privateNotes'] == 'note'
        store.save_project_data_file(tmp_path, {'links': {}})
        assert store.load_project_data(tmp_path)['links'] == {}

    def test_locked_credentials_survive_saves_after_password_reset(self, store, tmp_path):
        store.save_project_data_file(tmp_path, {'credentials': self.LOGIN})
        blob = self.raw(tmp_path)['_encrypted_credentials']

        store.use_password('second-pass', b'b' * 16)
        locked = store.load_project_data(tmp_path)
        assert locked['credentials'] == [] and locked['credentialsLocked'] is True
        store.save_project_data_file(tmp_path, locked)
        assert self.raw(tmp_path)['_encrypted_credentials'] == blob

        # New logins can still be added; the old ones stay stored beside them.
        new = [{**self.LOGIN[0], 'password': 'new'}]
        store.save_project_data_file(tmp_path, {'credentials': new})
        store.save_project_data_file(tmp_path, store.load_project_data(tmp_path))
        assert self.raw(tmp_path)['_locked_credentials'] == [blob]
        assert store.load_project_data(tmp_path)['credentials'] == new

    def test_old_password_unlocks_again(self, store, tmp_path):
        store.save_project_data_file(tmp_path, {'credentials': self.LOGIN})
        store.use_password('second-pass', b'b' * 16)
        store.save_project_data_file(tmp_path, store.load_project_data(tmp_path))
        store.use_password('first-pass', b'a' * 16)
        loaded = store.load_project_data(tmp_path)
        assert loaded['credentials'] == self.LOGIN and not loaded.get('credentialsLocked')

    def test_deleting_all_credentials_still_works(self, store, tmp_path):
        store.save_project_data_file(tmp_path, {'credentials': self.LOGIN})
        store.save_project_data_file(tmp_path, {'credentials': []})
        assert store.load_project_data(tmp_path)['credentials'] == []

    def test_unreadable_project_file_is_set_aside(self, store, tmp_path):
        admin = tmp_path / '.99_Admin'
        admin.mkdir()
        (admin / 'project.json').write_text('{broken')
        store.save_project_data_file(tmp_path, {'tasks': []})
        assert [p.read_text() for p in admin.glob('project.unreadable-*.json')] == ['{broken']


class TestProjectsMove:
    """Tests for /api/v1/projects/move"""

    def test_move_missing_project(self, client, auth_headers):
        """Moving a non-existent project should return 404."""
        resp = client.post(
            '/api/v1/projects/move',
            headers={**auth_headers, 'Content-Type': 'application/json'},
            json={"clientName": "NonExistentClient99", "newStatus": "Active"}
        )
        assert resp.status_code == 404


class TestProjectsDelete:
    """Tests for /api/v1/projects/delete"""

    def test_delete_missing_params(self, client, auth_headers):
        """Delete without params should return 400."""
        resp = client.delete(
            '/api/v1/projects/delete',
            headers=auth_headers
        )
        assert resp.status_code == 400

    def test_delete_nonexistent_project(self, client, auth_headers):
        """Delete a non-existent project by ID should return an error."""
        resp = client.delete(
            '/api/v1/projects/delete?id=ghost_project_99',
            headers=auth_headers
        )
        # Returns 400 if path doesn't resolve safely, or 404/500
        assert resp.status_code in (400, 404, 500)


class TestProjectsWorkspace:
    """Tests for GET /api/v1/projects/workspace"""

    def test_workspace_requires_auth_when_configured(self, client):
        resp = client.get('/api/v1/projects/workspace')
        assert resp.status_code in (200, 401)

    def test_workspace_with_auth(self, client, auth_headers):
        resp = client.get('/api/v1/projects/workspace', headers=auth_headers)
        assert resp.status_code == 200
        data = resp.get_json()
        assert 'clientDataPath' in data
        assert 'clientDataPathExists' in data
        assert 'clientFolderCount' in data
        assert 'sqliteDatabasePath' in data
