const pool = require('../../../config/database');

class Employee {
  /**
   * Create a new employee record
   * @param {Object} employeeData - Employee data
   * @returns {Promise<Object>} Created employee object with id
   */
  static async create(employeeData) {
    const connection = await pool.getConnection();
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
        status = 'Internship',
        joining_date,
        internship_end_date,
        salary,
        designation,
        manager_id,
        notes,
        password,
        password_generated_at
      } = employeeData;

      const [result] = await connection.query(
        `INSERT INTO employees 
        (user_id, employee_id, name, email, phone, address, department, position, status, joining_date, internship_end_date, salary, designation, manager_id, notes, password, password_generated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user_id || null,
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
          password || null,
          password_generated_at || null
        ]
      );

      return await this.findById(result.insertId);
    } finally {
      connection.release();
    }
  }

  /**
   * Find employee by ID
   * @param {number} id - Employee ID
   * @returns {Promise<Object|null>} Employee object or null if not found
   */
  static async findById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT 
          e.id,
          e.user_id,
          e.employee_id,
          e.name,
          e.email,
          e.phone,
          e.address,
          e.department,
          e.position,
          e.status,
          e.joining_date,
          e.internship_end_date,
          e.resignation_date,
          e.salary,
          e.designation,
          e.manager_id,
          e.notes,
          e.created_at,
          e.updated_at,
          mu.name as manager_name
        FROM employees e
        LEFT JOIN employees m ON e.manager_id = m.id
        LEFT JOIN users mu ON m.user_id = mu.id
        WHERE e.id = ?`,
        [id]
      );

