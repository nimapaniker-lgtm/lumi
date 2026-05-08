"""Iteration 3 features: parent role, admissions+chat, offline students, timetable,
notes, report cards, parent dashboard, profile completeness, nearby distance,
activity log, exports, run-notifications. Auth/RBAC also covered."""
import os
import uuid
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path("/app/frontend/.env"))
BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not configured")
API = f"{BASE_URL}/api"

SA = ("superadmin@lumiqo.com", "lumiqo2025")
CA = ("centre@lumiqo.com", "centre2025")


def H(t):
    return {"Authorization": f"Bearer {t}"}


def login(email, pwd):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": pwd})
    assert r.status_code == 200, r.text
    return r.json()["access_token"], r.json()["user"]


# Module-level shared state across test classes
state = {}


# ===================== Auth role rules =====================
class TestAuthRoles:
    def test_register_centre_admin_blocked(self):
        r = requests.post(f"{API}/auth/register", json={
            "email": f"TEST_ca_{uuid.uuid4().hex[:6]}@x.com",
            "password": "x123456", "name": "X", "role": "centre_admin"
        })
        assert r.status_code == 403

    def test_register_parent_blocked(self):
        r = requests.post(f"{API}/auth/register", json={
            "email": f"TEST_p_{uuid.uuid4().hex[:6]}@x.com",
            "password": "x123456", "name": "X", "role": "parent"
        })
        assert r.status_code == 403

    def test_login_plain_string_email_works(self):
        # RegisterIn uses EmailStr (rejects reserved .local). LoginIn uses plain str.
        # Verify that LoginIn accepts a parent_<id>@lumiqo.local email format created
        # server-side. We will validate this end-to-end in the admission accept flow.
        # Here just sanity-check normal customer registration + login.
        em = f"test_cust_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={
            "email": em, "password": "abc12345", "name": "Cust"
        })
        assert r.status_code == 200, r.text
        r2 = requests.post(f"{API}/auth/login", json={"email": em, "password": "abc12345"})
        assert r2.status_code == 200, r2.text


# ===================== Setup centre + admin link =====================
class TestSetupCentre:
    def test_setup_centre_for_admin(self):
        sa_token, _ = login(*SA)
        ca_token, ca_user = login(*CA)
        # if CA already owns a centre, reuse and remember NOT to delete on cleanup;
        # else create new and mark for cleanup
        r = requests.get(f"{API}/centres/mine/owned", headers=H(ca_token))
        if r.status_code == 200 and r.json():
            centre = r.json()
            state["created_centre"] = False
        else:
            payload = {
                "name": "TEST_Iter3 Centre", "tagline": "T", "location": "Andheri",
                "phone": "9999", "email": "t@t.com", "fee": "1000", "timing": "9-5",
                "about": "About", "banner": "", "logo": "", "classes": ["10"],
                "subjects": ["Math"], "faculty": [], "batches": [],
                "maps_link": "https://maps", "lat": 19.1, "lng": 72.85,
            }
            r2 = requests.post(f"{API}/centres", headers=H(ca_token), json=payload)
            assert r2.status_code == 200, r2.text
            centre = r2.json()
            state["created_centre"] = True
        state["centre_id"] = centre["id"]
        state["ca_token"] = ca_token
        state["sa_token"] = sa_token


