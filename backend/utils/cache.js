import NodeCache from 'node-cache';
export const doctorCache = new NodeCache({ stdTTL: 60 });
export const doctorsKey = 'doctors:all';
