import serverless from 'serverless-http';
import { app } from '../../server/app.js';

app.locals.tiempoConsultaRiego = 16000;

export const handler = serverless(app);
