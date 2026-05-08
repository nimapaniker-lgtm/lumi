"""
Lumiqo Iteration 4 backend tests.
Tests:
  1) Homework CRUD (centre_admin + parent visibility)
  2) AI Chatbot
  3) /api/admin/run-notifications
  4) Smoke regression: auth, centres, parent dashboard, notes
"""
import os
import sys
import json
import time
import requests

FRONTEND_ENV = "/app/frontend/.env"
BACKEND_URL = None
with open(FRONTEND_ENV) as f:
    for line in f:
        if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
            BACKEND_URL = line.split("=", 1)[1].strip()
            break
assert BACKEND_URL, "EXPO_PUBLIC_BACKEND_URL missing"
API = BACKEND_URL.rstrip("/") + "/api"

SUPER = ("superadmin@lumiqo.com", "lumiqo2025")
CENTRE = ("centre@lumiqo.com", "centre2025")

PASS = []
FAIL = []


def ok(name, cond, detail=""):
    if cond:
        PASS.append(name)
        print(f"PASS  {name}  {detail}")
    else:
        FAIL.append((name, detail))
        print(f"FAIL  {name}  {detail}")


def req(method, path, token=None, **kw):
    h = kw.pop("headers", {}) or {}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.request(method, API + path, headers=h, timeout=60, **kw)


def login(email, password):
    r = req("POST", "/auth/login", json={"email": email, "password": password})
    if r.status_code != 200:
        return None, r
    data = r.json()
    return data.get("access_token"), r