# ===================== Admissions =====================
class TestAdmissions:
    def test_create_admission_anonymous(self):
        r = requests.post(f"{API}/admissions", json={
            "centre_id": state["centre_id"], "student_name": "TEST_Anon",
            "class_level": "10", "subjects": ["Math"], "contact": "111",
        })
        assert r.status_code == 200, r.text
        state["adm_anon_id"] = r.json()["id"]

    def test_create_admission_with_auth(self):
        # register customer for chat test
        em = f"test_cust_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"email": em, "password": "abc12345", "name": "C"})
        assert r.status_code == 200
        state["cust_token"] = r.json()["access_token"]
        state["cust_id"] = r.json()["user"]["id"]

        r2 = requests.post(f"{API}/admissions", headers=H(state["cust_token"]), json={
            "centre_id": state["centre_id"], "student_name": "TEST_Auth",
            "class_level": "10", "subjects": ["Math"], "contact": "222",
            "parent_email": f"test_parent_{uuid.uuid4().hex[:6]}@example.com"
        })
        assert r2.status_code == 200, r2.text
        state["adm_auth_id"] = r2.json()["id"]
        assert r2.json()["user_id"] == state["cust_id"]

    def test_admissions_mine(self):
        r = requests.get(f"{API}/admissions/mine", headers=H(state["cust_token"]))
        assert r.status_code == 200
        ids = [a["id"] for a in r.json()]
        assert state["adm_auth_id"] in ids

    def test_admissions_centre(self):
        r = requests.get(f"{API}/admissions/centre", headers=H(state["ca_token"]))
        assert r.status_code == 200
        ids = [a["id"] for a in r.json()]
        assert state["adm_auth_id"] in ids
        assert state["adm_anon_id"] in ids

    def test_admission_chat_owner_and_requester(self):
        # requester sends
        r = requests.post(f"{API}/admissions/{state['adm_auth_id']}/messages",
                          headers=H(state["cust_token"]), json={"text": "Hi"})
        assert r.status_code == 200
        # centre admin replies
        r2 = requests.post(f"{API}/admissions/{state['adm_auth_id']}/messages",
                           headers=H(state["ca_token"]), json={"text": "Hello"})
        assert r2.status_code == 200
        # GET as requester
        r3 = requests.get(f"{API}/admissions/{state['adm_auth_id']}/messages",
                          headers=H(state["cust_token"]))
        assert r3.status_code == 200
        assert len(r3.json()) >= 2

    def test_admission_chat_other_forbidden(self):
        # register a different customer
        em = f"test_other_{uuid.uuid4().hex[:6]}@example.com"
        rr = requests.post(f"{API}/auth/register", json={"email": em, "password": "abc12345", "name": "O"})
        ot = rr.json()["access_token"]
        r = requests.get(f"{API}/admissions/{state['adm_auth_id']}/messages", headers=H(ot))
        assert r.status_code == 403

    def test_admission_invalid_status(self):
        r = requests.patch(f"{API}/admissions/{state['adm_anon_id']}/status",
                           headers=H(state["ca_token"]), json={"status": "pending"})
        assert r.status_code == 400

    def test_admission_reject(self):
        r = requests.patch(f"{API}/admissions/{state['adm_anon_id']}/status",
                           headers=H(state["ca_token"]), json={"status": "rejected"})
        assert r.status_code == 200
        assert r.json()["status"] == "rejected"
        assert "parent_credentials" not in r.json()

    def test_admission_accept_creates_parent(self):
        r = requests.patch(f"{API}/admissions/{state['adm_auth_id']}/status",
                           headers=H(state["ca_token"]), json={"status": "accepted"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["status"] == "accepted"
        assert "parent_credentials" in body
        creds = body["parent_credentials"]
        state["parent_email"] = creds["email"]
        state["parent_pwd"] = creds["password"]
        # parent login works
        lr = requests.post(f"{API}/auth/login", json={"email": creds["email"], "password": creds["password"]})
        assert lr.status_code == 200, lr.text
        assert lr.json()["user"]["role"] == "parent"
        state["parent_token"] = lr.json()["access_token"]


# ===================== Offline student creation =====================
class TestOfflineStudents:
    def test_create_offline_student_with_parent(self):
        pe = f"test_off_{uuid.uuid4().hex[:6]}@lumiqo.local"
        r = requests.post(f"{API}/students/offline", headers=H(state["ca_token"]), json={
            "name": "TEST_Off1", "contact": "9", "parent_email": pe,
            "class_level": "9", "subject": "Math", "fee_amount": 1500
        })
        assert r.status_code == 200, r.text
        body = r.json()
        # Backend lowercases parent_email
        assert body["parent_credentials"]["email"].lower() == pe.lower()
        state["off_sid_1"] = body["id"]
        state["off_parent_email"] = body["parent_credentials"]["email"]
        state["off_parent_pwd"] = body["parent_credentials"]["password"]

    def test_create_offline_student_reuses_parent(self):
        # second student with SAME parent_email -> no new credentials returned
        r = requests.post(f"{API}/students/offline", headers=H(state["ca_token"]), json={
            "name": "TEST_Off2", "contact": "9", "parent_email": state["off_parent_email"],
            "class_level": "10", "subject": "Sci", "fee_amount": 2000
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert "parent_credentials" not in body
        state["off_sid_2"] = body["id"]

    def test_patch_student_partial(self):
        r = requests.patch(f"{API}/students/{state['off_sid_1']}", headers=H(state["ca_token"]),
                           json={"fee_amount": 2500})
        assert r.status_code == 200
        # verify
        lr = requests.get(f"{API}/students", headers=H(state["ca_token"]))
        s = next(x for x in lr.json() if x["id"] == state["off_sid_1"])
        assert s["fee_amount"] == 2500

    def test_reset_parent_creds(self):
        r = requests.post(f"{API}/students/{state['off_sid_1']}/reset-parent",
                          headers=H(state["ca_token"]))
        assert r.status_code == 200
        new = r.json()["parent_credentials"]
        # old pwd should fail; new should work
        bad = requests.post(f"{API}/auth/login",
                            json={"email": state["off_parent_email"], "password": state["off_parent_pwd"]})
        assert bad.status_code == 401
        good = requests.post(f"{API}/auth/login",
                             json={"email": new["email"], "password": new["password"]})
        assert good.status_code == 200
        state["off_parent_token"] = good.json()["access_token"]


# ===================== Timetable / Notes / Reports =====================
class TestTimetableNotesReports:
    def test_timetable_crud(self):
        r = requests.post(f"{API}/timetable", headers=H(state["ca_token"]), json={
            "day": "Mon", "start": "09:00", "end": "10:00", "subject": "Math"
        })
        assert r.status_code == 200
        tid = r.json()["id"]
        g = requests.get(f"{API}/timetable", headers=H(state["ca_token"]))
        assert g.status_code == 200 and any(x["id"] == tid for x in g.json())
        # parent (offline parent linked to student in same centre) should see same
        gp = requests.get(f"{API}/timetable", headers=H(state["off_parent_token"]))
        assert gp.status_code == 200
        assert any(x["id"] == tid for x in gp.json())
        d = requests.delete(f"{API}/timetable/{tid}", headers=H(state["ca_token"]))
        assert d.status_code == 200

    def test_notes_excludes_file_b64_in_list(self):
        r = requests.post(f"{API}/notes", headers=H(state["ca_token"]), json={
            "subject": "Math", "chapter": "Algebra", "title": "TEST_Note",
            "body": "content", "file_b64": "BIGBLOB", "file_name": "x.pdf"
        })
        assert r.status_code == 200
        nid = r.json()["id"]
        lst = requests.get(f"{API}/notes", headers=H(state["ca_token"]))
        assert lst.status_code == 200
        item = next(x for x in lst.json() if x["id"] == nid)
        assert "file_b64" not in item
        det = requests.get(f"{API}/notes/{nid}", headers=H(state["ca_token"]))
        assert det.status_code == 200 and det.json().get("file_b64") == "BIGBLOB"
        # parent sees centre notes
        pn = requests.get(f"{API}/notes", headers=H(state["off_parent_token"]))
        assert pn.status_code == 200
        assert any(x["id"] == nid for x in pn.json())
        state["note_id"] = nid

    def test_report_card_create_and_parent_view(self):
        sid = state["off_sid_1"]
        r = requests.post(f"{API}/reports", headers=H(state["ca_token"]), json={
            "student_id": sid, "period": "Term 1",
            "marks": [{"subject": "Math", "score": 90, "max": 100}],
            "attendance_pct": 95.0, "remarks": "Good"
        })
        assert r.status_code == 200, r.text
        pv = requests.get(f"{API}/reports/student/{sid}", headers=H(state["off_parent_token"]))
        assert pv.status_code == 200
        assert len(pv.json()) >= 1


# ===================== Parent Dashboard =====================
class TestParentDashboard:
    def test_dashboard(self):
        r = requests.get(f"{API}/parent/dashboard", headers=H(state["off_parent_token"]))
        assert r.status_code == 200, r.text
        body = r.json()
        assert "students" in body
        assert len(body["students"]) >= 1
        item = body["students"][0]
        for k in ("student", "centre", "attendance_30d", "fee_current", "latest_report"):
            assert k in item


# ===================== Profile completeness =====================
class TestCompleteness:
    def test_list_includes_completeness(self):
        r = requests.get(f"{API}/centres")
        assert r.status_code == 200
        c = next(x for x in r.json() if x["id"] == state["centre_id"])
        assert 0 <= c["profile_completeness"] <= 100

    def test_detail_includes_completeness(self):
        r = requests.get(f"{API}/centres/{state['centre_id']}")
        assert r.status_code == 200
        assert 0 <= r.json()["profile_completeness"] <= 100

    def test_completeness_endpoint_gated(self):
        r = requests.get(f"{API}/centres/{state['centre_id']}/completeness",
                         headers=H(state["ca_token"]))
        assert r.status_code == 200
        assert "completeness" in r.json()
        # parent forbidden
        r2 = requests.get(f"{API}/centres/{state['centre_id']}/completeness",
                          headers=H(state["off_parent_token"]))
        assert r2.status_code == 403


# ===================== Nearby distance =====================
class TestNearby:
    def test_nearby_returns_distance_sorted(self):
        r = requests.post(f"{API}/centres/nearby", json={"lat": 19.1, "lng": 72.85, "max_km": 100})
        assert r.status_code == 200
        data = r.json()
        # all returned have distance_km, sorted asc
        ds = [c["distance_km"] for c in data]
        assert ds == sorted(ds)
        for c in data:
            assert "distance_km" in c
            assert c.get("lat") is not None and c.get("lng") is not None


# ===================== Activity logs =====================
class TestActivity:
    def test_super_admin_sees_admission_activity(self):
        r = requests.get(f"{API}/activity", headers=H(state["sa_token"]))
        assert r.status_code == 200
        actions = [a["action"] for a in r.json()]
        assert any(a.startswith("admission.") for a in actions)


# ===================== Exports =====================
class TestExports:
    def test_export_students(self):
        r = requests.get(f"{API}/export/students", headers=H(state["ca_token"]))
        assert r.status_code == 200
        b = r.json()
        assert "csv" in b and "count" in b
        assert b["count"] >= 1

    def test_export_attendance(self):
        r = requests.get(f"{API}/export/attendance", headers=H(state["ca_token"]))
        assert r.status_code == 200 and "csv" in r.json()

    def test_export_fees(self):
        r = requests.get(f"{API}/export/fees", headers=H(state["ca_token"]))
        assert r.status_code == 200 and "csv" in r.json()


# ===================== Smart notifications =====================
class TestRunNotifications:
    def test_run_notifications_super_admin(self):
        r = requests.post(f"{API}/admin/run-notifications", headers=H(state["sa_token"]))
        assert r.status_code == 200, r.text
        assert "issued" in r.json()
        # parent should have at least 1 notif
        pn = requests.get(f"{API}/notifications", headers=H(state["off_parent_token"]))
        assert pn.status_code == 200

    def test_run_notifications_blocked_for_centre_admin(self):
        r = requests.post(f"{API}/admin/run-notifications", headers=H(state["ca_token"]))
        assert r.status_code == 403


# ===================== RBAC =====================
class TestRBAC:
    def test_parent_cannot_access_centre_admin_endpoints(self):
        r = requests.get(f"{API}/students", headers=H(state["off_parent_token"]))
        assert r.status_code == 403

    def test_parent_cannot_access_super_admin_endpoints(self):
        r = requests.get(f"{API}/activity", headers=H(state["off_parent_token"]))
        assert r.status_code == 403

    def test_centre_admin_cannot_access_super_admin(self):
        r = requests.get(f"{API}/activity", headers=H(state["ca_token"]))
        assert r.status_code == 403


# ===================== Cleanup =====================
class TestZCleanup:
    def test_cleanup(self):
        # delete TEST_ note
        if state.get("note_id"):
            requests.delete(f"{API}/notes/{state['note_id']}", headers=H(state["ca_token"]))
        # delete TEST_ offline students
        for k in ("off_sid_1", "off_sid_2"):
            if state.get(k):
                requests.delete(f"{API}/students/{state[k]}", headers=H(state["ca_token"]))
        # cleanup any stale TEST_ centres owned by demo CA so regression suite passes
        if state.get("centre_id"):
            # check name to confirm it's a TEST_ centre before deletion
            r = requests.get(f"{API}/centres/{state['centre_id']}")
            if r.status_code == 200 and str(r.json().get("name", "")).startswith("TEST_"):
                requests.delete(f"{API}/centres/{state['centre_id']}", headers=H(state["sa_token"]))
