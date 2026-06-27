const pool = require('../../../config/database');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const MODEL_FILE_PATH = path.resolve(__dirname, '../../../Model/model_output/overwork_model.pkl');
const MODEL_PREDICT_SCRIPT = path.resolve(__dirname, '../../../Model/predict_from_json.py');

const resolvePythonCommand = () => {
  if (process.env.PYTHON_PATH) return process.env.PYTHON_PATH;

  const python3Check = spawnSync('python3', ['--version'], { stdio: 'ignore' });
  if (python3Check.status === 0) return 'python3';

  const pythonCheck = spawnSync('python', ['--version'], { stdio: 'ignore' });
  if (pythonCheck.status === 0) return 'python';

  return 'python3';
};

class OverworkInsights {
  static _formatDate(date) {
    return date.toISOString().split('T')[0];
  }

  static _safeDivide(value, total) {
    if (!total) return 0;
    return Number(value) / Number(total);
  }

  static _round(value, digits = 1) {
    return Number(Number(value || 0).toFixed(digits));
  }

  static _deriveRoleLevel(designation = '', position = '', status = '') {
    const value = `${designation} ${position}`.toLowerCase();
    if (value.includes('manager') || value.includes('head')) return 'Manager';
    if (value.includes('lead') || value.includes('senior')) return 'Senior';
    if (status === 'Internship' || value.includes('intern')) return 'Entry';
    return 'Associate';
  }

  static _buildModelInput(employee, metrics) {
    const endDate = new Date();
    const joiningDate = employee.joining_date ? new Date(employee.joining_date) : endDate;
    const tenureMonths = Math.max(
      0,
      (endDate.getFullYear() - joiningDate.getFullYear()) * 12 + (endDate.getMonth() - joiningDate.getMonth())
    );

    const trainingAttendanceRate = metrics.performanceProxy.trainingPresenceRate;
    const trainingCompletionRate = metrics.performanceProxy.completionRate;
    const employmentType = employee.status === 'Permanent' ? 'Permanent' : 'Internship';
    const jobTitle = employee.designation || employee.position || 'Unknown';

    return {
      Department: employee.department || 'Unknown',
      'Employment Type': employmentType,
      'Job Title': jobTitle,
      'Role Level': this._deriveRoleLevel(employee.designation, employee.position, employee.status),
      'Tenure Months': tenureMonths,
      'Team Size': Number(employee.team_size) || 0,
      'Days Present': metrics.presentDays,
      'Days Absent': metrics.absentDays,
      'Days Late Checkin': 0,
      'Days Late Checkout': metrics.lateCheckoutDays,
      'Avg Hours Per Day': metrics.avgWorkedHours,
      'Overtime Days': metrics.lateCheckoutDays,
      'Presence Ratio': metrics.presentRatio,
      'Leave Balance Remaining': metrics.balanceLeaveDays,
      'Leave Balance Ratio': metrics.leaveBalanceRatio,
      'Leave Days Approved': metrics.approvedLeaveDays,
      'Leave Days Rejected': metrics.rejectedLeaveRequests,
      'Leave Days Pending': metrics.pendingLeaveRequests,
      'Consecutive Days Without Leave': metrics.consecutiveDaysWithoutLeave,
      'Training Sessions Assigned': metrics.performanceProxy.totalAssignments,
      'Training Sessions Attended': metrics.performanceProxy.totalTrainingAttendance,
      'Training Completions': metrics.performanceProxy.completedAssignments,
      'Training Attendance Rate': trainingAttendanceRate,
      'Training Completion Rate': trainingCompletionRate,
      'Avg Training Score': 0,
      'Has Training Data': metrics.performanceProxy.hasData ? 1 : 0
    };
  }

