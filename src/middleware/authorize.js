/**
 * Role-Based Access Control (RBAC) middleware
 * @param  {...string} allowedRoles - Array or list of roles allowed to access route (e.g., 'admin')
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Forbidden: role '${req.user.role}' is not authorized to access this resource`
      });
    }

    next();
  };
};

module.exports = authorize;
