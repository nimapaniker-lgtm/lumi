import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = "lumiqo_token";

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}
export async function setToken(token: string | null) {
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

async function request<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}/api${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail)) msg = j.detail.map((e: any) => e.msg || JSON.stringify(e)).join(", ");
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  // auth
  login: (email: string, password: string) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (data: { email: string; password: string; name: string; role?: string }) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  me: () => request("/auth/me"),
  logout: () => request("/auth/logout", { method: "POST" }),

  // centres
  listCentres: (params: { class_level?: string; location?: string; q?: string } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([_, v]) => v) as any
    ).toString();
    return request(`/centres${qs ? `?${qs}` : ""}`);
  },
  getCentre: (id: string) => request(`/centres/${id}`),
  createCentre: (data: any) => request("/centres", { method: "POST", body: JSON.stringify(data) }),
  updateCentre: (id: string, data: any) =>
    request(`/centres/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  setCentreStatus: (id: string, status: string) =>
    request(`/centres/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  deleteCentre: (id: string) => request(`/centres/${id}`, { method: "DELETE" }),
  myCentre: () => request("/centres/mine/owned"),

  // bookings
  createBooking: (data: any) => request("/bookings", { method: "POST", body: JSON.stringify(data) }),
  myBookings: () => request("/bookings/mine"),
  centreBookings: (centreId: string) => request(`/bookings/centre/${centreId}`),
  allBookings: () => request("/bookings"),
  setBookingStatus: (id: string, status: string) =>
    request(`/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  // reviews
  createReview: (data: any) => request("/reviews", { method: "POST", body: JSON.stringify(data) }),
  centreReviews: (id: string) => request(`/reviews/centre/${id}`),

  // notifications
  notifications: () => request("/notifications"),
  markAllRead: () => request("/notifications/read-all", { method: "POST" }),

  // master
  locations: () => request("/locations"),
  addLocation: (name: string) => request("/locations", { method: "POST", body: JSON.stringify({ name }) }),
  removeLocation: (id: string) => request(`/locations/${id}`, { method: "DELETE" }),
  subjects: () => request("/subjects"),
  addSubject: (name: string) => request("/subjects", { method: "POST", body: JSON.stringify({ name }) }),
  removeSubject: (id: string) => request(`/subjects/${id}`, { method: "DELETE" }),

  // analytics
  platformAnalytics: () => request("/analytics/platform"),
  centreAnalytics: () => request("/analytics/centre"),

  // ai
  recommendations: (data: { class_level?: string; subjects?: string[]; location?: string }) =>
    request("/recommendations", { method: "POST", body: JSON.stringify(data) }),

  // students / attendance / fees (centre admin)
  listStudents: () => request("/students"),
  addStudent: (data: any) => request("/students", { method: "POST", body: JSON.stringify(data) }),
  removeStudent: (id: string) => request(`/students/${id}`, { method: "DELETE" }),
  getAttendance: (date: string) => request(`/attendance?date=${date}`),
  markAttendance: (student_id: string, date: string, present: boolean) =>
    request("/attendance", { method: "POST", body: JSON.stringify({ student_id, date, present }) }),
  getFees: (month: string) => request(`/fees?month=${month}`),
  markFees: (student_id: string, month: string, paid: boolean, amount?: number) =>
    request("/fees", { method: "POST", body: JSON.stringify({ student_id, month, paid, amount }) }),

  // super admin: centre admin credentials management
  listCentreAdmins: () => request("/admin/centre-admins"),
  createCentreAdmin: (data: { email: string; password: string; name: string; centre_id: string }) =>
    request("/admin/centre-admins", { method: "POST", body: JSON.stringify(data) }),
  removeCentreAdmin: (id: string) => request(`/admin/centre-admins/${id}`, { method: "DELETE" }),

  // admissions
  requestAdmission: (data: any) => request("/admissions", { method: "POST", body: JSON.stringify(data) }),
  myAdmissions: () => request("/admissions/mine"),
  centreAdmissions: () => request("/admissions/centre"),
  setAdmissionStatus: (id: string, status: string) =>
    request(`/admissions/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  getAdmissionMessages: (id: string) => request(`/admissions/${id}/messages`),
  sendAdmissionMessage: (id: string, text: string) =>
    request(`/admissions/${id}/messages`, { method: "POST", body: JSON.stringify({ text }) }),

  // offline student creation
  createStudentOffline: (data: any) => request("/students/offline", { method: "POST", body: JSON.stringify(data) }),
  updateStudent: (id: string, data: any) => request(`/students/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  resetParent: (id: string) => request(`/students/${id}/reset-parent`, { method: "POST" }),

  // timetable / notes / reports
  getTimetable: (centre_id?: string) => request(`/timetable${centre_id ? `?centre_id=${centre_id}` : ""}`),
  addTimetableSlot: (data: any) => request("/timetable", { method: "POST", body: JSON.stringify(data) }),
  delTimetable: (id: string) => request(`/timetable/${id}`, { method: "DELETE" }),
  getNotes: (centre_id?: string, subject?: string) => {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries({ centre_id, subject }).filter(([_, v]) => v) as any)).toString();
    return request(`/notes${qs ? `?${qs}` : ""}`);
  },
  getNote: (id: string) => request(`/notes/${id}`),
  createNote: (data: any) => request("/notes", { method: "POST", body: JSON.stringify(data) }),
  delNote: (id: string) => request(`/notes/${id}`, { method: "DELETE" }),
  createReport: (data: any) => request("/reports", { method: "POST", body: JSON.stringify(data) }),
  studentReports: (sid: string) => request(`/reports/student/${sid}`),

  // parent
  parentDashboard: () => request("/parent/dashboard"),

  // misc
  centreCompleteness: (id: string) => request(`/centres/${id}/completeness`),
  nearbyCentres: (lat: number, lng: number, max_km = 50) =>
    request("/centres/nearby", { method: "POST", body: JSON.stringify({ lat, lng, max_km }) }),
  activity: () => request("/activity"),
  exportStudents: () => request("/export/students"),
  exportAttendance: () => request("/export/attendance"),
  exportFees: () => request("/export/fees"),
  runNotifications: () => request("/admin/run-notifications", { method: "POST" }),

  // verified flag
  setVerified: (id: string, verified: boolean) =>
    request(`/centres/${id}/verified`, { method: "PATCH", body: JSON.stringify({ verified }) }),

  // tests / exams
  listTests: (centre_id?: string) => request(`/tests${centre_id ? `?centre_id=${centre_id}` : ""}`),
  createTest: (data: any) => request("/tests", { method: "POST", body: JSON.stringify(data) }),
  delTest: (id: string) => request(`/tests/${id}`, { method: "DELETE" }),

  // lead analytics
  centreLeads: () => request("/analytics/centre/leads"),

  // report card PDF
  reportHtml: (rid: string) => request(`/reports/${rid}/html`),

  // homework / daily diary
  listHomework: () => request("/homework"),
  createHomework: (data: any) => request("/homework", { method: "POST", body: JSON.stringify(data) }),
  delHomework: (id: string) => request(`/homework/${id}`, { method: "DELETE" }),

  // chatbot
  chatbot: (message: string, history: { role: string; content: string }[] = []) =>
    request("/chatbot", { method: "POST", body: JSON.stringify({ message, history }) }),

  // public stats (landing page)
  publicStats: () => request("/stats/public"),
};
