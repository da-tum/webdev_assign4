const User = require('../models/User');
const { generateToken } = require('../utils/token');
const appEvents = require('../events/appEvents');

// @desc    Register a new user
// @route   POST /api/auth/signup
// @access  Public
const signup = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Please provide username, email and password' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Create new user (role defaults to 'user' unless specified and valid)
    const newUser = new User({
      username,
      email,
      password,
      role: role && ['user', 'admin'].includes(role) ? role : 'user'
    });

    await newUser.save();

    // Emit event
    appEvents.emit('user:signup', {
      id: newUser._id.toString(),
      username: newUser.username,
      email: newUser.email,
      role: newUser.role
    });

    return res.status(201).json({
      message: 'User registered',
      id: newUser._id.toString(),
      username: newUser.username,
      email: newUser.email
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Server error during signup' });
  }
};

// @desc    Authenticate user & return JWT
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      appEvents.emit('security:alert', {
        type: 'FAILED_LOGIN_UNKNOWN_EMAIL',
        message: `Login attempt for non-existent email: ${email}`,
        ip: req.ip
      });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      appEvents.emit('security:alert', {
        type: 'FAILED_LOGIN_PASSWORD_MISMATCH',
        message: `Failed password for email: ${email}`,
        ip: req.ip
      });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = generateToken(user);

    // Emit event
    appEvents.emit('user:login', {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role
    });

    return res.status(200).json({
      message: 'Login successful',
      token
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Server error during login' });
  }
};

module.exports = { signup, login };
