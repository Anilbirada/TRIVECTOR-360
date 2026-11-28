import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import helmet from 'helmet'; import morgan from 'morgan'; import rateLimit from 'express-rate-limit';
import router from './routes.js';
const app=express();app.use(helmet());app.use(cors({origin:process.env.CLIENT_URL?.split(',')||'http://localhost:5173'}));app.use(express.json({limit:'2mb'}));app.use(morgan('dev'));app.use('/api/auth/login',rateLimit({windowMs:15*60*1000,max:30}));app.use('/api',router);app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Internal server error',detail:process.env.NODE_ENV==='development'?err.message:undefined})});
const port=process.env.PORT||5000;app.listen(port,()=>console.log(`Trivector 360 API running on ${port}`));
