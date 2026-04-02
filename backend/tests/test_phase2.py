"""Phase 2 backend tests: AI Hub, Social, Analytics"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

@pytest.fixture(scope="module")
def auth_session():
    session = requests.Session()
    resp = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@crownquest.app", "password": "admin123"
    })
    assert resp.status_code == 200, f"Login failed: {resp.text}"
    return session

# --- AI Hub ---

class TestAIHub:
    """AI Hub session and message tests"""

    def test_get_ai_sessions(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/ai/sessions")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        print(f"AI sessions count: {len(data)}")

    def test_create_ai_session(self, auth_session):
        # Field is ai_agent, not agent_id
        resp = auth_session.post(f"{BASE_URL}/api/ai/sessions", json={"ai_agent": "crownai"})
        assert resp.status_code in [200, 201]
        data = resp.json()
        assert "_id" in data or "id" in data
        print(f"Created session: {data.get('_id') or data.get('id')}")

    def test_create_and_get_session(self, auth_session):
        resp = auth_session.post(f"{BASE_URL}/api/ai/sessions", json={"ai_agent": "astra"})
        assert resp.status_code in [200, 201]
        session_id = resp.json().get("_id") or resp.json().get("id")
        assert session_id is not None

        list_resp = auth_session.get(f"{BASE_URL}/api/ai/sessions")
        assert list_resp.status_code == 200
        sessions = list_resp.json()
        ids = [s.get("_id") or s.get("id") for s in sessions]
        assert session_id in ids, f"Session {session_id} not found in list"

    def test_delete_ai_session(self, auth_session):
        resp = auth_session.post(f"{BASE_URL}/api/ai/sessions", json={"ai_agent": "qubit"})
        assert resp.status_code in [200, 201]
        session_id = resp.json().get("_id") or resp.json().get("id")

        del_resp = auth_session.delete(f"{BASE_URL}/api/ai/sessions/{session_id}")
        assert del_resp.status_code in [200, 204]

        # Verify deleted
        list_resp = auth_session.get(f"{BASE_URL}/api/ai/sessions")
        ids = [s.get("_id") or s.get("id") for s in list_resp.json()]
        assert session_id not in ids, "Session still exists after deletion"

    def test_send_message_to_session(self, auth_session):
        resp = auth_session.post(f"{BASE_URL}/api/ai/sessions", json={"ai_agent": "crownai"})
        assert resp.status_code in [200, 201]
        session_id = resp.json().get("_id") or resp.json().get("id")

        # Send message
        msg_resp = auth_session.post(
            f"{BASE_URL}/api/ai/sessions/{session_id}/messages",
            json={"content": "Hello, what can you help me with?"}
        )
        assert msg_resp.status_code in [200, 201]
        data = msg_resp.json()
        print(f"AI response keys: {list(data.keys()) if isinstance(data, dict) else data}")


# --- Social ---

class TestSocial:
    """Social features: friends, leaderboard, messages"""

    def test_get_friends(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/social/friends")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        print(f"Friends count: {len(data)}")

    def test_get_leaderboard(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/social/leaderboard")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        if len(data) > 0:
            assert "rank" in data[0] or "weekly_xp" in data[0], f"Missing fields: {data[0].keys()}"
        print(f"Leaderboard entries: {len(data)}")

    def test_search_users(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/social/search?q=admin")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        print(f"Search results: {len(data)}")

    def test_get_friend_requests(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/social/friend-requests")
        assert resp.status_code == 200
        data = resp.json()
        # Returns {incoming: [], outgoing: []} or list
        assert isinstance(data, (list, dict))
        if isinstance(data, dict):
            assert "incoming" in data or "outgoing" in data


# --- Analytics ---

class TestAnalytics:
    """Analytics overview endpoint"""

    def test_get_analytics_overview(self, auth_session):
        resp = auth_session.get(f"{BASE_URL}/api/analytics/overview")
        assert resp.status_code == 200
        data = resp.json()
        assert "daily_data" in data, f"Missing daily_data: {data.keys()}"
        assert "subjects" in data, f"Missing subjects: {data.keys()}"
        assert "level" in data, f"Missing level: {data.keys()}"
        print(f"Analytics data keys: {list(data.keys())}")

    def test_get_analytics_with_period(self, auth_session):
        for period in ["today", "week", "month", "all"]:
            resp = auth_session.get(f"{BASE_URL}/api/analytics/overview?period={period}")
            assert resp.status_code == 200, f"Failed for period={period}: {resp.text}"
