"""Lumiqo Backend API test suite - comprehensive coverage for auth, centres, bookings,
reviews, notifications, locations/subjects, analytics, AI recommendations & authorization."""

import os
import uuid
import time
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get public EXPO backend URL (ingress mapped)
load_dotenv(Path("/app/frontend/.env"))
BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not configured")

SA_EMAIL = "superadmin@lumiqo.com"
SA_PASS = "lumiqo2025"
CA_EMAIL = "centre@lumiqo.com"
CA_PASS = "centre2025"

API = f"{BASE_URL}/api"

# ---------- Shared state for cross-test data ----------
state = {}


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


# ======================= HEALTH =======================
class TestHealth:
    def test_root(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("ok") is True
        assert data.get("app") == "Lumiqo"


# ======================= AUTH =======================
class TestAuth:
    def test_login_super_admin(self):
        r = requests.post(f"{API}/auth/login", json={"email": SA_EMAIL, "password": SA_PASS})
        assert r.status_code == 200, r.text
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == "super_admin"
        assert data["user"]["email"] == SA_EMAIL
        state["sa_token"] = data["access_token"]
        state["sa_user"] = data["user"]

    def test_login_centre_admin(self):
        r = requests.post(f"{API}/auth/login", json={"email": CA_EMAIL, "password": CA_PASS})
        assert r.status_code == 200, r.text
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == "centre_admin"
        state["ca_token"] = data["access_token"]
        state["ca_user"] = data["user"]

    def test_me_returns_user(self):
        r = requests.get(f"{API}/auth/me", headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        u = r.json()
        assert u["email"] == SA_EMAIL
        assert u["role"] == "super_admin"
        # Make sure password_hash is not leaked
        assert "password_hash" not in u

    def test_register_customer(self):
        email = f"test_customer_{uuid.uuid4().hex[:8]}@example.com"
        r = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "custpass123", "name": "TEST Customer",
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == "customer"
        assert data["user"]["email"] == email
        state["cust_token"] = data["access_token"]
        state["cust_user"] = data["user"]
        state["cust_email"] = email

    # Negative tests
    def test_login_invalid_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": SA_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_login_nonexistent_user(self):
        r = requests.post(f"{API}/auth/login", json={"email": "nouser@x.com", "password": "x"})
        assert r.status_code == 401

    def test_duplicate_register(self):
        r = requests.post(f"{API}/auth/register", json={
            "email": state["cust_email"], "password": "x", "name": "dup",
        })
        assert r.status_code == 400

    def test_register_as_super_admin_blocked(self):
        r = requests.post(f"{API}/auth/register", json={
            "email": f"hacker_{uuid.uuid4().hex[:6]}@x.com",
            "password": "xx", "name": "Hack", "role": "super_admin",
        })
        assert r.status_code == 403

    def test_register_as_centre_admin_blocked(self):
        # NEW iteration 2: self-registration of centre_admin role is forbidden
        r = requests.post(f"{API}/auth/register", json={
            "email": f"hacker_ca_{uuid.uuid4().hex[:6]}@x.com",
            "password": "xx", "name": "HackCA", "role": "centre_admin",
        })
        assert r.status_code == 403

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ======================= LOCATIONS & SUBJECTS (seeded) =======================
class TestMasterData:
    def test_locations_seeded(self):
        r = requests.get(f"{API}/locations")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 8
        names = [d["name"] for d in data]
        assert "Andheri" in names

    def test_subjects_seeded(self):
        r = requests.get(f"{API}/subjects")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 10
        names = [d["name"] for d in data]
        assert "Mathematics" in names

    def test_add_location_super_admin(self):
        name = f"TEST_Loc_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{API}/locations", json={"name": name},
                          headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        state["test_loc_id"] = r.json()["id"]
        # verify via GET
        r2 = requests.get(f"{API}/locations")
        assert any(d["name"] == name for d in r2.json())

    def test_add_location_forbidden_for_customer(self):
        r = requests.post(f"{API}/locations", json={"name": "X"},
                          headers=auth_header(state["cust_token"]))
        assert r.status_code == 403

    def test_add_subject_super_admin(self):
        name = f"TEST_Sub_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{API}/subjects", json={"name": name},
                          headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        state["test_sub_id"] = r.json()["id"]

    def test_delete_location(self):
        r = requests.delete(f"{API}/locations/{state['test_loc_id']}",
                            headers=auth_header(state["sa_token"]))
        assert r.status_code == 200

    def test_delete_subject(self):
        r = requests.delete(f"{API}/subjects/{state['test_sub_id']}",
                            headers=auth_header(state["sa_token"]))
        assert r.status_code == 200


# ======================= CENTRES =======================
class TestCentres:
    def test_list_centres_public(self):
        r = requests.get(f"{API}/centres")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_customer_cannot_create_centre(self):
        r = requests.post(f"{API}/centres", json={"name": "Bad", "location": "X"},
                          headers=auth_header(state["cust_token"]))
        assert r.status_code == 403

    def test_create_centre_as_centre_admin(self):
        payload = {
            "name": f"TEST Centre {uuid.uuid4().hex[:6]}",
            "tagline": "Premium test centre",
            "location": "Andheri",
            "phone": "9999999999",
            "email": "centre_test@x.com",
            "fee": "5000",
            "timing": "9-5",
            "about": "Testing centre",
            "classes": ["10th Std", "11th Std"],
            "subjects": ["Mathematics", "Physics"],
            "faculty": [{"name": "TEST Faculty", "degree": "MSc", "photo": ""}],
            "batches": [{"label": "Mon-Fri 4:00 PM", "seats": 20}],
        }
        r = requests.post(f"{API}/centres", json=payload,
                          headers=auth_header(state["ca_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == payload["name"]
        assert data["owner_id"] == state["ca_user"]["id"]
        assert data["status"] == "active"
        state["centre_id"] = data["id"]
        state["centre_name"] = data["name"]

        # Verify GET persisted
        r2 = requests.get(f"{API}/centres/{data['id']}")
        assert r2.status_code == 200
        assert r2.json()["name"] == payload["name"]

    def test_my_centre_owned(self):
        r = requests.get(f"{API}/centres/mine/owned",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        data = r.json()
        assert data is not None
        assert data["owner_id"] == state["ca_user"]["id"]

    def test_update_centre_as_owner(self):
        payload = {
            "name": state["centre_name"],
            "tagline": "Updated tagline",
            "location": "Bandra",
            "classes": ["10th Std"],
            "subjects": ["Mathematics"],
        }
        r = requests.put(f"{API}/centres/{state['centre_id']}", json=payload,
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        assert r.json()["tagline"] == "Updated tagline"
        # verify persisted
        r2 = requests.get(f"{API}/centres/{state['centre_id']}")
        assert r2.json()["location"] == "Bandra"

    def test_create_second_centre_for_auth_check(self):
        # Create a centre owned by super_admin so centre_admin cannot edit it
        payload = {"name": f"TEST SA Centre {uuid.uuid4().hex[:6]}", "location": "Powai"}
        r = requests.post(f"{API}/centres", json=payload,
                         headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        state["sa_centre_id"] = r.json()["id"]

    def test_centre_admin_cannot_edit_other_centre(self):
        payload = {"name": "Hacked", "location": "X"}
        r = requests.put(f"{API}/centres/{state['sa_centre_id']}", json=payload,
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 403

    def test_customer_cannot_change_status(self):
        r = requests.patch(f"{API}/centres/{state['centre_id']}/status",
                           json={"status": "suspended"},
                           headers=auth_header(state["cust_token"]))
        assert r.status_code == 403

    def test_super_admin_toggle_status(self):
        r = requests.patch(f"{API}/centres/{state['sa_centre_id']}/status",
                           json={"status": "suspended"},
                           headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        assert r.json()["status"] == "suspended"
        # Should be hidden from public listing
        r2 = requests.get(f"{API}/centres")
        ids = [c["id"] for c in r2.json()]
        assert state["sa_centre_id"] not in ids


# ======================= BOOKINGS =======================
class TestBookings:
    def test_create_booking_as_customer(self):
        payload = {
            "centre_id": state["centre_id"],
            "student_name": "TEST Student",
            "contact": "9999999999",
            "parent_email": "parent@x.com",
            "subject": "Mathematics",
            "class_level": "10th Std",
            "date": "2026-02-01",
        }
        r = requests.post(f"{API}/bookings", json=payload,
                          headers=auth_header(state["cust_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "pending"
        assert data["centre_name"] == state["centre_name"]
        assert data["user_id"] == state["cust_user"]["id"]
        state["booking_id"] = data["id"]

    def test_create_booking_anonymous(self):
        payload = {
            "centre_id": state["centre_id"],
            "student_name": "TEST Anon",
            "contact": "8888888888",
            "subject": "Physics",
            "class_level": "11th Std",
            "date": "2026-02-02",
        }
        r = requests.post(f"{API}/bookings", json=payload)
        assert r.status_code == 200
        assert r.json()["user_id"] is None

    def test_booking_invalid_centre(self):
        r = requests.post(f"{API}/bookings", json={
            "centre_id": "nope", "student_name": "x", "contact": "1",
            "subject": "x", "class_level": "x", "date": "2026-01-01",
        })
        assert r.status_code == 404

    def test_my_bookings(self):
        r = requests.get(f"{API}/bookings/mine", headers=auth_header(state["cust_token"]))
        assert r.status_code == 200
        data = r.json()
        assert any(b["id"] == state["booking_id"] for b in data)

    def test_centre_bookings_as_owner(self):
        r = requests.get(f"{API}/bookings/centre/{state['centre_id']}",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        assert len(r.json()) >= 2

    def test_centre_bookings_other_centre_forbidden(self):
        # centre_admin tries to access super admin's centre bookings
        r = requests.get(f"{API}/bookings/centre/{state['sa_centre_id']}",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 403

    def test_customer_cannot_view_centre_bookings(self):
        r = requests.get(f"{API}/bookings/centre/{state['centre_id']}",
                         headers=auth_header(state["cust_token"]))
        assert r.status_code == 403

    def test_update_booking_status_as_owner(self):
        r = requests.patch(f"{API}/bookings/{state['booking_id']}/status",
                           json={"status": "confirmed"},
                           headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        assert r.json()["status"] == "confirmed"
        # Verify notification created for customer
        r2 = requests.get(f"{API}/notifications", headers=auth_header(state["cust_token"]))
        assert any("confirmed" in n["title"].lower() for n in r2.json())

    def test_invalid_booking_status(self):
        r = requests.patch(f"{API}/bookings/{state['booking_id']}/status",
                           json={"status": "weird"},
                           headers=auth_header(state["ca_token"]))
        assert r.status_code == 400


# ======================= REVIEWS =======================
class TestReviews:
    def test_create_review(self):
        r = requests.post(f"{API}/reviews", json={
            "centre_id": state["centre_id"],
            "rating": 5,
            "comment": "TEST excellent centre",
        }, headers=auth_header(state["cust_token"]))
        assert r.status_code == 200
        data = r.json()
        assert data.get("ok") is True
        assert "id" in data
        state["review_id"] = data["id"]
        # Verify persisted with correct rating + user via list endpoint
        r2 = requests.get(f"{API}/reviews/centre/{state['centre_id']}")
        match = next((rv for rv in r2.json() if rv["id"] == state["review_id"]), None)
        assert match is not None
        assert match["rating"] == 5
        assert match["user_id"] == state["cust_user"]["id"]

    def test_centre_rating_updated(self):
        r = requests.get(f"{API}/centres/{state['centre_id']}")
        c = r.json()
        assert c["review_count"] >= 1
        assert c["rating"] == 5.0

    def test_list_reviews(self):
        r = requests.get(f"{API}/reviews/centre/{state['centre_id']}")
        assert r.status_code == 200
        assert any(rv["id"] == state["review_id"] for rv in r.json())

    def test_review_validation(self):
        r = requests.post(f"{API}/reviews", json={
            "centre_id": state["centre_id"], "rating": 10, "comment": "",
        }, headers=auth_header(state["cust_token"]))
        assert r.status_code == 422


# ======================= NOTIFICATIONS =======================
class TestNotifications:
    def test_list_notifications(self):
        r = requests.get(f"{API}/notifications", headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        data = r.json()
        # Centre admin should have received a booking notification
        assert any(n["type"] == "booking" for n in data)

    def test_mark_all_read(self):
        r = requests.post(f"{API}/notifications/read-all",
                          headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        # Verify unread count = 0
        r2 = requests.get(f"{API}/notifications", headers=auth_header(state["ca_token"]))
        assert all(n["read"] is True for n in r2.json())


# ======================= ANALYTICS =======================
class TestAnalytics:
    def test_platform_analytics(self):
        r = requests.get(f"{API}/analytics/platform",
                         headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        data = r.json()
        for k in ["total_centres", "active_centres", "total_bookings",
                  "confirmed_bookings", "pending_bookings", "total_users",
                  "daily_bookings"]:
            assert k in data
        assert data["total_centres"] >= 2
        assert data["total_bookings"] >= 2
        assert isinstance(data["daily_bookings"], list)

    def test_platform_analytics_forbidden(self):
        r = requests.get(f"{API}/analytics/platform",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 403

    def test_centre_analytics(self):
        r = requests.get(f"{API}/analytics/centre",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        data = r.json()
        assert data["has_centre"] is True
        assert data["total_bookings"] >= 2
        assert data["confirmed_bookings"] >= 1
        assert "by_subject" in data


# ======================= AI RECOMMENDATIONS =======================
class TestRecommendations:
    def test_recommendations_basic(self):
        r = requests.post(f"{API}/recommendations", json={
            "class_level": "10th Std", "subjects": ["Mathematics"], "location": "Bandra",
        }, timeout=60)
        assert r.status_code == 200
        data = r.json()
        assert "recommendations" in data
        assert "summary" in data
        # Either AI or fallback returns up to 3 with "why"
        assert len(data["recommendations"]) <= 3
        for c in data["recommendations"]:
            assert "why" in c
            assert "id" in c

    def test_recommendations_no_match(self):
        r = requests.post(f"{API}/recommendations", json={
            "class_level": "ZZZ", "subjects": [], "location": "NonExistent",
        })
        assert r.status_code == 200
        assert r.json()["recommendations"] == []


# ======================= REVIEW UPSERT (iteration 2) =======================
class TestReviewUpsert:
    """A second review by same user on same centre should UPDATE, not duplicate."""

    def test_second_review_updates_in_place(self):
        # First review (rating 5) was created in TestReviews.test_create_review
        # Now post another review by same customer for same centre with rating 3
        r = requests.post(f"{API}/reviews", json={
            "centre_id": state["centre_id"],
            "rating": 3,
            "comment": "TEST updated review",
        }, headers=auth_header(state["cust_token"]))
        assert r.status_code == 200
        # Same review id returned (upsert)
        assert r.json()["id"] == state["review_id"]

        # Verify only 1 review exists for this centre by this user
        r2 = requests.get(f"{API}/reviews/centre/{state['centre_id']}")
        my_reviews = [rv for rv in r2.json() if rv["user_id"] == state["cust_user"]["id"]]
        assert len(my_reviews) == 1
        assert my_reviews[0]["rating"] == 3

        # Verify centre rating recomputed
        r3 = requests.get(f"{API}/centres/{state['centre_id']}")
        assert r3.json()["rating"] == 3.0
        assert r3.json()["review_count"] == 1


# ======================= ONE-CENTRE-PER-ADMIN (iteration 2) =================
class TestSingleCentrePerAdmin:
    def test_centre_admin_cannot_create_second_centre(self):
        # centre@lumiqo.com already owns centre_id from TestCentres
        payload = {"name": f"TEST Second Centre {uuid.uuid4().hex[:6]}", "location": "Thane"}
        r = requests.post(f"{API}/centres", json=payload,
                          headers=auth_header(state["ca_token"]))
        assert r.status_code == 400
        assert "already own" in r.json()["detail"].lower()


# ======================= CENTRE ADMIN MANAGEMENT (iteration 2) ==============
class TestCentreAdminMgmt:
    """Super admin creates/lists/deletes centre_admin users."""

    def test_create_unowned_centre_for_new_admin(self):
        # Super admin creates a centre with no owner
        payload = {"name": f"TEST UnOwned {uuid.uuid4().hex[:6]}", "location": "Powai"}
        r = requests.post(f"{API}/centres", json=payload,
                          headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        data = r.json()
        assert data.get("owner_id") is None
        state["new_centre_id"] = data["id"]
        state["new_centre_name"] = data["name"]

    def test_create_centre_admin_requires_super_admin(self):
        body = {"email": "x@x.com", "password": "p", "name": "n",
                "centre_id": state["new_centre_id"]}
        # No auth -> 401
        r = requests.post(f"{API}/admin/centre-admins", json=body)
        assert r.status_code == 401
        # Customer -> 403
        r = requests.post(f"{API}/admin/centre-admins", json=body,
                          headers=auth_header(state["cust_token"]))
        assert r.status_code == 403
        # Centre admin -> 403
        r = requests.post(f"{API}/admin/centre-admins", json=body,
                          headers=auth_header(state["ca_token"]))
        assert r.status_code == 403

    def test_create_centre_admin_for_nonexistent_centre(self):
        r = requests.post(f"{API}/admin/centre-admins", json={
            "email": f"new_{uuid.uuid4().hex[:6]}@x.com",
            "password": "pass1234",
            "name": "TEST Admin",
            "centre_id": "no-such-centre-id",
        }, headers=auth_header(state["sa_token"]))
        assert r.status_code == 404

    def test_create_centre_admin_success(self):
        email = f"test_ca_{uuid.uuid4().hex[:8]}@example.com"
        password = "newadmin123"
        r = requests.post(f"{API}/admin/centre-admins", json={
            "email": email, "password": password, "name": "TEST New CA",
            "centre_id": state["new_centre_id"],
        }, headers=auth_header(state["sa_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["email"] == email
        assert data["centre_id"] == state["new_centre_id"]
        state["new_ca_id"] = data["id"]
        state["new_ca_email"] = email
        state["new_ca_password"] = password

        # Verify centre.owner_id is set
        c = requests.get(f"{API}/centres/{state['new_centre_id']}").json()
        assert c["owner_id"] == data["id"]

    def test_create_centre_admin_duplicate_email(self):
        r = requests.post(f"{API}/admin/centre-admins", json={
            "email": state["new_ca_email"],
            "password": "x", "name": "Dup",
            "centre_id": state["new_centre_id"],
        }, headers=auth_header(state["sa_token"]))
        assert r.status_code == 400

    def test_create_centre_admin_for_owned_centre_rejected(self):
        # Centre already has an owner now
        r = requests.post(f"{API}/admin/centre-admins", json={
            "email": f"another_{uuid.uuid4().hex[:6]}@x.com",
            "password": "x", "name": "Another",
            "centre_id": state["new_centre_id"],
        }, headers=auth_header(state["sa_token"]))
        assert r.status_code == 400

    def test_login_new_centre_admin_and_owned_centre(self):
        r = requests.post(f"{API}/auth/login", json={
            "email": state["new_ca_email"],
            "password": state["new_ca_password"],
        })
        assert r.status_code == 200
        data = r.json()
        assert data["user"]["role"] == "centre_admin"
        state["new_ca_token"] = data["access_token"]

        r2 = requests.get(f"{API}/centres/mine/owned",
                          headers=auth_header(state["new_ca_token"]))
        assert r2.status_code == 200
        c = r2.json()
        assert c is not None
        assert c["id"] == state["new_centre_id"]

    def test_list_centre_admins_attaches_centre_name(self):
        r = requests.get(f"{API}/admin/centre-admins",
                         headers=auth_header(state["sa_token"]))
        assert r.status_code == 200
        data = r.json()
        match = next((u for u in data if u["id"] == state["new_ca_id"]), None)
        assert match is not None
        assert match["centre_name"] == state["new_centre_name"]
        assert "password_hash" not in match

    def test_list_centre_admins_forbidden_others(self):
        r = requests.get(f"{API}/admin/centre-admins")
        assert r.status_code == 401
        r = requests.get(f"{API}/admin/centre-admins",
                         headers=auth_header(state["cust_token"]))
        assert r.status_code == 403
        r = requests.get(f"{API}/admin/centre-admins",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 403


# ======================= STUDENTS / ATTENDANCE / FEES (iteration 2) =========
class TestStudentsAttendanceFees:
    """Centre admin manages roster, attendance, fees scoped to their centre."""

    def test_add_student_requires_centre_admin(self):
        body = {"name": "TEST Student", "contact": "9999999999",
                "class_level": "10th Std", "subject": "Math", "fee_amount": 5000}
        # Customer forbidden
        r = requests.post(f"{API}/students", json=body,
                          headers=auth_header(state["cust_token"]))
        assert r.status_code == 403
        # Super admin forbidden (only centre_admin)
        r = requests.post(f"{API}/students", json=body,
                          headers=auth_header(state["sa_token"]))
        assert r.status_code == 403
        # Unauthenticated
        r = requests.post(f"{API}/students", json=body)
        assert r.status_code == 401

    def test_add_student_success(self):
        body = {"name": "TEST Student A", "contact": "9999999999",
                "class_level": "10th Std", "subject": "Math", "fee_amount": 5000}
        r = requests.post(f"{API}/students", json=body,
                          headers=auth_header(state["new_ca_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == "TEST Student A"
        assert data["centre_id"] == state["new_centre_id"]
        state["student_id"] = data["id"]

    def test_list_students_scoped_to_centre(self):
        r = requests.get(f"{API}/students",
                         headers=auth_header(state["new_ca_token"]))
        assert r.status_code == 200
        data = r.json()
        assert any(s["id"] == state["student_id"] for s in data)
        assert all(s["centre_id"] == state["new_centre_id"] for s in data)

        # Other centre admin (centre@lumiqo.com -> centre_id) sees 0 of these students
        r2 = requests.get(f"{API}/students",
                          headers=auth_header(state["ca_token"]))
        assert r2.status_code == 200
        their_ids = {s["id"] for s in r2.json()}
        assert state["student_id"] not in their_ids

    def test_attendance_upsert_and_toggle(self):
        body = {"student_id": state["student_id"], "date": "2026-02-15", "present": True}
        r = requests.post(f"{API}/attendance", json=body,
                          headers=auth_header(state["new_ca_token"]))
        assert r.status_code == 200
        # GET
        r2 = requests.get(f"{API}/attendance?date=2026-02-15",
                          headers=auth_header(state["new_ca_token"]))
        assert r2.status_code == 200
        assert r2.json().get(state["student_id"]) is True

        # Toggle to False
        body["present"] = False
        r3 = requests.post(f"{API}/attendance", json=body,
                           headers=auth_header(state["new_ca_token"]))
        assert r3.status_code == 200
        r4 = requests.get(f"{API}/attendance?date=2026-02-15",
                          headers=auth_header(state["new_ca_token"]))
        assert r4.json().get(state["student_id"]) is False

    def test_attendance_cross_centre_forbidden(self):
        # centre@lumiqo.com (different centre) tries to mark this student
        r = requests.post(f"{API}/attendance", json={
            "student_id": state["student_id"], "date": "2026-02-15", "present": True,
        }, headers=auth_header(state["ca_token"]))
        assert r.status_code == 404

    def test_attendance_get_scoped(self):
        # Other centre admin's GET should NOT see this student's attendance
        r = requests.get(f"{API}/attendance?date=2026-02-15",
                         headers=auth_header(state["ca_token"]))
        assert r.status_code == 200
        assert state["student_id"] not in r.json()

    def test_fees_upsert_and_toggle(self):
        body = {"student_id": state["student_id"], "month": "2026-02",
                "paid": True, "amount": 5000}
        r = requests.post(f"{API}/fees", json=body,
                          headers=auth_header(state["new_ca_token"]))
        assert r.status_code == 200
        r2 = requests.get(f"{API}/fees?month=2026-02",
                          headers=auth_header(state["new_ca_token"]))
        assert r2.status_code == 200
        rec = r2.json().get(state["student_id"])
        assert rec is not None
        assert rec["paid"] is True
        assert rec["amount"] == 5000

        # Toggle to unpaid
        body["paid"] = False
        r3 = requests.post(f"{API}/fees", json=body,
                           headers=auth_header(state["new_ca_token"]))
        assert r3.status_code == 200
        r4 = requests.get(f"{API}/fees?month=2026-02",
                          headers=auth_header(state["new_ca_token"]))
        assert r4.json()[state["student_id"]]["paid"] is False

    def test_fees_endpoints_require_centre_admin(self):
        r = requests.get(f"{API}/fees?month=2026-02",
                         headers=auth_header(state["sa_token"]))
        assert r.status_code == 403
        r = requests.get(f"{API}/fees?month=2026-02",
                         headers=auth_header(state["cust_token"]))
        assert r.status_code == 403
        r = requests.get(f"{API}/attendance?date=2026-02-15",
                         headers=auth_header(state["sa_token"]))
        assert r.status_code == 403

    def test_delete_student_cascades(self):
        r = requests.delete(f"{API}/students/{state['student_id']}",
                            headers=auth_header(state["new_ca_token"]))
        assert r.status_code == 200
        # student gone from list
        r2 = requests.get(f"{API}/students",
                          headers=auth_header(state["new_ca_token"]))
        assert all(s["id"] != state["student_id"] for s in r2.json())
        # attendance + fees cascades
        r3 = requests.get(f"{API}/attendance?date=2026-02-15",
                          headers=auth_header(state["new_ca_token"]))
        assert state["student_id"] not in r3.json()
        r4 = requests.get(f"{API}/fees?month=2026-02",
                          headers=auth_header(state["new_ca_token"]))
        assert state["student_id"] not in r4.json()


# ======================= CLEANUP =======================
class TestZCleanup:
    """Cleanup runs last (Z prefix) to remove test centres/bookings/reviews."""

    def test_delete_centre_admin_removes_user_and_unlinks_centre(self):
        # Delete the new centre admin we created in TestCentreAdminMgmt
        uid = state.get("new_ca_id")
        if uid:
            r = requests.delete(f"{API}/admin/centre-admins/{uid}",
                                headers=auth_header(state["sa_token"]))
            assert r.status_code == 200
            # Verify centre is unlinked
            c = requests.get(f"{API}/centres/{state['new_centre_id']}").json()
            assert c.get("owner_id") is None
            # Login should fail now
            r2 = requests.post(f"{API}/auth/login", json={
                "email": state["new_ca_email"], "password": state["new_ca_password"],
            })
            assert r2.status_code == 401

    def test_delete_centre_admin_not_found(self):
        r = requests.delete(f"{API}/admin/centre-admins/nonexistent-id",
                            headers=auth_header(state["sa_token"]))
        assert r.status_code == 404

    def test_delete_centre_forbidden_for_customer(self):
        r = requests.delete(f"{API}/centres/{state['centre_id']}",
                            headers=auth_header(state["cust_token"]))
        assert r.status_code == 403

    def test_delete_centres_as_super_admin(self):
        for cid_key in ("centre_id", "sa_centre_id", "new_centre_id"):
            cid = state.get(cid_key)
            if cid:
                r = requests.delete(f"{API}/centres/{cid}",
                                    headers=auth_header(state["sa_token"]))
                assert r.status_code == 200
        # Verify 404 now
        r2 = requests.get(f"{API}/centres/{state['centre_id']}")
        assert r2.status_code == 404
