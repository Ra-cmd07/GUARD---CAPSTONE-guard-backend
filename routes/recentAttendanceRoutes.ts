import { Router } from 'express';
import { 
  getRecentAttendanceDetailed,
  deleteAllPartialAttendance,
  deleteBulkPartialAttendance
} from '../controllers/recentAttendanceController';
import { protect, requireRole } from '../middleware/authMiddleware';

const router = Router();

/**
 * GET /api/attendance/recent-detailed
 * Returns last 7 days of attendance with:
 * - Subject teacher + subject name
 * - Adviser name
 * - Parents with phone numbers
 */
router.get('/recent-detailed', protect, getRecentAttendanceDetailed);

/**
 * DELETE /api/attendance/partial/all
 * Deletes ALL partial attendance records (Recent Scan records)
 * Admin only
 */
router.delete('/partial/all', protect, requireRole('admin'), deleteAllPartialAttendance);

/**
 * DELETE /api/attendance/partial/bulk
 * Deletes specific partial attendance records by IDs
 * Admin only
 * Body: { ids: number[] }
 */
router.delete('/partial/bulk', protect, requireRole('admin'), deleteBulkPartialAttendance);

export default router;