  static async _predictWithModel(records) {
    return new Promise((resolve, reject) => {
      const pythonCmd = resolvePythonCommand();
      const child = spawn(
        pythonCmd,
        [MODEL_PREDICT_SCRIPT, '--model', MODEL_FILE_PATH],
        { stdio: ['pipe', 'pipe', 'pipe'] }
      );

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString();
      });

      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });

      child.on('error', (error) => {
        reject(error);
      });

      child.on('close', (code) => {
        if (code !== 0) {
          return reject(new Error(stderr || `Model prediction script exited with code ${code}`));
        }

        try {
          const parsed = JSON.parse(stdout);
          resolve(parsed.results || []);
        } catch (error) {
          reject(new Error(`Invalid model prediction response: ${error.message}`));
        }
      });

      child.stdin.write(JSON.stringify({ records }));
      child.stdin.end();
    });
  }

  static _buildReasons(metrics) {
    const reasons = [];

    if (metrics.presentRatio >= 0.92) {
      reasons.push('Very high attendance presence in the selected period');
    }

    if (metrics.avgWorkedHours >= 9.5) {
      reasons.push('Average worked hours are above 9.5 hours per day');
    } else if (metrics.avgWorkedHours >= 8.5) {
      reasons.push('Average worked hours are above 8.5 hours per day');
    }

    if (metrics.lateCheckoutDays >= 8) {
      reasons.push('Frequent late check-outs were recorded');
    } else if (metrics.lateCheckoutDays >= 4) {
      reasons.push('Several late check-outs were recorded');
    }

    if (metrics.leaveBalanceRatio <= 0.2) {
      reasons.push('Remaining leave balance is critically low');
    } else if (metrics.leaveBalanceRatio <= 0.35) {
      reasons.push('Remaining leave balance is running low');
    }

    if (metrics.approvedLeaveDays === 0) {
      reasons.push('No approved leave was taken in the selected period');
    } else if (metrics.approvedLeaveDays <= 2) {
      reasons.push('Very little approved leave was taken recently');
    }

    if (metrics.rejectedLeaveRequests >= 2) {
      reasons.push('Multiple leave requests were rejected');
    } else if (metrics.rejectedLeaveRequests >= 1) {
      reasons.push('A recent leave request was rejected');
    }

    if (metrics.performanceProxy.completionRate >= 0.8 && metrics.performanceProxy.totalAssignments >= 2) {
      reasons.push('High training completion suggests sustained delivery pressure');
    }

    if (metrics.performanceProxy.trainingPresenceRate >= 0.85 && metrics.performanceProxy.totalTrainingAttendance >= 2) {
      reasons.push('Strong training attendance indicates high engagement');
    }

    if (!metrics.performanceProxy.hasData) {
      reasons.push('Performance proxy is limited because no training data was found');
    }

    if (reasons.length === 0) {
      reasons.push('No strong overwork signals were detected in the selected period');
    }

    return reasons.slice(0, 5);
  }

  static _calculateRisk(metrics) {
    let attendanceScore = 0;
    let leaveScore = 0;
    let performanceScore = 0;

    if (metrics.presentRatio >= 0.92) attendanceScore += 20;
    else if (metrics.presentRatio >= 0.85) attendanceScore += 12;

    if (metrics.avgWorkedHours >= 9.5) attendanceScore += 20;
    else if (metrics.avgWorkedHours >= 8.5) attendanceScore += 10;

    if (metrics.lateCheckoutDays >= 8) attendanceScore += 20;
    else if (metrics.lateCheckoutDays >= 4) attendanceScore += 10;

    if (metrics.absentDays <= 1) attendanceScore += 5;

    if (metrics.leaveBalanceRatio <= 0.2) leaveScore += 20;
    else if (metrics.leaveBalanceRatio <= 0.35) leaveScore += 12;

    if (metrics.approvedLeaveDays === 0) leaveScore += 10;
    else if (metrics.approvedLeaveDays <= 2) leaveScore += 6;

    if (metrics.rejectedLeaveRequests >= 2) leaveScore += 10;
    else if (metrics.rejectedLeaveRequests >= 1) leaveScore += 6;

    if (metrics.pendingLeaveRequests >= 2) leaveScore += 4;

    if (metrics.performanceProxy.completionRate >= 0.8 && metrics.performanceProxy.totalAssignments >= 2) {
      performanceScore += 15;
    } else if (metrics.performanceProxy.completionRate >= 0.6 && metrics.performanceProxy.totalAssignments >= 2) {
      performanceScore += 8;
    }

    if (metrics.performanceProxy.trainingPresenceRate >= 0.85 && metrics.performanceProxy.totalTrainingAttendance >= 2) {
      performanceScore += 10;
    } else if (metrics.performanceProxy.trainingPresenceRate >= 0.7 && metrics.performanceProxy.totalTrainingAttendance >= 2) {
      performanceScore += 5;
    }

    const score = Math.min(attendanceScore + leaveScore + performanceScore, 100);
    let riskLevel = 'Low';

    if (score >= 60) riskLevel = 'High';
    else if (score >= 35) riskLevel = 'Medium';

    return {
      score,
      riskLevel,
      attendanceScore,
      leaveScore,
      performanceScore
    };
  }

  static async getOverworkedEmployees(days = 90) {
    const connection = await pool.getConnection();
    try {
      const parsedDays = Math.max(30, Math.min(parseInt(days, 10) || 90, 180));
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - parsedDays + 1);
      const currentYear = endDate.getFullYear();
      const startDateStr = this._formatDate(startDate);
      const endDateStr = this._formatDate(endDate);

      const [employees, attendanceRows, leaveBalanceRows, leaveRequestRows, trainingAssignmentRows, trainingAttendanceRows] = await Promise.all([
        connection.query(
          `SELECT
             e.id,
             e.employee_id,
             e.name,
             e.email,
             e.department,
             e.designation,
             e.position,
             e.status,
             e.joining_date,
             (
               SELECT COUNT(*)
               FROM employees sub
               WHERE sub.manager_id = e.id AND sub.status <> 'Resigned'
             ) AS team_size
           FROM employees e
           WHERE e.status <> 'Resigned'
           ORDER BY name ASC`
        ),
        connection.query(
          `SELECT
             e.id AS employee_db_id,
             COUNT(a.id) AS recorded_days,
             SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_days,
             SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_days,
             SUM(CASE WHEN a.status = 'Leave' THEN 1 ELSE 0 END) AS leave_days,
             SUM(CASE WHEN a.status = 'Half Day' THEN 1 ELSE 0 END) AS half_days,
             SUM(CASE WHEN a.status = 'Work From Home' THEN 1 ELSE 0 END) AS work_from_home_days,
             SUM(
               CASE
                 WHEN a.check_out_time IS NOT NULL AND a.check_out_time >= '18:30:00'
                 THEN 1 ELSE 0
               END
             ) AS late_checkout_days,
             AVG(
               CASE
                 WHEN a.check_in_time IS NOT NULL AND a.check_out_time IS NOT NULL
                 THEN TIME_TO_SEC(TIMEDIFF(a.check_out_time, a.check_in_time)) / 3600
                 ELSE NULL
               END
             ) AS avg_worked_hours
           FROM employees e
           LEFT JOIN attendance a
             ON e.id = a.employee_id
            AND DATE(a.attendance_date) BETWEEN ? AND ?
           WHERE e.status <> 'Resigned'
           GROUP BY e.id`,
          [startDateStr, endDateStr]
        ),
        connection.query(
          `SELECT employee_id,
                  SUM(total_days) AS total_days,
                  SUM(used_days) AS used_days,
                  SUM(balance_days) AS balance_days
           FROM leave_balance
           WHERE fiscal_year = ?
           GROUP BY employee_id`,
          [currentYear]
        ),
        connection.query(
          `SELECT employee_id,
                  SUM(CASE WHEN status = 'Approved' THEN days_applied ELSE 0 END) AS approved_leave_days,
                  SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected_leave_requests,
                  SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_leave_requests,
                  MAX(CASE WHEN status = 'Approved' THEN end_date ELSE NULL END) AS last_approved_leave_date
           FROM leave_requests
           WHERE end_date >= ? AND start_date <= ?
           GROUP BY employee_id`,
          [startDateStr, endDateStr]
        ),
        connection.query(
          `SELECT employee_id,
                  COUNT(*) AS total_assignments,
                  SUM(CASE WHEN completion_status = 'Completed' THEN 1 ELSE 0 END) AS completed_assignments
           FROM training_assignments
           GROUP BY employee_id`
        ),
        connection.query(
          `SELECT employee_id,
                  COUNT(*) AS total_training_attendance,
                  SUM(CASE WHEN attendance_status = 'Present' THEN 1 ELSE 0 END) AS present_training_sessions,
                  SUM(CASE WHEN attendance_status = 'Late' THEN 1 ELSE 0 END) AS late_training_sessions,
                  SUM(CASE WHEN attendance_status = 'Absent' THEN 1 ELSE 0 END) AS absent_training_sessions
           FROM training_attendance
           GROUP BY employee_id`
        )
      ]);

      const employeeRows = employees[0];
      const attendanceMap = new Map(attendanceRows[0].map((row) => [row.employee_db_id, row]));
      const leaveBalanceMap = new Map(leaveBalanceRows[0].map((row) => [row.employee_id, row]));
      const leaveRequestMap = new Map(leaveRequestRows[0].map((row) => [row.employee_id, row]));
      const trainingAssignmentMap = new Map(trainingAssignmentRows[0].map((row) => [row.employee_id, row]));
      const trainingAttendanceMap = new Map(trainingAttendanceRows[0].map((row) => [row.employee_id, row]));

      const employeesWithMetrics = employeeRows.map((employee) => {
        const attendance = attendanceMap.get(employee.id) || {};
        const leaveBalance = leaveBalanceMap.get(employee.id) || {};
        const leaveRequest = leaveRequestMap.get(employee.id) || {};
        const trainingAssignment = trainingAssignmentMap.get(employee.id) || {};
        const trainingAttendance = trainingAttendanceMap.get(employee.id) || {};

        const presentDays = Number(attendance.present_days) || 0;
        const absentDays = Number(attendance.absent_days) || 0;
        const leaveDays = Number(attendance.leave_days) || 0;
        const halfDays = Number(attendance.half_days) || 0;
        const workFromHomeDays = Number(attendance.work_from_home_days) || 0;
        const recordedDays = Number(attendance.recorded_days) || 0;
        const lateCheckoutDays = Number(attendance.late_checkout_days) || 0;
        const avgWorkedHours = this._round(attendance.avg_worked_hours || 0);

        const totalLeaveDays = Number(leaveBalance.total_days) || 0;
        const usedLeaveDays = Number(leaveBalance.used_days) || 0;
        const balanceLeaveDays = Number(leaveBalance.balance_days) || 0;
        const approvedLeaveDays = Number(leaveRequest.approved_leave_days) || 0;
        const rejectedLeaveRequests = Number(leaveRequest.rejected_leave_requests) || 0;
        const pendingLeaveRequests = Number(leaveRequest.pending_leave_requests) || 0;

        const totalAssignments = Number(trainingAssignment.total_assignments) || 0;
        const completedAssignments = Number(trainingAssignment.completed_assignments) || 0;
        const totalTrainingAttendance = Number(trainingAttendance.total_training_attendance) || 0;
        const presentTrainingSessions = Number(trainingAttendance.present_training_sessions) || 0;
        const lateTrainingSessions = Number(trainingAttendance.late_training_sessions) || 0;
        const absentTrainingSessions = Number(trainingAttendance.absent_training_sessions) || 0;

        const performanceProxy = {
          totalAssignments,
          completedAssignments,
          completionRate: this._round(this._safeDivide(completedAssignments, totalAssignments), 2),
          totalTrainingAttendance,
          presentTrainingSessions,
          lateTrainingSessions,
          absentTrainingSessions,
          trainingPresenceRate: this._round(
            this._safeDivide(presentTrainingSessions + lateTrainingSessions, totalTrainingAttendance),
            2
          ),
          hasData: totalAssignments > 0 || totalTrainingAttendance > 0
        };

        const metrics = {
          recordedDays,
          presentDays,
          absentDays,
          leaveDays,
          halfDays,
          workFromHomeDays,
          lateCheckoutDays,
          avgWorkedHours,
          presentRatio: this._round(this._safeDivide(presentDays + workFromHomeDays, recordedDays || 1), 2),
          totalLeaveDays,
          usedLeaveDays,
          balanceLeaveDays,
          leaveBalanceRatio: this._round(this._safeDivide(balanceLeaveDays, totalLeaveDays || 1), 2),
          approvedLeaveDays,
          rejectedLeaveRequests,
          pendingLeaveRequests,
          consecutiveDaysWithoutLeave: leaveRequest.last_approved_leave_date
            ? Math.max(
              0,
              Math.floor(
                (new Date(endDateStr).getTime() - new Date(leaveRequest.last_approved_leave_date).getTime()) / (1000 * 60 * 60 * 24)
              )
            )
            : parsedDays,
          lastApprovedLeaveDate: leaveRequest.last_approved_leave_date || null,
          performanceProxy
        };

        const risk = this._calculateRisk(metrics);

        return {
          employee,
          metrics,
          heuristicRisk: risk
        };
      });

      let modelPredictions = [];
      let modelAvailability = {
        available: false,
        source: 'heuristic-fallback',
        message: 'Using heuristic fallback prediction.'
      };
      try {
        const modelInputRecords = employeesWithMetrics.map(({ employee, metrics }) =>
          this._buildModelInput(employee, metrics)
        );
        modelPredictions = await this._predictWithModel(modelInputRecords);
        if (modelPredictions.length === employeesWithMetrics.length) {
          modelAvailability = {
            available: true,
            source: 'trained-model',
            message: 'Trained model is available and active.'
          };
        } else {
          modelAvailability = {
            available: false,
            source: 'heuristic-fallback',
            message: 'Model response was incomplete, using heuristic fallback.'
          };
        }
      } catch (error) {
        console.error('Overwork model prediction failed, using heuristic fallback:', error.message);
        modelAvailability = {
          available: false,
          source: 'heuristic-fallback',
          message: `Model unavailable: ${error.message}`
        };
      }

      const employeesWithRisk = employeesWithMetrics.map(({ employee, metrics, heuristicRisk }, index) => {
        const modelPrediction = modelPredictions[index];
        const normalizedRiskLevel = modelPrediction?.predicted_risk
          ? `${modelPrediction.predicted_risk}`.charAt(0).toUpperCase() + `${modelPrediction.predicted_risk}`.slice(1).toLowerCase()
          : heuristicRisk.riskLevel;
        const modelScore = this._round((Number(modelPrediction?.confidence) || 0) * 100);
        const riskLevel = modelPrediction ? normalizedRiskLevel : heuristicRisk.riskLevel;
        const riskScore = modelPrediction ? modelScore : heuristicRisk.score;

        return {
          id: employee.id,
          employee_id: employee.employee_id,
          name: employee.name,
          email: employee.email,
          department: employee.department,
          designation: employee.designation || employee.position || 'N/A',
          employment_status: employee.status,
          period_days: parsedDays,
          risk_level: riskLevel,
          risk_score: riskScore,
          attendance_score: heuristicRisk.attendanceScore,
          leave_score: heuristicRisk.leaveScore,
          performance_score: heuristicRisk.performanceScore,
          attendance: {
            recorded_days: metrics.recordedDays,
            present_days: metrics.presentDays,
            absent_days: metrics.absentDays,
            leave_days: metrics.leaveDays,
            half_days: metrics.halfDays,
            work_from_home_days: metrics.workFromHomeDays,
            late_checkout_days: metrics.lateCheckoutDays,
            avg_worked_hours: metrics.avgWorkedHours,
            presence_ratio: metrics.presentRatio
          },
          leave: {
            total_days: metrics.totalLeaveDays,
            used_days: metrics.usedLeaveDays,
            balance_days: metrics.balanceLeaveDays,
            balance_ratio: metrics.leaveBalanceRatio,
            approved_leave_days: metrics.approvedLeaveDays,
            rejected_leave_requests: metrics.rejectedLeaveRequests,
            pending_leave_requests: metrics.pendingLeaveRequests,
            last_approved_leave_date: metrics.lastApprovedLeaveDate
          },
          performance_proxy: metrics.performanceProxy,
          model_probabilities: modelPrediction?.probabilities || null,
          prediction_source: modelPrediction ? 'trained-model' : 'heuristic-fallback',
          reasons: this._buildReasons(metrics)
        };
      }).sort((a, b) => b.risk_score - a.risk_score || a.name.localeCompare(b.name));
      const summary = employeesWithRisk.reduce(
        (acc, employee) => {
          acc.total_employees += 1;
          acc.average_risk_score += employee.risk_score;

          if (employee.risk_level === 'High') acc.high_risk += 1;
          else if (employee.risk_level === 'Medium') acc.medium_risk += 1;
          else acc.low_risk += 1;

          return acc;
        },
        {
          total_employees: 0,
          high_risk: 0,
          medium_risk: 0,
          low_risk: 0,
          average_risk_score: 0
        }
      );

      summary.average_risk_score = summary.total_employees
        ? this._round(summary.average_risk_score / summary.total_employees)
        : 0;

      return {
        period: {
          days: parsedDays,
          start_date: startDateStr,
          end_date: endDateStr
        },
        model_availability: modelAvailability,
        summary,
        data: employeesWithRisk
      };
    } finally {
      connection.release();
    }
  }
}

module.exports = OverworkInsights;
