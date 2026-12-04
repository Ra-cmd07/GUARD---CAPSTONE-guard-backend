"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const recentAttendanceController_1 = require("../controllers/recentAttendanceController");
const authMiddleware_1 = require("../middleware/authMiddleware");
const router = (0, express_1.Router)();
/**
 * GET /api/attendance/recent-detailed
 * Returns last 7 days of attendance with:
 * - Subject teacher + subject name
 * - Adviser name
 * - Parents with phone numbers
 */
router.get('/recent-detailed', authMiddleware_1.protect, recentAttendanceController_1.getRecentAttendanceDetailed);
/**
 * DELETE /api/attendance/partial/all
 * Deletes ALL partial attendance records (Recent Scan records)
 * Admin only
 */
router.delete('/partial/all', authMiddleware_1.protect, (0, authMiddleware_1.requireRole)('admin'), recentAttendanceController_1.deleteAllPartialAttendance);
/**
 * DELETE /api/attendance/partial/bulk
 * Deletes specific partial attendance records by IDs
 * Admin only
 * Body: { ids: number[] }
 */
router.delete('/partial/bulk', authMiddleware_1.protect, (0, authMiddleware_1.requireRole)('admin'), recentAttendanceController_1.deleteBulkPartialAttendance);
exports.default = router;
