/**
 * Dummy Data Service
 *
 * Backend olmadan uygulamayı test etmek için kullanılır.
 * USE_DUMMY_DATA = true yapıldığında tüm ekranlar bu datayı kullanır.
 * Backend hazır olduğunda false yaparak gerçek API'ye geçebilirsiniz.
 */

export const USE_DUMMY_DATA = false;

// ─── Dummy Veriler ───

let _nextRoutineId = 7;
let _nextRoutineTimesId = 100;

const _dummyRoutines = [
  {
    id: 1,
    title: "Yazılım Geliştirme TEST DENEMESİ OLACAKTIR",
    isMainPage: 1,
    active: false,
    totalSeconds: 0,
    routineTimesId: null,
    created_at: "2026-02-15",
    color: "#6366F1",
    emoji: "💻",
    priority: "high",
    dailyGoalMinutes: 120,
    reminderDays: [1, 2, 3, 4, 5],
    note: "React Native projesini tamamla",
    totalAllTimeSeconds: 86400,
    streakDays: 12,
  },
  {
    id: 2,
    title: "Kitap Okuma",
    isMainPage: 1,
    active: true,
    totalSeconds: 2435,
    routineTimesId: 50,
    created_at: "2026-02-14",
    color: "#F59E0B",
    emoji: "📚",
    priority: "medium",
    dailyGoalMinutes: 30,
    reminderDays: [0, 1, 2, 3, 4, 5, 6],
    note: "Her gün en az 30 dakika oku",
    totalAllTimeSeconds: 54000,
    streakDays: 8,
  },
  {
    id: 3,
    title: "Egzersiz / Spor",
    isMainPage: 1,
    active: false,
    totalSeconds: 0,
    routineTimesId: null,
    created_at: "2026-02-10",
    color: "#10B981",
    emoji: "🏋️",
    priority: "high",
    dailyGoalMinutes: 60,
    reminderDays: [1, 3, 5],
    note: "",
    totalAllTimeSeconds: 43200,
    streakDays: 5,
  },
  {
    id: 4,
    title: "İngilizce Çalışma",
    isMainPage: 0,
    active: false,
    totalSeconds: 0,
    routineTimesId: null,
    created_at: "2026-02-08",
    color: "#3B82F6",
    emoji: "🇬🇧",
    priority: "medium",
    dailyGoalMinutes: 45,
    reminderDays: [1, 2, 3, 4, 5],
    note: "Duolingo + Netflix İngilizce altyazı",
    totalAllTimeSeconds: 21600,
    streakDays: 3,
  },
  {
    id: 5,
    title: "Meditasyon",
    isMainPage: 1,
    active: false,
    totalSeconds: 0,
    routineTimesId: null,
    created_at: "2026-02-05",
    color: "#8B5CF6",
    emoji: "🧘",
    priority: "low",
    dailyGoalMinutes: 15,
    reminderDays: [0, 1, 2, 3, 4, 5, 6],
    note: "Sabah uyanınca 15 dk",
    totalAllTimeSeconds: 10800,
    streakDays: 20,
  },
  {
    id: 6,
    title: "Proje Planlaması",
    isMainPage: 0,
    active: false,
    totalSeconds: 0,
    routineTimesId: null,
    created_at: "2026-01-28",
    color: "#EC4899",
    emoji: "📋",
    priority: "low",
    dailyGoalMinutes: 30,
    reminderDays: [1, 5],
    note: "",
    totalAllTimeSeconds: 7200,
    streakDays: 0,
  },
];

const _dummyRecords = {
  DAILY: [
    {
      date: "2026-02-21",
      totalSeconds: 5420,
      items: [
        { id: 1, startDate: "09:15:00", totalSeconds: 3600, active: 0 },
        { id: 2, startDate: "14:30:00", totalSeconds: 1820, active: 0 },
      ],
    },
  ],
  LAST_SEVEN_DAY: [
    {
      date: "2026-02-21",
      totalSeconds: 5420,
      items: [
        { id: 1, startDate: "09:15:00", totalSeconds: 3600, active: 0 },
        { id: 2, startDate: "14:30:00", totalSeconds: 1820, active: 0 },
      ],
    },
    {
      date: "2026-02-20",
      totalSeconds: 7200,
      items: [
        { id: 3, startDate: "08:00:00", totalSeconds: 3600, active: 0 },
        { id: 4, startDate: "13:00:00", totalSeconds: 2400, active: 0 },
        { id: 5, startDate: "18:00:00", totalSeconds: 1200, active: 0 },
      ],
    },
    {
      date: "2026-02-19",
      totalSeconds: 4500,
      items: [
        { id: 6, startDate: "10:00:00", totalSeconds: 2700, active: 0 },
        { id: 7, startDate: "16:00:00", totalSeconds: 1800, active: 0 },
      ],
    },
    {
      date: "2026-02-18",
      totalSeconds: 3200,
      items: [
        { id: 8, startDate: "11:30:00", totalSeconds: 3200, active: 0 },
      ],
    },
  ],
  LAST_THIRTY_DAY: [
    {
      date: "2026-02-21",
      totalSeconds: 5420,
      items: [
        { id: 1, startDate: "09:15:00", totalSeconds: 3600, active: 0 },
        { id: 2, startDate: "14:30:00", totalSeconds: 1820, active: 0 },
      ],
    },
    {
      date: "2026-02-20",
      totalSeconds: 7200,
      items: [
        { id: 3, startDate: "08:00:00", totalSeconds: 3600, active: 0 },
        { id: 4, startDate: "13:00:00", totalSeconds: 2400, active: 0 },
        { id: 5, startDate: "18:00:00", totalSeconds: 1200, active: 0 },
      ],
    },
    {
      date: "2026-02-15",
      totalSeconds: 9000,
      items: [
        { id: 9, startDate: "09:00:00", totalSeconds: 5400, active: 0 },
        { id: 10, startDate: "15:00:00", totalSeconds: 3600, active: 0 },
      ],
    },
    {
      date: "2026-02-10",
      totalSeconds: 6300,
      items: [
        { id: 11, startDate: "07:30:00", totalSeconds: 4500, active: 0 },
        { id: 12, startDate: "14:00:00", totalSeconds: 1800, active: 0 },
      ],
    },
    {
      date: "2026-02-01",
      totalSeconds: 2700,
      items: [
        { id: 13, startDate: "10:00:00", totalSeconds: 2700, active: 0 },
      ],
    },
  ],
  ALL: [],
};

