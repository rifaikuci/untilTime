-- ============================================
-- UntilTime Database Schema
-- MySQL 5.7+ / MariaDB 10.3+
-- ============================================

CREATE DATABASE IF NOT EXISTS untiltime_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE untiltime_db;

-- ─── Kullanıcılar Tablosu ───
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `shortName` VARCHAR(100) DEFAULT NULL,
  `email` VARCHAR(255) DEFAULT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_email` (`email`),
  UNIQUE KEY `uk_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Cihazlar Tablosu ───
CREATE TABLE IF NOT EXISTS `devices` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `userId` INT(11) UNSIGNED DEFAULT NULL COMMENT 'Giriş yapan kullanıcı ID',
  `deviceId` VARCHAR(255) NOT NULL COMMENT 'Cihazın benzersiz kimliği',
  `appVersion` VARCHAR(20) DEFAULT NULL,
  `userAgent` TEXT DEFAULT NULL,
  `platform` VARCHAR(50) DEFAULT NULL COMMENT 'iOS / Android',
  `platformVersion` VARCHAR(20) DEFAULT NULL,
  `brandModel` VARCHAR(100) DEFAULT NULL,
  `ipAddress` VARCHAR(45) DEFAULT NULL,
  `macAddress` VARCHAR(50) DEFAULT NULL,
  `pushToken` VARCHAR(255) DEFAULT NULL COMMENT 'Bildirim göndermek için FCM/APNS token',
  `notificationsEnabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Bildirimlere izin verildi, 0=İzin yok',
  `lastLoginAt` DATETIME DEFAULT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_deviceId` (`deviceId`),
  KEY `idx_platform` (`platform`),
  KEY `idx_lastLoginAt` (`lastLoginAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Rutinler Tablosu ───
CREATE TABLE IF NOT EXISTS `routines` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `userId` INT(11) UNSIGNED DEFAULT NULL COMMENT 'Kullanıcıya aitse ID',
  `deviceId` INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
  `title` VARCHAR(255) NOT NULL COMMENT 'Rutin başlığı',
  `isMainPage` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Ana sayfada göster, 0=Gizle',
  `isActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Aktif, 0=Silindi (soft delete)',
  `sortOrder` INT(11) DEFAULT 0 COMMENT 'Sıralama',
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_deviceId` (`deviceId`),
  KEY `idx_isMainPage` (`isMainPage`),
  KEY `idx_isActive` (`isActive`),
  KEY `idx_deviceId_isActive` (`deviceId`, `isActive`),
  KEY `idx_deviceId_isActive_isMainPage` (`deviceId`, `isActive`, `isMainPage`),
  CONSTRAINT `fk_routines_device` FOREIGN KEY (`deviceId`) REFERENCES `devices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Rutin Hatırlatma Günleri Tablosu ───
CREATE TABLE IF NOT EXISTS `routine_reminders` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `routineId` INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
  `dayOfWeek` TINYINT(1) NOT NULL COMMENT '0=Pazar, 1=Pazartesi, ..., 6=Cumartesi',
  `reminderTime` TIME DEFAULT NULL COMMENT 'İsteğe bağlı hatırlatma saati',
  `isActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Aktif, 0=Pasif',
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_routine_day` (`routineId`, `dayOfWeek`),
  KEY `idx_routineId` (`routineId`),
  KEY `idx_dayOfWeek` (`dayOfWeek`),
  KEY `idx_isActive` (`isActive`),
  CONSTRAINT `fk_reminder_routine` FOREIGN KEY (`routineId`) REFERENCES `routines` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Rutin Zaman Kayıtları Tablosu ───
CREATE TABLE IF NOT EXISTS `routine_times` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `userId` INT(11) UNSIGNED DEFAULT NULL COMMENT 'Kullanıcıya aitse ID',
  `routineId` INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
  `deviceId` INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
  `startDate` DATETIME NOT NULL COMMENT 'Başlangıç zamanı',
  `endDate` DATETIME DEFAULT NULL COMMENT 'Bitiş zamanı (NULL = hala çalışıyor)',
  `totalSeconds` INT(11) UNSIGNED DEFAULT 0 COMMENT 'Toplam süre (saniye)',
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_routineId` (`routineId`),
  KEY `idx_deviceId` (`deviceId`),
  KEY `idx_startDate` (`startDate`),
  KEY `idx_endDate` (`endDate`),
  KEY `idx_routineId_endDate` (`routineId`, `endDate`),
  KEY `idx_routineId_startDate` (`routineId`, `startDate`),
  CONSTRAINT `fk_routine_times_routine` FOREIGN KEY (`routineId`) REFERENCES `routines` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_routine_times_device` FOREIGN KEY (`deviceId`) REFERENCES `devices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

