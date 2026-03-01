-- ============================================
-- UntilTime Database Schema
-- MySQL 5.7+ / MariaDB 10.3+
-- ============================================

CREATE DATABASE IF NOT EXISTS untiltime_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE untiltime_db;

-- ─── Cihazlar Tablosu ───
CREATE TABLE IF NOT EXISTS `devices` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `device_id` VARCHAR(255) NOT NULL COMMENT 'Cihazın benzersiz kimliği',
  `app_version` VARCHAR(20) DEFAULT NULL,
  `user_agent` TEXT DEFAULT NULL,
  `platform` VARCHAR(50) DEFAULT NULL COMMENT 'iOS / Android',
  `platform_version` VARCHAR(20) DEFAULT NULL,
  `brand_model` VARCHAR(100) DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `mac_address` VARCHAR(50) DEFAULT NULL,
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_device_id` (`device_id`),
  KEY `idx_platform` (`platform`),
  KEY `idx_last_login` (`last_login_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Rutinler Tablosu ───
CREATE TABLE IF NOT EXISTS `routines` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `device_id` INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
  `title` VARCHAR(255) NOT NULL COMMENT 'Rutin başlığı',
  `is_main_page` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Ana sayfada göster, 0=Gizle',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=Aktif, 0=Silindi (soft delete)',
  `sort_order` INT(11) DEFAULT 0 COMMENT 'Sıralama',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_device_id` (`device_id`),
  KEY `idx_main_page` (`is_main_page`),
  KEY `idx_active` (`is_active`),
  KEY `idx_device_active` (`device_id`, `is_active`),
  KEY `idx_device_active_main` (`device_id`, `is_active`, `is_main_page`),
  CONSTRAINT `fk_routines_device` FOREIGN KEY (`device_id`) REFERENCES `devices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Rutin Zaman Kayıtları Tablosu ───
CREATE TABLE IF NOT EXISTS `routine_times` (
  `id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
  `routine_id` INT(11) UNSIGNED NOT NULL COMMENT 'Rutin ID (FK)',
  `device_id` INT(11) UNSIGNED NOT NULL COMMENT 'Cihaz ID (FK)',
  `start_date` DATETIME NOT NULL COMMENT 'Başlangıç zamanı',
  `end_date` DATETIME DEFAULT NULL COMMENT 'Bitiş zamanı (NULL = hala çalışıyor)',
  `total_seconds` INT(11) UNSIGNED DEFAULT 0 COMMENT 'Toplam süre (saniye)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_routine_id` (`routine_id`),
  KEY `idx_device_id` (`device_id`),
  KEY `idx_start_date` (`start_date`),
  KEY `idx_end_date` (`end_date`),
  KEY `idx_routine_active` (`routine_id`, `end_date`),
  KEY `idx_routine_date` (`routine_id`, `start_date`),
  CONSTRAINT `fk_routine_times_routine` FOREIGN KEY (`routine_id`) REFERENCES `routines` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_routine_times_device` FOREIGN KEY (`device_id`) REFERENCES `devices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── API Loglama Tablosu (İsteğe bağlı) ───
CREATE TABLE IF NOT EXISTS `api_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `device_id` INT(11) UNSIGNED DEFAULT NULL,
  `method` VARCHAR(100) NOT NULL,
  `request_body` JSON DEFAULT NULL,
  `response_code` SMALLINT DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `user_agent` TEXT DEFAULT NULL,
  `execution_time_ms` INT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_device_id` (`device_id`),
  KEY `idx_method` (`method`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

