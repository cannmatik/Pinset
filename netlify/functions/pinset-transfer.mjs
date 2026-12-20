import {protect} from './_lib/access.mjs'
import {transfer,slot} from './_lib/transfer.mjs'
export default protect(['POST'],transfer,{probe:slot})
export const config={path:'/api/kayit-aktar',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip']}}