// ALL = tüm kayıtların birleşimi
_dummyRecords.ALL = [..._dummyRecords.LAST_THIRTY_DAY];

// ─── Dummy API Fonksiyonları ───

const delay = (ms = 300) => new Promise(resolve => setTimeout(resolve, ms));

export const DummyAPI = {
  /**
   * Cihaz kontrolü
   */
  async deviceControl() {
    await delay(200);
    return {
      id: 1,
      deviceId: "DUMMY-DEVICE-001",
      platform: "iOS",
      isNew: false,
    };
  },

  /**
   * Ana sayfa rutinlerini getir (isMainPage = 1)
   */
  async getRoutinesMainPage() {
    await delay(400);
    return _dummyRoutines
      .filter(r => r.isMainPage === 1)
      .map(r => ({ ...r }));
  },

  /**
   * Tüm rutinleri getir
   */
  async getRoutines() {
    await delay(400);
    return _dummyRoutines.map(r => ({ ...r }));
  },

  /**
   * ID ile rutin getir
   */
  async getRoutineById(routineId) {
    await delay(200);
    const routine = _dummyRoutines.find(r => r.id === routineId);
    return routine ? { ...routine } : { error: "Rutin bulunamadı" };
  },

  /**
   * Yeni rutin kaydet
   */
  async saveRoutine(title, isMainPage, extras = {}) {
    await delay(300);
    const newRoutine = {
      id: _nextRoutineId++,
      title,
      isMainPage,
      active: false,
      totalSeconds: 0,
      routineTimesId: null,
      created_at: new Date().toISOString().split('T')[0],
      color: extras.color || '#FF6B6B',
      emoji: extras.emoji || '⏱️',
      priority: extras.priority || 'medium',
      dailyGoalMinutes: extras.dailyGoalMinutes || 0,
      reminderDays: extras.reminderDays || [],
      note: extras.note || '',
      totalAllTimeSeconds: 0,
      streakDays: 0,
    };
    _dummyRoutines.unshift(newRoutine);
    return { success: true, routineId: newRoutine.id };
  },

  /**
   * Rutin güncelle
   */
  async updateRoutine(routineId, title, isMainPage, extras = {}) {
    await delay(300);
    const routine = _dummyRoutines.find(r => r.id === routineId);
    if (routine) {
      routine.title = title;
      routine.isMainPage = isMainPage;
      if (extras.color) routine.color = extras.color;
      if (extras.emoji) routine.emoji = extras.emoji;
      if (extras.priority) routine.priority = extras.priority;
      if (extras.dailyGoalMinutes !== undefined) routine.dailyGoalMinutes = extras.dailyGoalMinutes;
      if (extras.reminderDays) routine.reminderDays = extras.reminderDays;
      if (extras.note !== undefined) routine.note = extras.note;
      return { success: true };
    }
    return { success: false };
  },

  /**
   * Ana sayfa durumunu toggle et
   */
  async updateRoutineMainPage(routineId) {
    await delay(200);
    const routine = _dummyRoutines.find(r => r.id === routineId);
    if (routine) {
      routine.isMainPage = routine.isMainPage === 1 ? 0 : 1;
      return { success: true };
    }
    return { success: false };
  },

  /**
   * Rutin sil
   */
  async deleteRoutine(routineId) {
    await delay(300);
    const index = _dummyRoutines.findIndex(r => r.id === routineId);
    if (index > -1) {
      _dummyRoutines.splice(index, 1);
      return { success: true };
    }
    return { success: false };
  },

  /**
   * Zamanlayıcı başlat
   */
  async startRoutineTimes(routineId) {
    await delay(200);
    const newTimesId = _nextRoutineTimesId++;
    const routine = _dummyRoutines.find(r => r.id === routineId);
    if (routine) {
      routine.active = true;
      routine.routineTimesId = newTimesId;
      routine.totalSeconds = 0;
    }
    return { success: true, routineTimesId: newTimesId };
  },

  /**
   * Zamanlayıcı durdur
   */
  async finishRoutineTimes(routineId) {
    await delay(200);
    const routine = _dummyRoutines.find(r => r.id === routineId);
    if (routine) {
      routine.active = false;
      routine.totalSeconds = 0;
      routine.routineTimesId = null;
    }
    return { success: true };
  },

  /**
   * Rutin zaman kayıtlarını getir
   */
  async getRoutineTimes(routineId, timeType) {
    await delay(400);
    const routine = _dummyRoutines.find(r => r.id === routineId);
    const records = _dummyRecords[timeType] || _dummyRecords.DAILY;

    let totalSec = 0;
    records.forEach(r => { totalSec += r.totalSeconds; });

    return {
      totalSeconds: routine?.active ? (routine.totalSeconds || 125) : totalSec,
      active: routine?.active ? 1 : 0,
      activeRoutineTimesId: routine?.active ? (routine.routineTimesId || null) : null,
      records,
    };
  },
};
