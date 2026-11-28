import jwt from 'jsonwebtoken';
import { query } from './db.js';
export function authenticate(req,res,next){ const h=req.headers.authorization; if(!h?.startsWith('Bearer ')) return res.status(401).json({error:'Authentication required'}); try { req.user=jwt.verify(h.slice(7),process.env.JWT_SECRET); next(); } catch { return res.status(401).json({error:'Invalid or expired token'}); } }
export function authorize(...roles){ return async (req,res,next)=>{ try { const r=await query('SELECT name,permissions FROM roles WHERE id=$1',[req.user.roleId]); if(!r.rows[0] || (!roles.includes(r.rows[0].name) && !r.rows[0].permissions?.includes('*'))) return res.status(403).json({error:'Insufficient permissions'}); req.role=r.rows[0]; next(); } catch(e){next(e)} }; }
