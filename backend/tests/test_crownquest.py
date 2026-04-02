"""CrownQuest Backend API Tests"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

# Test user credentials
ADMIN_EMAIL = "admin@crownquest.app"
ADMIN_PASSWORD = "admin123"
TEST_EMAIL = f"TEST_user_{int(time.time())}@test.com"
TEST_PASSWORD = "testpass123"
TEST_USERNAME = f"testuser{int(time.time())}"

session = requests.Session()
session.headers.update({"Content-Type": "application/json"})


class TestAuth:
    """Authentication endpoint tests"""

    def test_register_new_user(self):
        resp = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": TEST_EMAIL,
            "username": TEST_USERNAME,
            "password": TEST_PASSWORD
        })
        assert resp.status_code == 200, f"Register failed: {resp.text}"
        data = resp.json()
        assert data["email"] == TEST_EMAIL.lower()
        assert data["username"] == TEST_USERNAME
        assert "level" in data
        print(f"PASS: Register returned user {data['email']}")

    def test_login_admin(self):
        resp = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert resp.status_code == 200, f"Login failed: {resp.text}"
        data = resp.json()
        assert data["email"] == ADMIN_EMAIL
        assert "level" in data
        # Check cookies set
        assert "access_token" in resp.cookies or session.cookies.get("access_token")
        print(f"PASS: Admin login success, level={data.get('level')}")

    def test_login_invalid_credentials(self):
        s = requests.Session()
        resp = s.post(f"{BASE_URL}/api/auth/login", json={
            "email": "wrong@test.com",
            "password": "wrongpass"
        })
        assert resp.status_code == 401
        print("PASS: Invalid credentials return 401")

    def test_get_me_authenticated(self):
        # Login first
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        resp = session.get(f"{BASE_URL}/api/auth/me")
        assert resp.status_code == 200, f"GET /me failed: {resp.text}"
        data = resp.json()
        assert data["email"] == ADMIN_EMAIL
        print(f"PASS: /auth/me returns user data")

    def test_get_me_unauthenticated(self):
        s = requests.Session()
        resp = s.get(f"{BASE_URL}/api/auth/me")
        assert resp.status_code == 401
        print("PASS: Unauthenticated /me returns 401")

    def test_logout(self):
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        resp = session.post(f"{BASE_URL}/api/auth/logout")
        assert resp.status_code == 200
        data = resp.json()
        assert "message" in data
        print("PASS: Logout success")


class TestGamification:
    """Gamification endpoint tests"""

    @pytest.fixture(autouse=True)
    def login(self):
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })

    def test_get_gamification_stats(self):
        resp = session.get(f"{BASE_URL}/api/gamification/stats")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert "xp" in data
        assert "level" in data
        assert "rank_tier" in data
        assert "xp_in_level" in data
        assert "xp_for_next_level" in data
        print(f"PASS: Gamification stats: level={data['level']}, xp={data['xp']}, rank={data['rank_tier']}")

    def test_get_missions(self):
        resp = session.get(f"{BASE_URL}/api/gamification/missions")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert isinstance(data, list)
        assert len(data) >= 3, f"Expected >=3 missions, got {len(data)}"
        mission = data[0]
        assert "title" in mission
        assert "target" in mission
        assert "current" in mission
        print(f"PASS: Got {len(data)} daily missions")

    def test_get_leaderboard(self):
        resp = session.get(f"{BASE_URL}/api/gamification/leaderboard")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert isinstance(data, list)
        assert len(data) > 0
        entry = data[0]
        assert "rank" in entry
        assert "username" in entry
        assert "xp" in entry
        print(f"PASS: Leaderboard has {len(data)} entries")


class TestPlanner:
    """Study Planner CRUD tests"""

    @pytest.fixture(autouse=True)
    def login(self):
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })

    def test_create_task(self):
        resp = session.post(f"{BASE_URL}/api/planner/tasks", json={
            "title": "TEST_Task_pytest",
            "subject": "Math",
            "date": "2026-02-15",
            "status": "not_started",
            "notes": "pytest test"
        })
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert data["title"] == "TEST_Task_pytest"
        assert "_id" in data
        TestPlanner.task_id = data["_id"]
        print(f"PASS: Task created with id={data['_id']}")

    def test_get_tasks(self):
        resp = session.get(f"{BASE_URL}/api/planner/tasks")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert isinstance(data, list)
        print(f"PASS: Got {len(data)} tasks")

    def test_update_task_status(self):
        if not hasattr(TestPlanner, "task_id"):
            pytest.skip("No task_id from create test")
        resp = session.put(f"{BASE_URL}/api/planner/tasks/{TestPlanner.task_id}", json={
            "status": "completed"
        })
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert data["task"]["status"] == "completed"
        assert data.get("xp_gained", 0) == 25
        print(f"PASS: Task updated to completed, xp_gained={data.get('xp_gained')}")

    def test_delete_task(self):
        if not hasattr(TestPlanner, "task_id"):
            pytest.skip("No task_id")
        resp = session.delete(f"{BASE_URL}/api/planner/tasks/{TestPlanner.task_id}")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        print("PASS: Task deleted")


class TestTimer:
    """Study Timer tests"""

    @pytest.fixture(autouse=True)
    def login(self):
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })

    def test_create_session(self):
        resp = session.post(f"{BASE_URL}/api/timer/sessions", json={
            "subject": "Physics",
            "duration_minutes": 30,
            "session_type": "regular"
        })
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert "session" in data
        assert "xp_earned" in data
        assert data["xp_earned"] > 0
        print(f"PASS: Timer session created, xp_earned={data['xp_earned']}")

    def test_get_timer_stats(self):
        resp = session.get(f"{BASE_URL}/api/timer/stats")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert "today_minutes" in data
        assert "week_minutes" in data
        assert "subjects" in data
        print(f"PASS: Timer stats: today={data['today_minutes']}min")

    def test_get_sessions(self):
        resp = session.get(f"{BASE_URL}/api/timer/sessions")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert isinstance(data, list)
        print(f"PASS: Got {len(data)} sessions")


class TestProfile:
    """User profile tests"""

    @pytest.fixture(autouse=True)
    def login(self):
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })

    def test_get_profile(self):
        resp = session.get(f"{BASE_URL}/api/users/profile")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        data = resp.json()
        assert "username" in data
        assert "rank_tier" in data
        assert "xp_in_level" in data
        print(f"PASS: Profile: username={data['username']}, rank={data['rank_tier']}")

    def test_update_profile(self):
        resp = session.put(f"{BASE_URL}/api/users/profile", json={
            "username": "adminupdated"
        })
        assert resp.status_code == 200, f"Failed: {resp.text}"
        # Restore original username
        session.put(f"{BASE_URL}/api/users/profile", json={"username": "admin"})
        print("PASS: Profile updated")
