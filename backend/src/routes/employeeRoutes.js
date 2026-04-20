const express = require('express');
const EmployeeController = require('../controllers/employee/EmployeeController');
const { optionalAuthMiddleware } = require('../middlewares/authMiddleware');

const router = express.Router();

// Create a new employee
router.post('/', EmployeeController.createEmployee);

// Get all employees (with optional filters)
router.get('/', EmployeeController.getAllEmployees);

// Get next available employee ID
router.get('/next-id', EmployeeController.getNextEmployeeId);

// Get employees by status
router.get('/status/:status', EmployeeController.getByStatus);

// Get employees by department
router.get('/department/:department', EmployeeController.getByDepartment);

// Get employee by ID with full profile
router.get('/:id', EmployeeController.getEmployeeById);

// Update employee information
router.put('/:id', EmployeeController.updateEmployee);

// Update employee status (Probation -> Permanent -> Resigned)
router.patch('/:id/status', EmployeeController.updateEmployeeStatus);

// Upload employee document (with optional auth)
router.post('/:id/documents', optionalAuthMiddleware, EmployeeController.uploadDocument);

// Get employee documents (with optional auth)
router.get('/:id/documents', optionalAuthMiddleware, EmployeeController.getDocuments);

// Delete employee document (with optional auth)
router.delete('/:employeeId/documents/:docId', optionalAuthMiddleware, EmployeeController.deleteDocument);

// Delete employee
router.delete('/:id', EmployeeController.deleteEmployee);

module.exports = router;
