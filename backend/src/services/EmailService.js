const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.EMAIL_PORT) || 587,
            secure: process.env.EMAIL_SECURE === 'true' || false, // true for 465, false for other ports
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
    }

    /**
     * Send employee welcome email with login credentials
     * @param {string} email - Employee email
     * @param {string} name - Employee name
     * @param {string} employeeId - Employee ID
     * @param {string} password - Generated password
     * @returns {Promise<boolean>} Success status
     */
    async sendEmployeeWelcomeEmail(email, name, employeeId, password) {
        try {
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: email,
                subject: 'Welcome to irisHR - Your Account Details',
                html: `
          <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(160deg, #1e40af 0%, #2563eb 45%, #3b82f6 100%); padding: 40px; text-align: center; border-radius: 12px 12px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 32px;">iris<span style="color: #93c5fd;">HR</span></h1>
              <p style="color: #e0e7ff; margin: 10px 0 0 0;">Human Resources Management Platform</p>
            </div>
            
            <div style="background: white; padding: 40px; border: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin-top: 0;">Welcome to irisHR, ${name}!</h2>
              
              <p style="color: #4b5563; line-height: 1.6;">
                Your employee account has been created in our HR management system. 
                You can now access the employee portal using your credentials below.
              </p>
              
              <div style="background: #f3f4f6; border-left: 4px solid #2563eb; padding: 20px; margin: 30px 0; border-radius: 4px;">
                <p style="margin: 0 0 15px 0; color: #6b7280;">
                  <strong>Employee ID:</strong><br>
                  <span style="font-family: 'Courier New', monospace; font-size: 16px; color: #1f2937;">${employeeId}</span>
                </p>
                <p style="margin: 0 0 15px 0; color: #6b7280;">
                  <strong>Email:</strong><br>
                  <span style="font-family: 'Courier New', monospace; font-size: 16px; color: #1f2937;">${email}</span>
                </p>
                <p style="margin: 0; color: #6b7280;">
                  <strong>Password:</strong><br>
                  <span style="font-family: 'Courier New', monospace; font-size: 16px; color: #1f2937;">${password}</span>
                </p>
              </div>
              
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; margin: 30px 0; border-radius: 4px;">
                <p style="color: #92400e; margin: 0;">
                  <strong>⚠️ Important:</strong> For security reasons, we recommend changing your password 
                  immediately after your first login.
                </p>
              </div>
              
              <p style="color: #4b5563; line-height: 1.6; margin: 30px 0;">
                To access the employee portal, please visit:
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="http://localhost:5173/employee-login" style="background: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                  Login to Employee Portal
                </a>
              </div>
              
              <p style="color: #6b7280; font-size: 12px; margin: 30px 0 0 0;">
                If you have any questions or need assistance, please contact the Human Resources department.
              </p>
            </div>
            
            <div style="background: #f9fafb; padding: 20px; text-align: center; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
              <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                © 2026 irisHR. All rights reserved.
              </p>
            </div>
          </div>
        `
            };

            const info = await this.transporter.sendMail(mailOptions);
            console.log('Email sent successfully:', info.response);
            return true;
        } catch (error) {
            console.error('Error sending email:', error);
            throw {
                success: false,
                message: 'Failed to send welcome email: ' + error.message
            };
        }
    }

    /**
     * Send password reset email
     * @param {string} email - Employee email
     * @param {string} name - Employee name
     * @param {string} resetLink - Password reset link
     * @returns {Promise<boolean>} Success status
     */
    async sendPasswordResetEmail(email, name, resetLink) {
        try {
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: email,
                subject: 'Password Reset Request - irisHR',
                html: `
          <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(160deg, #1e40af 0%, #2563eb 45%, #3b82f6 100%); padding: 40px; text-align: center; border-radius: 12px 12px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 32px;">iris<span style="color: #93c5fd;">HR</span></h1>
            </div>
            
            <div style="background: white; padding: 40px; border: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin-top: 0;">Password Reset Request</h2>
              
              <p style="color: #4b5563; line-height: 1.6;">
                Hi ${name}, we received a request to reset your password. 
                Click the button below to set a new password:
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetLink}" style="background: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                  Reset Password
                </a>
              </div>
              
              <p style="color: #6b7280; font-size: 12px;">
                This link expires in 1 hour. If you didn't request this, please ignore this email.
              </p>
            </div>
          </div>
        `
            };

            await this.transporter.sendMail(mailOptions);
            return true;
        } catch (error) {
            console.error('Error sending password reset email:', error);
            throw {
                success: false,
                message: 'Failed to send password reset email: ' + error.message
            };
        }
    }
}

module.exports = new EmailService();