      return rows.length > 0 ? rows[0] : null;
    } finally {
      connection.release();
    }
  }

  /**
   * Find employee by employee ID
   * @param {string} employeeId - Employee ID
   * @returns {Promise<Object|null>} Employee object or null if not found
   */
  static async findByEmployeeId(employeeId) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT 
          e.id,
          e.user_id,
          e.employee_id,
          e.name,
          e.email,
          e.phone,
          e.address,
          e.department,
          e.position,
          e.status,
          e.joining_date,
          e.internship_end_date,
          e.resignation_date,
          e.salary,
          e.designation,
          e.manager_id,
          e.notes,
          e.password,
          e.password_generated_at,
          e.created_at,
          e.updated_at,
          mu.name as manager_name
        FROM employees e
        LEFT JOIN employees m ON e.manager_id = m.id
        LEFT JOIN users mu ON m.user_id = mu.id
        WHERE e.employee_id = ?`,
        [employeeId]
      );

      return rows.length > 0 ? rows[0] : null;
    } finally {
      connection.release();
    }
  }

  /**
   * Find employee by user ID
   * @param {number} userId - User ID
   * @returns {Promise<Object|null>} Employee object or null if not found
   */
  static async findByUserId(userId) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT 
          e.id,
          e.user_id,
          e.employee_id,
          e.name,
          e.email,
          e.phone,
          e.address,
          e.department,
          e.position,
          e.status,
          e.joining_date,
          e.internship_end_date,
          e.resignation_date,
          e.salary,
          e.designation,
          e.manager_id,
          e.notes,
          e.created_at,
          e.updated_at,
          mu.name as manager_name
        FROM employees e
        LEFT JOIN employees m ON e.manager_id = m.id
        LEFT JOIN users mu ON m.user_id = mu.id
        WHERE e.user_id = ?`,
        [userId]
      );

      return rows.length > 0 ? rows[0] : null;
    } finally {
      connection.release();
    }
  }

  /**
   * Get all employees with optional filters
   * @param {Object} filters - Filter options {department, status, search}
   * @returns {Promise<Array>} Array of employees
   */
  static async getAll(filters = {}) {
    const connection = await pool.getConnection();
    try {
      let query = `SELECT 
        e.id,
        e.user_id,
        e.employee_id,
        e.name,
        e.email,
        e.phone,
        e.address,
        e.department,
        e.position,
        e.status,
        e.joining_date,
        e.internship_end_date,
        e.resignation_date,
        e.salary,
        e.designation,
        e.manager_id,
        e.notes,
        e.created_at,
        e.updated_at,
        mu.name as manager_name
      FROM employees e
      LEFT JOIN employees m ON e.manager_id = m.id
      LEFT JOIN users mu ON m.user_id = mu.id
      WHERE 1=1`;

      const params = [];

      if (filters.department) {
        query += ' AND e.department = ?';
        params.push(filters.department);
      }

      if (filters.status) {
        query += ' AND e.status = ?';
        params.push(filters.status);
      }

      if (filters.search) {
        query += ' AND (e.name LIKE ? OR e.employee_id LIKE ? OR e.email LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      query += ' ORDER BY e.id DESC';

      const [rows] = await connection.query(query, params);
      return rows;
    } finally {
      connection.release();
    }
  }

  /**
   * Update employee information
   * @param {number} id - Employee ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Object>} Updated employee object
   */
  static async update(id, updateData) {
    const connection = await pool.getConnection();
    try {
      const updates = [];
      const values = [];

      const allowedFields = [
        'name',
        'email',
        'phone',
        'address',
        'department',
        'position',
        'status',
        'internship_end_date',
        'resignation_date',
        'salary',
        'designation',
        'manager_id',
        'notes'
      ];

      for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
          updates.push(`${field} = ?`);
          values.push(updateData[field]);
        }
      }

      if (updates.length === 0) {
        return await this.findById(id);
      }

      values.push(id);
      const query = `UPDATE employees SET ${updates.join(', ')} WHERE id = ?`;
      await connection.query(query, values);

      return await this.findById(id);
    } finally {
      connection.release();
    }
  }

  /**
   * Update employee status (Internship, Permanent, Resigned)
   * @param {number} id - Employee ID
   * @param {string} status - New status
   * @param {Date} transitionDate - Date of transition
   * @returns {Promise<Object>} Updated employee object
   */
  static async updateStatus(id, status, transitionDate = null) {
    const connection = await pool.getConnection();
    try {
      const updateData = { status };

      if (status === 'Resigned' && transitionDate) {
        updateData.resignation_date = transitionDate;
      } else if (status === 'Permanent' && transitionDate) {
        // If moving from internship to permanent, set the end of internship
        const employee = await this.findById(id);
        if (employee && !employee.internship_end_date) {
          updateData.internship_end_date = transitionDate;
        }
      }

      return await this.update(id, updateData);
    } finally {
      connection.release();
    }
  }

  /**
   * Delete employee record
   * @param {number} id - Employee ID
   * @returns {Promise<boolean>} True if deletion was successful
   */
  static async delete(id) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query(
        'DELETE FROM employees WHERE id = ?',
        [id]
      );
      return result.affectedRows > 0;
    } finally {
      connection.release();
    }
  }

  /**
   * Check if employee ID already exists
   * @param {string} employeeId - Employee ID
   * @returns {Promise<boolean>} True if exists
   */
  static async employeeIdExists(employeeId) {
    const employee = await this.findByEmployeeId(employeeId);
    return employee !== null;
  }

  /**
   * Generate next available employee ID (e.g. EMP007)
   * @returns {Promise<string>} Next employee ID
   */
  static async getNextEmployeeId() {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT employee_id FROM employees WHERE employee_id REGEXP '^EMP[0-9]+$' ORDER BY CAST(SUBSTRING(employee_id, 4) AS UNSIGNED) DESC LIMIT 1`
      );
      if (rows.length === 0) return 'EMP001';
      const lastNum = parseInt(rows[0].employee_id.replace(/^EMP/, ''), 10);
      return 'EMP' + String(lastNum + 1).padStart(3, '0');
    } finally {
      connection.release();
    }
  }

  /**
   * Get employees by department
   * @param {string} department - Department name
   * @returns {Promise<Array>} Array of employees in the department
   */
  static async getByDepartment(department) {
    return await this.getAll({ department });
  }

  /**
   * Get employees by status
   * @param {string} status - Employee status
   * @returns {Promise<Array>} Array of employees with the status
   */
  static async getByStatus(status) {
    return await this.getAll({ status });
  }

  /**
   * Search employees by name or ID
   * @param {string} searchTerm - Search term (wildcard-compatible)
   * @returns {Promise<Array>} Array of matching employees
   */
  static async searchByNameOrId(searchTerm) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT e.id, e.employee_id, e.name, e.email, e.department, e.position, e.status
         FROM employees e
         WHERE e.name LIKE ? OR e.employee_id LIKE ? OR e.email LIKE ?
         ORDER BY e.name ASC`,
        [searchTerm, searchTerm, searchTerm]
      );
      return rows;
    } finally {
      connection.release();
    }
  }
}

module.exports = Employee;
