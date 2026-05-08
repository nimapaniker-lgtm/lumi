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
    working: "NA"
    file: "/app/frontend/app/centre-admin.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false

  - task: "Parent: Homework + Tests tabs, AI Chatbot FAB"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/parent.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false

  - task: "Help / Contact screen + Chatbot screen + Theme toggle in Profile"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/help.tsx, /app/frontend/app/chatbot.tsx, /app/frontend/app/(customer)/profile.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false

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
      Iteration 4 backend testing complete — ALL 22 assertions PASSED, no failures.
      - Homework CRUD: POST/GET/DELETE /api/homework verified for centre_admin; parent visibility filter by class_level works (parent created via /api/students/offline returned one-time creds, used to log in and confirm filtered list).
      - AI Chatbot (/api/chatbot): real gpt-4o-mini reply received via Emergent LLM key (135 chars). Not a fallback.
      - /api/admin/run-notifications: now properly registered, super_admin POST returned {ok:true, issued:15}.
      - Smoke regression: super_admin & centre_admin login, GET /api/centres, GET /api/parent/dashboard, POST /api/notes (auto-tagging produced 3 tags via LLM) all 200.
      Note: centre_admin (centre@lumiqo.com) had no centre on first run; test auto-created one via POST /api/centres before exercising centre-scoped endpoints (this matches the test plan).
      Test script: /app/backend_test.py.