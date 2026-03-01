<?php
/**
 * Routine Controller
 *
 * Rutin CRUD işlemlerini yönetir.
 */

class RoutineController {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    /**
     * Yeni rutin kaydet
     */
    public function saveRoutine(int $deviceId, string $title, int $isMainPage): array {
        if (empty(trim($title))) {
            return ['success' => false, 'message' => 'Rutin adı boş olamaz.'];
        }

        try {
            $stmt = $this->db->prepare("
                INSERT INTO routines (device_id, title, is_main_page, is_active, created_at, updated_at)
                VALUES (:deviceId, :title, :isMainPage, 1, NOW(), NOW())
            ");
            $stmt->execute([
                'deviceId'   => $deviceId,
                'title'      => trim($title),
                'isMainPage' => $isMainPage,
            ]);

            return [
                'success'   => true,
                'routineId' => $this->db->lastInsertId(),
                'message'   => 'Rutin başarıyla kaydedildi.',
            ];
        } catch (Exception $e) {
            error_log("saveRoutine Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Rutin kaydedilirken hata oluştu.'];
        }
    }

    /**
     * Cihaza ait tüm rutinleri getir
     */
    public function getRoutines(int $deviceId): array {
        $stmt = $this->db->prepare("
            SELECT
                r.id,
                r.title,
                r.is_main_page as isMainPage,
                r.is_active,
                r.created_at,
                COALESCE(
                    (SELECT TIMESTAMPDIFF(SECOND, rt.start_date, NOW())
                     FROM routine_times rt
                     WHERE rt.routine_id = r.id
                       AND rt.end_date IS NULL
                     ORDER BY rt.id DESC LIMIT 1
                    ), 0
                ) as totalSeconds,
                CASE
                    WHEN EXISTS (
                        SELECT 1 FROM routine_times rt
                        WHERE rt.routine_id = r.id AND rt.end_date IS NULL
                    ) THEN 1
                    ELSE 0
                END as active,
                (SELECT rt.id FROM routine_times rt
                 WHERE rt.routine_id = r.id AND rt.end_date IS NULL
                 ORDER BY rt.id DESC LIMIT 1
                ) as routineTimesId
            FROM routines r
            WHERE r.device_id = :deviceId
              AND r.is_active = 1
            ORDER BY r.created_at DESC
        ");
        $stmt->execute(['deviceId' => $deviceId]);
        return $stmt->fetchAll();
    }

    /**
     * Ana sayfadaki rutinleri getir (is_main_page = 1)
     */
    public function getRoutinesMainPage(int $deviceId): array {
        $stmt = $this->db->prepare("
            SELECT
                r.id,
                r.title,
                r.is_main_page as isMainPage,
                r.is_active,
                r.created_at,
                COALESCE(
                    (SELECT TIMESTAMPDIFF(SECOND, rt.start_date, NOW())
                     FROM routine_times rt
                     WHERE rt.routine_id = r.id
                       AND rt.end_date IS NULL
                     ORDER BY rt.id DESC LIMIT 1
                    ), 0
                ) as totalSeconds,
                CASE
                    WHEN EXISTS (
                        SELECT 1 FROM routine_times rt
                        WHERE rt.routine_id = r.id AND rt.end_date IS NULL
                    ) THEN 1
                    ELSE 0
                END as active,
                (SELECT rt.id FROM routine_times rt
                 WHERE rt.routine_id = r.id AND rt.end_date IS NULL
                 ORDER BY rt.id DESC LIMIT 1
                ) as routineTimesId
            FROM routines r
            WHERE r.device_id = :deviceId
              AND r.is_active = 1
              AND r.is_main_page = 1
            ORDER BY r.created_at DESC
        ");
        $stmt->execute(['deviceId' => $deviceId]);
        return $stmt->fetchAll();
    }

    /**
     * ID'ye göre rutin bilgisi getir
     */
    public function getRoutineById(int $routineId): array {
        $stmt = $this->db->prepare("
            SELECT id, title, is_main_page as isMainPage, is_active, created_at
            FROM routines
            WHERE id = :routineId AND is_active = 1
            LIMIT 1
        ");
        $stmt->execute(['routineId' => $routineId]);
        $routine = $stmt->fetch();

        return $routine ?: ['error' => 'Rutin bulunamadı.'];
    }

    /**
     * Rutin güncelle
     */
    public function updateRoutine(int $routineId, string $title, int $isMainPage): array {
        if (empty(trim($title))) {
            return ['success' => false, 'message' => 'Rutin adı boş olamaz.'];
        }

        try {
            $stmt = $this->db->prepare("
                UPDATE routines
                SET title = :title,
                    is_main_page = :isMainPage,
                    updated_at = NOW()
                WHERE id = :routineId
            ");
            $stmt->execute([
                'title'      => trim($title),
                'isMainPage' => $isMainPage,
                'routineId'  => $routineId,
            ]);

            return ['success' => true, 'message' => 'Rutin güncellendi.'];
        } catch (Exception $e) {
            error_log("updateRoutine Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Güncelleme sırasında hata oluştu.'];
        }
    }

    /**
     * Rutinin ana sayfa durumunu toggle et
     */
    public function updateRoutineMainPage(int $routineId): array {
        try {
            $stmt = $this->db->prepare("
                UPDATE routines
                SET is_main_page = CASE WHEN is_main_page = 1 THEN 0 ELSE 1 END,
                    updated_at = NOW()
                WHERE id = :routineId
            ");
            $stmt->execute(['routineId' => $routineId]);

            return ['success' => true, 'message' => 'Ana sayfa durumu güncellendi.'];
        } catch (Exception $e) {
            error_log("updateRoutineMainPage Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Güncelleme sırasında hata oluştu.'];
        }
    }

    /**
     * Rutin sil (soft delete)
     */
    public function deleteRoutine(int $routineId, int $deviceId): array {
        try {
            $stmt = $this->db->prepare("
                UPDATE routines
                SET is_active = 0, updated_at = NOW()
                WHERE id = :routineId AND device_id = :deviceId
            ");
            $stmt->execute([
                'routineId' => $routineId,
                'deviceId'  => $deviceId,
            ]);

            return ['success' => true, 'message' => 'Rutin silindi.'];
        } catch (Exception $e) {
            error_log("deleteRoutine Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Silme sırasında hata oluştu.'];
        }
    }
}

