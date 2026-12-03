const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const User = require('../models/User');

// @desc    Get current authenticated user profile
// @route   GET /api/user/profile
// @access  Protected (User or Admin)
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.status(200).json({
      message: 'Profile retrieved successfully',
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

// @desc    Admin dashboard and user management summary
// @route   GET /api/admin/dashboard
// @access  Protected (Admin only)
router.get('/dashboard', authMiddleware, authorize('admin'), async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const users = await User.find().select('-password');
    return res.status(200).json({
      message: 'Admin dashboard metrics',
      totalUsers,
      users
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
