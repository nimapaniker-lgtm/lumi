#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Premium tuition discovery + management platform (Lumiqo). Iteration 4 adds:
  - Homework / Daily-diary tracker (centre-admin assigns; parents view)
  - PDF report card export (expo-print + /api/reports/{id}/html)
  - Lead value tracking & conversion analytics
  - Test / Exam scheduler (already in BE — add UI)
  - Shareable centre URLs (already wired via Share API)
  - Light/Dark theme toggle (profile)
  - AI auto-tagging notes (already in BE)
  - AI Chatbot ("Lumi") via Emergent LLM gpt-4o-mini
  - Help & Contact screen (lumiqo@gmail.com)

backend:
  - task: "Homework / Daily Diary CRUD"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Added GET/POST/DELETE /api/homework. Centre-admin scoped, parent sees by class. Notifies parents on create."
      - working: true
        agent: "testing"
        comment: "All scenarios verified: POST /api/homework as centre_admin returned 200 with id; GET /api/homework as centre_admin returned the new item; created a student via /api/students/offline to obtain parent creds, parent logged in and GET /api/homework returned the matching item filtered by class_level; DELETE /api/homework/{id} returned 200. (Centre admin had no centre initially — auto-created one via POST /api/centres before testing.)"

  - task: "AI Chatbot endpoint"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/chatbot using emergentintegrations + gpt-4o-mini. Auth required. Falls back gracefully on error."
      - working: true
        agent: "testing"
        comment: "POST /api/chatbot {message:'hi', history:[]} as centre_admin returned 200 with non-empty reply (135 chars) from gpt-4o-mini via Emergent LLM. Real LLM response returned (not fallback)."

  - task: "Run-notifications endpoint decorator fix"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Fixed comment that was eating the @api.post decorator on /api/admin/run-notifications."
      - working: true
        agent: "testing"
        comment: "POST /api/admin/run-notifications as super_admin returned 200 with {ok:true, issued:15}. Endpoint now properly registered."

  - task: "Smoke regression: auth/login, /centres, /parent/dashboard, /notes auto-tag"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "Smoke regression passed: POST /api/auth/login for super_admin & centre_admin returned tokens; GET /api/centres returned list; GET /api/parent/dashboard for parent returned {students:[...]}; POST /api/notes by centre_admin returned 200 with auto-generated tags (['quadratic equations','discriminant','solving techniques']) — Emergent LLM auto-tagging is working."

frontend:
  - task: "Centre-admin: Homework / Tests / Reports / Leads tabs + PDF export"
    implemented: true
    working: true
    file: "/app/frontend/app/centre-admin.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "All 14 expected tabs render (Overview, Profile, Admissions, Bookings, Students, Attendance, Fees, Timetable, Notes, Homework, Tests, Reports, Leads, Analytics — none missing). Homework: assigned 'Algebra Worksheet' (Math, 10th Std, due 2026-06-01) → row appeared in 'Recent Assignments'. Tests: scheduled 'Mid-term' (Math, 10th Std, 2026-06-15) → row appears in 'Upcoming Tests'. Leads tab loads without crash; Conversion stat visible. Reports form fields render correctly. Sparkles ✨ icon (testID centre-bot) navigates to /chatbot. Help (?) icon (testID centre-help) navigates to /help."

  - task: "Parent: Homework + Tests tabs, AI Chatbot FAB"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/parent.tsx"
    stuck_count: 0
    priority: "low"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "testing"
        comment: "SKIPPED — Flow F was marked optional and required generating fresh parent credentials via Students tab. Centre-admin parent issuance flow already verified in iteration 3. Recommend manual smoke or main agent verification."

  - task: "Landing page rating stat"
    implemented: true
    working: false
    file: "/app/frontend/app/index.tsx"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "testing"
        comment: "BUG: Landing page stats row still shows hardcoded '4.9★' for Rating (line 55: <Stat value=\"4.9★\" label=\"Rating\" />). Spec required this be updated to '4.5★'. State variable 'stats.rating' is fetched from /api/stats but never wired into the JSX — the literal '4.9★' is rendered instead. Centres ('500+') and Bookings ('12K+') are also hardcoded. Either replace '4.9★' with '4.5★' as a literal, or render `${stats.rating}★`. Other CTAs (Find a Centre, Login as Admin) work correctly."

  - task: "Help / Contact screen + AI Chatbot screen + Theme toggle in Profile"
    implemented: true
    working: true
    file: "/app/frontend/app/help.tsx, /app/frontend/app/chatbot.tsx, /app/frontend/app/(customer)/profile.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "Help screen: 'lumiqo@gmail.com' Email Support card visible, 'OWNER Nima Founder, Lumiqo' card visible, 'Copy email address' button present, 5 FAQ items render and expand correctly (verified by text-length growing on click). Chatbot screen: 'Lumi' greeting bubble visible, 4 suggestion chips rendered, /api/chatbot POST returned 200 status (real LLM via Emergent integration), suggestion chips disappeared after first message (correct behaviour — messages.length>1). Back button returns to /centre-admin. Customer profile: Ask Lumi gold-accented row, Help & Contact row (navigates to /help), Share Lumiqo row, theme switch all present. Theme switch toggles visually (label flips to 'Light Mode'). Minor: Alert.alert('Theme saved') does NOT visibly fire on react-native-web preview — window.alert override captured no calls and 'Theme saved' text not seen. This is a known RN-Web Alert.alert limitation; behaviour likely works on native iOS/Android. Recommend either a custom inline toast via setState OR document it as web-only known limitation."

