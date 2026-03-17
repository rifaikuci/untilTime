-- ===================================
-- Updated Routines Table
-- ===================================

CREATE TABLE IF NOT EXISTS routines
(
    id                      INT(11) UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userId                  INT(11) UNSIGNED NULL COMMENT 'Kullanıcı ID',
    deviceId                INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
    title                   VARCHAR(255) NOT NULL COMMENT 'Rutin başlığı',
    color                   VARCHAR(7) DEFAULT '#FF6B6B' COMMENT 'Rutin rengi (Hex code)',
    emoji                   VARCHAR(10) DEFAULT '⏱️' COMMENT 'Rutin emojisi',
    priority                ENUM('low', 'medium', 'high') DEFAULT 'medium' COMMENT 'Öncelik seviyesi',
    dailyGoalMinutes        INT DEFAULT 0 COMMENT 'Günlük hedef (dakika cinsinden)',
    note                    LONGTEXT COMMENT 'Rutin açıklaması/notu',
    totalAllTimeSeconds     INT DEFAULT 0 COMMENT 'Toplam harcanan süre (saniye)',
    streakDays              INT DEFAULT 0 COMMENT 'Kesintisiz gün sayısı',
    lastCompletedAt         DATETIME NULL COMMENT 'Son tamamlanma tarihi',
    isMainPage              TINYINT(1) DEFAULT 1 COMMENT '1=Ana sayfada göster, 0=Gizle',
    isActive                TINYINT(1) DEFAULT 1 COMMENT '1=Aktif, 0=Silindi (soft delete)',
    sortOrder               INT DEFAULT 0 COMMENT 'Sıralama',
    createdAt               DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT 'Oluşturulma tarihi',
    updatedAt               DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Güncellenme tarihi',

    CONSTRAINT fk_routines_device FOREIGN KEY (deviceId) REFERENCES devices (id) ON UPDATE CASCADE ON DELETE CASCADE,

    INDEX idx_deviceId (deviceId),
    INDEX idx_deviceId_isActive (deviceId, isActive),
    INDEX idx_deviceId_isActive_isMainPage (deviceId, isActive, isMainPage),
    INDEX idx_isActive (isActive),
    INDEX idx_isMainPage (isMainPage),
    INDEX idx_userId (userId),
    INDEX idx_priority (priority),
    INDEX idx_createdAt (createdAt)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
COMMENT = 'Kullanıcı rutinleri';

-- ===================================
-- Routine Reminders Table
-- ===================================

CREATE TABLE IF NOT EXISTS routine_reminders
(
    id              INT(11) UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    routineId       INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
    dayOfWeek       TINYINT(1) NOT NULL COMMENT '0=Pazar, 1=Pazartesi, ..., 6=Cumartesi',
    reminderTime    TIME NULL COMMENT 'Hatırlatma saati (opsiyonel)',
    isActive        TINYINT(1) DEFAULT 1 COMMENT '1=Aktif, 0=Deaktif',
    createdAt       DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt       DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_reminder_routine FOREIGN KEY (routineId) REFERENCES routines (id) ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE KEY unique_routine_day (routineId, dayOfWeek),

    INDEX idx_routineId (routineId),
    INDEX idx_dayOfWeek (dayOfWeek),
    INDEX idx_isActive (isActive)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
COMMENT = 'Rutin hatırlatma günleri';

-- ===================================
-- Routine Sessions/Logs Table
-- ===================================

CREATE TABLE IF NOT EXISTS routine_sessions
(
    id              INT(11) UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    routineId       INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
    deviceId        INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
    startedAt       DATETIME NOT NULL COMMENT 'Başlangıç tarihi/saati',
    endedAt         DATETIME NULL COMMENT 'Bitiş tarihi/saati',
    durationSeconds INT DEFAULT 0 COMMENT 'Oturum süresi (saniye)',
    notes           TEXT COMMENT 'Oturum notu',
    isCompleted     TINYINT(1) DEFAULT 0 COMMENT '1=Tamamlandı, 0=Tamamlanmadı',
    createdAt       DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt       DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_session_routine FOREIGN KEY (routineId) REFERENCES routines (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_session_device FOREIGN KEY (deviceId) REFERENCES devices (id) ON UPDATE CASCADE ON DELETE CASCADE,

    INDEX idx_routineId (routineId),
    INDEX idx_deviceId (deviceId),
    INDEX idx_startedAt (startedAt),
    INDEX idx_isCompleted (isCompleted),
    INDEX idx_routine_date (routineId, DATE(startedAt))
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
COMMENT = 'Rutin oturumları/seans kayıtları';

-- ===================================
-- Routine Goals Table (İsteğe bağlı - İstatistik takibi için)
-- ===================================

CREATE TABLE IF NOT EXISTS routine_daily_goals
(
    id              INT(11) UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    routineId       INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
    goalDate        DATE NOT NULL COMMENT 'Hedef tarihi',
    goalMinutes     INT DEFAULT 0 COMMENT 'Günün hedefi (dakika)',
    completedMinutes INT DEFAULT 0 COMMENT 'Tamamlanan dakika',
    status          ENUM('pending', 'in_progress', 'completed', 'failed') DEFAULT 'pending' COMMENT 'Gün durumu',
    createdAt       DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt       DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_goal_routine FOREIGN KEY (routineId) REFERENCES routines (id) ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE KEY unique_routine_date (routineId, goalDate),

    INDEX idx_routineId (routineId),
    INDEX idx_goalDate (goalDate),
    INDEX idx_status (status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
COMMENT = 'Günlük hedef takibi';

