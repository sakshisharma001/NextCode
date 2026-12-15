import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_db
from app.main import app
from app.models import Base


class AuthAndRbacTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)

        def override_get_db():
            db = TestingSession()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=self.engine)
        self.engine.dispose()

    def test_unauthenticated_requests_rejected_with_401(self) -> None:
        resp = self.client.get("/sheets")
        self.assertEqual(resp.status_code, 401)
        resp_me = self.client.get("/auth/me")
        self.assertEqual(resp_me.status_code, 401)

    def test_signup_login_duplicate_and_rbac(self) -> None:
        # Student signup
        s_resp = self.client.post(
            "/auth/signup",
            json={
                "name": "Student One",
                "email": "student1@nextcode.dev",
                "password": "password123",
                "role": "student",
            },
        )
        self.assertEqual(s_resp.status_code, 201)
        student_token = s_resp.json()["access_token"]

        # Duplicate signup blocked
        dup = self.client.post(
            "/auth/signup",
            json={
                "name": "Dup",
                "email": "student1@nextcode.dev",
                "password": "password123",
                "role": "student",
            },
        )
        self.assertEqual(dup.status_code, 409)

        # Wrong password blocked
        bad_login = self.client.post(
            "/auth/login",
            json={"email": "student1@nextcode.dev", "password": "wrong"},
        )
        self.assertEqual(bad_login.status_code, 401)

        # Valid login + /auth/me
        good_login = self.client.post(
            "/auth/login",
            json={"email": "student1@nextcode.dev", "password": "password123"},
        )
        self.assertEqual(good_login.status_code, 200)
        me = self.client.get("/auth/me", headers={"Authorization": f"Bearer {student_token}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["role"], "student")

        # RBAC: Student cannot access Teacher insights (403 Forbidden)
        forbidden = self.client.get(
            "/learning/teacher/insights",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        self.assertEqual(forbidden.status_code, 403)

        # Teacher demo login succeeds on Teacher insights
        t_resp = self.client.post("/auth/demo-login", json={"role": "teacher"})
        self.assertEqual(t_resp.status_code, 200)
        teacher_token = t_resp.json()["access_token"]
        allowed = self.client.get(
            "/learning/teacher/insights",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        self.assertEqual(allowed.status_code, 200)


if __name__ == "__main__":
    unittest.main()
