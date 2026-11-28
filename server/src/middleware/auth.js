import jwt from 'jsonwebtoken';
import { query } from '../db.js';

export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;

    // If role is Customer, resolve customerId
    if (req.user.role === 'Customer') {
      const cust = await query('SELECT id FROM customers WHERE user_id = $1 LIMIT 1', [req.user.id]);
      if (cust.rows.length) {
        req.user.customerId = cust.rows[0].id;
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'Super Admin') {
      return next();
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access forbidden: Insufficient role permissions' });
    }
    next();
  };
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'Super Admin') return next();

    const perms = Array.isArray(req.user.permissions) ? req.user.permissions : [];
    const hasPerm = perms.includes('*') || perms.includes(permission) || perms.some(p => {
      if (p.endsWith('.*')) {
        const prefix = p.slice(0, -2);
        return permission.startsWith(prefix);
      }
      return false;
    });

    if (!hasPerm) {
      return res.status(403).json({ error: `Forbidden: requires permission ${permission}` });
    }
    next();
  };
}