metadata_testing_run:
  agent: "testing"
  iteration: 4
  passed:
    - "Centre-admin: 14 tabs present, Homework/Tests/Reports/Leads all functional"
    - "AI Chatbot: greeting + 4 chips + /api/chatbot 200 + back nav"
    - "Help screen: email/owner/copy/FAQ all working"
    - "Customer profile: rows + theme switch present, switch toggles UI"
    - "Centre-admin sparkles→/chatbot, help→/help nav"
  failed:
    - "Landing rating shows 4.9★ (must be 4.5★)"
  partial:
    - "Theme toggle: switch flips but Alert.alert 'Theme saved' silent on RN-web"

metadata:
  created_by: "main_agent"
  version: "4.0"
  test_sequence: 4
  run_ui: false

test_plan:
  current_focus:
    - "Homework / Daily Diary CRUD"
    - "AI Chatbot endpoint"
    - "Run-notifications endpoint decorator fix"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Iteration 4: Added Homework, AI Chatbot, and PDF report cards on top of existing iteration 3 (Tests, Lead analytics, Auto-tag).
      Please test:
      1. Homework: POST /api/homework as centre admin, GET as parent (linked to centre).
      2. Chatbot: POST /api/chatbot {"message":"Hi"} with any authed user — verify reply present.
      3. /api/admin/run-notifications now exists (super_admin only) — POST should return ok with issued count.
      4. Existing endpoints — regression smoke (auth login, list centres, parent dashboard).
      Use credentials in /app/memory/test_credentials.md (superadmin@lumiqo.com / lumiqo2025).
  - agent: "testing"
    message: |
      Iteration 4 FRONTEND testing complete (web preview, mobile 390x844). Major findings:
      - PASS: Centre-admin shows all 14 expected tabs (Overview…Analytics, incl. new Homework/Tests/Reports/Leads).
      - PASS: Homework tab — fill+assign produced row in Recent Assignments. POST /api/homework 200.
      - PASS: Tests tab — fill+schedule produced row in Upcoming Tests. POST /api/tests 200.
      - PASS: Leads tab loaded without crash (Conversion stat visible). GET /api/analytics/centre/leads 200.
      - PASS: Reports tab form fields render.
      - PASS: Sparkles ✨ → /chatbot, Help (?) → /help.
      - PASS: Chatbot greeting + 4 suggestion chips visible. POST /api/chatbot 200 (real Emergent LLM gpt-4o-mini, confirmed in backend logs). Back button returns to /centre-admin.
      - PASS: Help screen shows lumiqo@gmail.com, "OWNER Nima Founder, Lumiqo", Copy email button, 5 FAQ items that expand on tap.
      - PASS: Customer profile has Ask Lumi (gold-accented), Help & Contact (→/help), Share Lumiqo, theme Switch — switch flips visually.
      
      ❌ FAIL — landing rating: /app/frontend/app/index.tsx line 55 still hardcodes <Stat value="4.9★" label="Rating" /> instead of "4.5★". The stats.rating state is fetched but never used in JSX. Must be fixed.
      ⚠️ MINOR — theme toggle Alert: react-native-web's Alert.alert("Theme saved", …) does not visibly render on web preview (window.alert override captured zero calls; "Theme saved" not in DOM). Switch UI itself toggles correctly. Likely works on native; consider using a custom inline toast or document as web-only limitation.
      
      Flow F (parent dashboard) skipped per spec note ("optional, skip if too complex"). Existing parent flows already verified in earlier iteration.
      
      Earlier backend testing message preserved below.
      ---
      Iteration 4 backend testing complete — ALL 22 assertions PASSED, no failures.
      - Homework CRUD: POST/GET/DELETE /api/homework verified for centre_admin; parent visibility filter by class_level works (parent created via /api/students/offline returned one-time creds, used to log in and confirm filtered list).
      - AI Chatbot (/api/chatbot): real gpt-4o-mini reply received via Emergent LLM key (135 chars). Not a fallback.
      - /api/admin/run-notifications: now properly registered, super_admin POST returned {ok:true, issued:15}.
      - Smoke regression: super_admin & centre_admin login, GET /api/centres, GET /api/parent/dashboard, POST /api/notes (auto-tagging produced 3 tags via LLM) all 200.
      Note: centre_admin (centre@lumiqo.com) had no centre on first run; test auto-created one via POST /api/centres before exercising centre-scoped endpoints (this matches the test plan).
      Test script: /app/backend_test.py.