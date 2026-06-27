const pool = require('../../../config/database');

class ExternalTrainer {
  /**
   * Create a new external trainer
   * @param {Object} trainerData - Trainer data
   * @returns {Promise<Object>} Created trainer object
   */
  static async create(trainerData) {
    const connection = await pool.getConnection();
    try {
      const { name, email, phone, designation, organization, notes } = trainerData;

      const [result] = await connection.query(
        `INSERT INTO external_trainers (name, email, phone, designation, organization, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [name, email || null, phone || null, designation || null, organization || null, notes || null]
      );

      return await this.findById(result.insertId);
    } finally {
      connection.release();
    }
  }

  /**
   * Find external trainer by ID
   * @param {number} id - Trainer ID
   * @returns {Promise<Object|null>} Trainer object or null
   */
  static async findById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        'SELECT * FROM external_trainers WHERE id = ?',
        [id]
      );
      return rows.length > 0 ? rows[0] : null;
    } finally {
      connection.release();
    }
  }

  /**
   * Get all external trainers with optional search
   * @param {Object} filters - Filter options
   * @returns {Promise<Array>} Array of trainers
   */
  static async getAll(filters = {}) {
    const connection = await pool.getConnection();
    try {
      let query = 'SELECT * FROM external_trainers WHERE 1=1';
      const params = [];

      if (filters.search) {
        query += ' AND (name LIKE ? OR email LIKE ? OR designation LIKE ? OR organization LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }

      query += ' ORDER BY name ASC';

      const [rows] = await connection.query(query, params);
      return rows;
    } finally {
      connection.release();
    }
  }

  /**
   * Update external trainer
   * @param {number} id - Trainer ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Object>} Updated trainer
   */
  static async update(id, updateData) {
    const connection = await pool.getConnection();
    try {
      const updates = [];
      const values = [];

      const allowedFields = ['name', 'email', 'phone', 'designation', 'organization', 'notes'];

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
      await connection.query(
        `UPDATE external_trainers SET ${updates.join(', ')} WHERE id = ?`,
        values
      );

      return await this.findById(id);
    } finally {
      connection.release();
    }
  }

  /**
   * Delete external trainer
   * @param {number} id - Trainer ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query(
        'DELETE FROM external_trainers WHERE id = ?',
        [id]
      );
      return result.affectedRows > 0;
    } finally {
      connection.release();
    }
  }
}

module.exports = ExternalTrainer;