def main():
    print(f"BACKEND_URL = {BACKEND_URL}")
    # ---------- Smoke: login ----------
    sa_token, sa_resp = login(*SUPER)
    ok("auth.login.super_admin", sa_token is not None,
       f"status={sa_resp.status_code} body={sa_resp.text[:200]}")
    if not sa_token:
        return summary()

    ca_token, ca_resp = login(*CENTRE)
    ok("auth.login.centre_admin", ca_token is not None,
       f"status={ca_resp.status_code} body={ca_resp.text[:200]}")
    if not ca_token:
        return summary()

    # ---------- Smoke: list centres ----------
    r = req("GET", "/centres")
    ok("centres.list", r.status_code == 200 and isinstance(r.json(), list),
       f"status={r.status_code} count={len(r.json()) if r.status_code==200 else 'NA'}")

    # ---------- Ensure centre admin has owned centre ----------
    r = req("GET", "/centres/mine/owned", token=ca_token)
    ok("centres.mine.owned.get", r.status_code == 200,
       f"status={r.status_code} body={r.text[:200]}")
    owned = r.json() if r.status_code == 200 else None
    if not owned:
        # create one
        payload = {
            "name": "Sunrise Tutorials",
            "tagline": "Bright futures start here",
            "location": "Andheri",
            "phone": "+91 9876543210",
            "email": "sunrise@example.com",
            "fee": "₹4500/mo",
            "timing": "4-9 PM",
            "about": "Premier tuition centre for 8th-12th",
            "classes": ["10th Std", "12th Std"],
            "subjects": ["Mathematics", "Physics", "Chemistry"],
            "lat": 19.1197,
            "lng": 72.8464,
        }
        r = req("POST", "/centres", token=ca_token, json=payload)
        ok("centres.create.by_centre_admin", r.status_code == 200,
           f"status={r.status_code} body={r.text[:200]}")
        # re-fetch owned
        r = req("GET", "/centres/mine/owned", token=ca_token)
        owned = r.json() if r.status_code == 200 else None
        ok("centres.mine.owned.refetch", bool(owned and owned.get("id")),
           f"owned={owned and owned.get('id')}")
    centre_id = owned.get("id") if owned else None

    # ---------- Create a student via offline so a parent exists ----------
    parent_creds = None
    student_payload = {
        "name": "Aarav Sharma",
        "contact": "+91 9000000111",
        "parent_email": "",
        "class_level": "10th Std",
        "subject": "Mathematics",
        "fee_amount": 4500,
    }
    r = req("POST", "/students/offline", token=ca_token, json=student_payload)
    ok("students.offline.create", r.status_code == 200,
       f"status={r.status_code} body={r.text[:200]}")
    if r.status_code == 200:
        body = r.json()
        parent_creds = body.get("parent_credentials")

    parent_token = None
    if parent_creds:
        pt, pr = login(parent_creds["email"], parent_creds["password"])
        ok("auth.login.parent", pt is not None,
           f"status={pr.status_code} email={parent_creds['email']}")
        parent_token = pt

    # ---------- HOMEWORK ----------
    hw_payload = {
        "title": "Algebra 3",
        "subject": "Math",
        "class_level": "10th Std",
        "description": "Solve 1-10",
        "due_date": "2026-06-01",
    }
    r = req("POST", "/homework", token=ca_token, json=hw_payload)
    ok("homework.create.centre_admin", r.status_code == 200,
       f"status={r.status_code} body={r.text[:300]}")
    hw_id = None
    if r.status_code == 200:
        b = r.json()
        hw_id = b.get("id")
        ok("homework.create.has_id", bool(hw_id), f"id={hw_id}")

    r = req("GET", "/homework", token=ca_token)
    ok("homework.list.centre_admin", r.status_code == 200 and isinstance(r.json(), list),
       f"status={r.status_code} ids={[h.get('id') for h in (r.json() if r.status_code==200 else [])]}")
    if r.status_code == 200 and hw_id:
        items = r.json()
        ok("homework.list.contains_created", any(h.get("id") == hw_id for h in items),
           f"hw_id={hw_id} found={any(h.get('id') == hw_id for h in items)}")

    if parent_token:
        r = req("GET", "/homework", token=parent_token)
        ok("homework.list.parent", r.status_code == 200 and isinstance(r.json(), list),
           f"status={r.status_code} count={len(r.json()) if r.status_code==200 else 'NA'}")
        if r.status_code == 200 and hw_id:
            items = r.json()
            ok("homework.list.parent.contains_match", any(h.get("id") == hw_id for h in items),
               f"items_for_parent={[h.get('id') for h in items]}")

    if hw_id:
        r = req("DELETE", f"/homework/{hw_id}", token=ca_token)
        ok("homework.delete.centre_admin", r.status_code == 200,
           f"status={r.status_code} body={r.text[:200]}")

    # ---------- AI CHATBOT ----------
    r = req("POST", "/chatbot", token=ca_token,
            json={"message": "hi", "history": []})
    ok("chatbot.post", r.status_code == 200,
       f"status={r.status_code} body={r.text[:300]}")
    if r.status_code == 200:
        reply = r.json().get("reply", "")
        ok("chatbot.reply.non_empty", isinstance(reply, str) and len(reply.strip()) > 0,
           f"reply_len={len(reply)} reply_preview={reply[:120]!r}")

    # ---------- run-notifications ----------
    r = req("POST", "/admin/run-notifications", token=sa_token)
    ok("admin.run_notifications.post", r.status_code == 200,
       f"status={r.status_code} body={r.text[:200]}")
    if r.status_code == 200:
        body = r.json()
        ok("admin.run_notifications.payload",
           body.get("ok") is True and isinstance(body.get("issued"), int),
           f"body={body}")

    # ---------- Parent dashboard ----------
    if parent_token:
        r = req("GET", "/parent/dashboard", token=parent_token)
        ok("parent.dashboard", r.status_code == 200 and isinstance(r.json().get("students"), list),
           f"status={r.status_code} body_keys={list(r.json().keys()) if r.status_code==200 else 'NA'}")

    # ---------- Notes (auto-tag attempt) ----------
    note_payload = {
        "subject": "Mathematics",
        "chapter": "Quadratic Equations",
        "title": "Discriminant Tricks",
        "body": "Steps for solving quadratic equations using the discriminant formula b^2-4ac. Examples included.",
    }
    r = req("POST", "/notes", token=ca_token, json=note_payload)
    ok("notes.create.centre_admin", r.status_code == 200,
       f"status={r.status_code} body={r.text[:300]}")
    if r.status_code == 200:
        body = r.json()
        ok("notes.create.payload", body.get("ok") is True and "id" in body and "tags" in body,
           f"body={body}")

    return summary()


def summary():
    print("\n========== SUMMARY ==========")
    print(f"PASSED: {len(PASS)}")
    print(f"FAILED: {len(FAIL)}")
    for n, d in FAIL:
        print(f"  - {n}: {d}")
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())
