import unittest

from beautymanager import create_app
from beautymanager.extensions import db


class BeautyManagerWorkflowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "JWT_SECRET_KEY": "test-secret-key-with-at-least-thirty-two-bytes",
            }
        )
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()

    def tearDown(self) -> None:
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.engine.dispose()

    def _json(self, method: str, path: str, payload: dict | None = None, token: str | None = None):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        return getattr(self.client, method)(
            path,
            json=payload,
            headers=headers,
        )

    def _bootstrap(self) -> str:
        response = self._json(
            "post",
            "/api/v1/auth/bootstrap",
            {
                "name": "Ana Profissional",
                "email": "ana@example.com",
                "position": "Cabeleireira",
                "password": "secure-pass-123",
            },
        )
        self.assertEqual(response.status_code, 201)
        return response.json["access_token"]

    def test_bootstrap_is_one_time_and_protected_catalog_requires_token(self) -> None:
        token = self._bootstrap()
        second_bootstrap = self._json(
            "post",
            "/api/v1/auth/bootstrap",
            {
                "name": "Outra pessoa",
                "email": "outra@example.com",
                "position": "Profissional",
                "password": "secure-pass-123",
            },
        )
        self.assertEqual(second_bootstrap.status_code, 409)
        self.assertEqual(self._json("get", "/api/v1/customers").status_code, 401)
        self.assertEqual(self._json("get", "/api/v1/customers", token=token).status_code, 200)
        login = self._json(
            "post",
            "/api/v1/auth/login",
            {"email": "ana@example.com", "password": "secure-pass-123"},
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(
            self._json(
                "post",
                "/api/v1/auth/login",
                {"email": "ana@example.com", "password": "wrong-password"},
            ).status_code,
            401,
        )

    def test_appointment_checks_specialties_conflicts_and_attendance_history(self) -> None:
        token = self._bootstrap()
        specialty = self._json(
            "post", "/api/v1/specialties", {"name": "Cabeleireiro"}, token
        ).json
        employee = self._json(
            "patch",
            "/api/v1/employees/1",
            {
                "name": "Ana Profissional",
                "phone": "",
                "email": "ana@example.com",
                "position": "Cabeleireira",
                "specialty_ids": [specialty["id"]],
            },
            token,
        )
        self.assertEqual(employee.status_code, 200)
        customer = self._json(
            "post",
            "/api/v1/customers",
            {"name": "Cliente Exemplo", "phone": "11999999999", "email": "cliente@example.com"},
            token,
        ).json
        category = self._json(
            "post", "/api/v1/categories", {"name": "Cabelos"}, token
        ).json
        service = self._json(
            "post",
            "/api/v1/services",
            {
                "name": "Corte",
                "description": "",
                "duration_minutes": 60,
                "price": "80.00",
                "category_id": category["id"],
                "specialty_ids": [specialty["id"]],
            },
            token,
        ).json
        appointment_payload = {
            "customer_id": customer["id"],
            "items": [
                {
                    "service_id": service["id"],
                    "employee_id": 1,
                    "starts_at": "2026-12-01T10:00:00",
                }
            ],
        }
        appointment = self._json(
            "post", "/api/v1/appointments", appointment_payload, token
        )
        self.assertEqual(appointment.status_code, 201)
        appointment_id = appointment.json["id"]
        self.assertEqual(
            self._json("post", f"/api/v1/appointments/{appointment_id}/confirm", token=token).status_code,
            200,
        )
        rescheduled = self._json(
            "patch",
            f"/api/v1/appointments/{appointment_id}",
            {
                **appointment_payload,
                "notes": "Horário ajustado",
                "items": [
                    {
                        "service_id": service["id"],
                        "employee_id": 1,
                        "starts_at": "2026-12-01T11:00:00",
                    }
                ],
            },
            token,
        )
        self.assertEqual(rescheduled.status_code, 200)
        self.assertEqual(rescheduled.json["status"], "confirmed")
        self.assertEqual(
            self._json("get", "/api/v1/availability?service_id=1&starts_at=2026-12-01T10:00:00", token=token).json,
            [{"id": 1, "name": "Ana Profissional"}],
        )
        self.assertEqual(
            self._json("get", "/api/v1/availability?service_id=1&starts_at=2026-12-01T11:00:00", token=token).json,
            [],
        )
        conflict_payload = {
            **appointment_payload,
            "items": [
                {
                    "service_id": service["id"],
                    "employee_id": 1,
                    "starts_at": "2026-12-01T11:00:00",
                }
            ],
        }
        conflict = self._json("post", "/api/v1/appointments", conflict_payload, token)
        self.assertEqual(conflict.status_code, 409)

        attendance = self._json(
            "post", "/api/v1/attendances", {"appointment_id": appointment_id}, token
        )
        self.assertEqual(attendance.status_code, 201)
        completed = self._json(
            "patch",
            f"/api/v1/attendances/{attendance.json['id']}/complete",
            {"notes": "Atendimento concluido"},
            token,
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.json["status"], "completed")
        history = self._json("get", "/api/v1/history?customer_id=1", token=token)
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.json), 1)
        year_history = self._json("get", "/api/v1/history?year=2026", token=token)
        self.assertEqual(len(year_history.json), 1)
        old_history = self._json("get", "/api/v1/history?year=2025", token=token)
        self.assertEqual(old_history.json, [])


if __name__ == "__main__":
    unittest.main()
