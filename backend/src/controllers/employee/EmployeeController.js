const EmployeeService = require('../../services/employee/EmployeeService');
const Employee = require('../../models/employee/Employee');
const EmployeeDocument = require('../../models/employee/EmployeeDocument');

class EmployeeController {
  /**
   * Create a new employee
   * POST /api/employees
   */
  static async createEmployee(req, res) {
    try {
      const {
        user_id,
        employee_id,
        name,
        email,
        phone,
        address,
        department,
        position,
        status,
        joining_date,
        internship_end_date,
        salary,
        designation,
        manager_id,
        notes,
        role
      } = req.body;

      // Validate required fields
      if (!employee_id || !joining_date) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: employee_id, joining_date'
        });
      }

      // Check if employee_id already exists
      if (await Employee.employeeIdExists(employee_id)) {
        return res.status(409).json({
          success: false,
          message: 'Employee ID already exists'
        });
      }

      const employeeData = {
        user_id: user_id || null,
        employee_id,
        name,
        email,
        phone,
        address,
        department,
        position,
        status: status || 'Internship',
        joining_date,
        internship_end_date,
        salary,
        designation,
        manager_id,
        notes
      };

      const roleData = role ? { ...role, start_date: joining_date } : null;

      const result = await EmployeeService.createEmployee(employeeData, roleData);

      return res.status(201).json(result);
    } catch (err) {
      console.error('Create employee error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to create employee'
      });
    }
  }

  /**
   * Get employee by ID
   * GET /api/employees/:id
   */
  static async getEmployeeById(req, res) {
    try {
      const { id } = req.params;

      const result = await EmployeeService.getEmployeeProfile(id);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Get employee error:', err);
      return res.status(404).json({
        success: false,
        message: err.message || 'Employee not found'
      });
    }
  }

  /**
   * Get all employees
   * GET /api/employees?department=&status=&search=
   */
  static async getAllEmployees(req, res) {
    try {
      const { department, status, search } = req.query;

      const filters = {};
      if (department) filters.department = department;
      if (status) filters.status = status;
      if (search) filters.search = search;

      const result = await EmployeeService.getAllEmployees(filters);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Get all employees error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to retrieve employees'
      });
    }
  }

  /**
   * Update employee
   * PUT /api/employees/:id
   */
  static async updateEmployee(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const result = await EmployeeService.updateEmployee(id, updateData);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Update employee error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to update employee'
      });
    }
  }

  /**
   * Update employee status
   * PATCH /api/employees/:id/status
   */
  static async updateEmployeeStatus(req, res) {
    try {
      const { id } = req.params;
      const { status, transition_date, role } = req.body;

      if (!status) {
        return res.status(400).json({
          success: false,
          message: 'Status is required'
        });
      }

      const result = await EmployeeService.updateEmployeeStatus(
        id,
        status,
        transition_date || new Date(),
        role
      );

      return res.status(200).json(result);
    } catch (err) {
      console.error('Update status error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to update status'
      });
    }
  }

  /**
   * Upload employee document
   * POST /api/employees/:id/documents
   */
  static async uploadDocument(req, res) {
    try {
      // Handle file upload using multer
      req.uploadSingle(req, res, async (err) => {
        if (err) {
          console.error('Multer error:', err);
          return res.status(400).json({
            success: false,
            message: err.message || 'File upload failed'
          });
        }

        if (!req.file) {
          return res.status(400).json({
            success: false,
            message: 'No file uploaded'
          });
        }

        try {
          const { id } = req.params;
          const { document_type } = req.body;
          const uploadedBy = req.user?.type === 'employee' ? null : req.user?.id;  // From auth middleware

          if (!document_type) {
            // Clean up uploaded file
            const fs = require('fs');
            fs.unlinkSync(req.file.path);
            return res.status(400).json({
              success: false,
              message: 'Missing required field: document_type'
            });
          }

          // Generate file path URL
          const fileUrl = `/uploads/documents/${req.file.filename}`;
          const documentName = req.file.originalname;

          const result = await EmployeeService.uploadDocument(
            id,
            document_type,
            documentName,
            fileUrl,
            uploadedBy
          );

          return res.status(201).json(result);
        } catch (err) {
          console.error('Upload document error:', err);
          // Clean up uploaded file on error
          try {
            const fs = require('fs');
            fs.unlinkSync(req.file.path);
          } catch (cleanupErr) {
            console.warn('File cleanup failed:', cleanupErr);
          }
          return res.status(500).json({
            success: false,
            message: err.message || 'Failed to upload document'
          });
        }
      });
    } catch (err) {
      console.error('Upload document error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to upload document'
      });
    }
  }

  /**
   * Get employee documents
   * GET /api/employees/:id/documents?type=
   */
  static async getDocuments(req, res) {
    try {
      const { id } = req.params;
      const { type } = req.query;

      let documents;
      if (type) {
        documents = await EmployeeDocument.getByType(id, type);
      } else {
        documents = await EmployeeDocument.getByEmployee(id);
      }

      return res.status(200).json({
        success: true,
        data: documents,
        count: documents.length,
        message: 'Documents retrieved successfully'
      });
    } catch (err) {
      console.error('Get documents error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to retrieve documents'
      });
    }
  }

  /**
   * Delete document
   * DELETE /api/employees/:employeeId/documents/:docId
   */
  static async deleteDocument(req, res) {
    try {
      const { employeeId, docId } = req.params;

      // Get document details before deleting
      const document = await EmployeeDocument.findById(docId);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Delete database record
      const deleted = await EmployeeDocument.delete(docId);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Delete actual file from filesystem
      if (document.file_path) {
        try {
          const fs = require('fs');
          const path = require('path');
          // Extract filename from URL path
          const filePath = document.file_path.replace(/^\/uploads\//, '');
          const fullPath = path.join(__dirname, '../../uploads', filePath);
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
          }
        } catch (fileErr) {
          console.warn('File deletion failed:', fileErr);
          // Don't fail the request if file deletion fails
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Document deleted successfully'
      });
    } catch (err) {
      console.error('Delete document error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to delete document'
      });
    }
  }

  /**
   * Get employees by status
   * GET /api/employees/status/:status
   */
  static async getByStatus(req, res) {
    try {
      const { status } = req.params;

      const result = await EmployeeService.getEmployeesByStatus(status);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Get by status error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to retrieve employees'
      });
    }
  }

  /**
   * Get employees by department
   * GET /api/employees/department/:department
   */
  static async getByDepartment(req, res) {
    try {
      const { department } = req.params;

      const result = await EmployeeService.getEmployeesByDepartment(department);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Get by department error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to retrieve employees'
      });
    }
  }

  /**
   * Get next available employee ID
   * GET /api/employees/next-id
   */
  static async getNextEmployeeId(req, res) {
    try {
      const result = await Employee.getNextEmployeeId();
      return res.status(200).json({ success: true, data: { next_id: result } });
    } catch (err) {
      console.error('Get next employee ID error:', err);
      return res.status(500).json({ success: false, message: err.message || 'Failed to generate employee ID' });
    }
  }

  /**
   * Delete employee
   * DELETE /api/employees/:id
   */
  static async deleteEmployee(req, res) {
    try {
      const { id } = req.params;

      const result = await EmployeeService.deleteEmployee(id);

      return res.status(200).json(result);
    } catch (err) {
      console.error('Delete employee error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Failed to delete employee'
      });
    }
  }
}

module.exports = EmployeeController;
